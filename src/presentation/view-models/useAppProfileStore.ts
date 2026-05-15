/**
 * useAppProfileStore - Zustand store for per-app VPN control.
 *
 * Manages installed app profiles, bypass/protect toggles,
 * filter profiles, and search/filter functionality.
 * Uses AppProfileRepository from the domain layer via DI infrastructure.
 */

import { create } from 'zustand';
import { FilterProfile } from '@/domain/types/enums';
import { AppProfile } from '@/domain/entities';
import { getServiceContainer } from '@/infrastructure/di/ServiceContainer';

// ── Types ──────────────────────────────────────────────────────────────

export interface AppInfo {
  bundleId: string;
  appName: string;
  icon: string; // emoji placeholder or base64
  isWhitelisted: boolean;
  filterProfile: FilterProfile;
  category?: string;
}

type AppFilterMode = 'all' | 'protected' | 'bypassed';

interface AppProfileState {
  /** List of installed app profiles */
  apps: AppInfo[];
  /** Loading state */
  isLoading: boolean;
  /** Current search query */
  searchQuery: string;
  /** Active filter mode */
  filterMode: AppFilterMode;
  /** Error message */
  error: string | null;
}

interface AppProfileActions {
  /** Fetch installed apps */
  fetchApps: () => Promise<void>;
  /** Update an app's profile */
  updateProfile: (
    bundleId: string,
    updates: { isWhitelisted?: boolean; filterProfile?: FilterProfile },
  ) => void;
  /** Set whitelist status for an app */
  setWhitelist: (bundleId: string, isWhitelisted: boolean) => void;
  /** Toggle app bypass (same as setting filterProfile to None/Default) */
  toggleAppBypass: (bundleId: string) => void;
  /** Set filter profile for an app */
  setFilterProfile: (bundleId: string, profile: FilterProfile) => void;
  /** Search apps by name or bundle ID */
  searchApps: (query: string) => void;
  /** Set filter mode */
  setFilterMode: (mode: AppFilterMode) => void;
  /** Protect all apps (set all to Default profile) */
  protectAll: () => void;
  /** Remove bypass from all apps */
  bypassNone: () => void;
  /** Clear error */
  clearError: () => void;
}

interface AppProfileComputed {
  /** Number of bypassed apps */
  bypassedCount: number;
  /** Number of protected apps */
  protectedCount: number;
  /** Filtered apps based on search and mode */
  filteredApps: AppInfo[];
}

// ── Helpers ────────────────────────────────────────────────────────────

/** Safely get the app profile repository, returns null if not available */
function safeGetAppProfileRepo() {
  try {
    return getServiceContainer().getAppProfileRepository();
  } catch {
    return null;
  }
}

/** Convert an AppProfile domain entity to a store item */
function profileToAppInfo(profile: AppProfile): AppInfo {
  return {
    bundleId: profile.bundleId,
    appName: profile.appName,
    icon: profile.icon,
    isWhitelisted: profile.isWhitelisted,
    filterProfile: profile.filterProfile,
  };
}

// ── Store ──────────────────────────────────────────────────────────────

export const useAppProfileStore = create<
  AppProfileState & AppProfileActions & AppProfileComputed
>()((set, get) => ({
  // ── State ──────────────────────────────────────────────────────
  apps: [],
  isLoading: false,
  searchQuery: '',
  filterMode: 'all',
  error: null,

  // ── Computed ───────────────────────────────────────────────────
  get bypassedCount(): number {
    return get().apps.filter((a) => a.filterProfile === FilterProfile.None).length;
  },

  get protectedCount(): number {
    return get().apps.filter((a) => a.filterProfile !== FilterProfile.None).length;
  },

  get filteredApps(): AppInfo[] {
    const { apps, searchQuery, filterMode } = get();
    let filtered = apps;

    // Filter by mode
    if (filterMode === 'protected') {
      filtered = filtered.filter((a) => a.filterProfile !== FilterProfile.None);
    } else if (filterMode === 'bypassed') {
      filtered = filtered.filter((a) => a.filterProfile === FilterProfile.None);
    }

    // Filter by search
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      filtered = filtered.filter(
        (a) =>
          a.appName.toLowerCase().includes(q) ||
          a.bundleId.toLowerCase().includes(q) ||
          a.category?.toLowerCase().includes(q),
      );
    }

    return filtered;
  },

  // ── Actions ────────────────────────────────────────────────────
  fetchApps: async () => {
    set({ isLoading: true, error: null });
    try {
      const repo = safeGetAppProfileRepo();
      if (!repo) {
        set({ apps: [], isLoading: false });
        return;
      }

      // Get installed apps (may be empty on dev/simulator)
      const installedResult = await repo.getInstalledApps();
      // Also get any previously configured profiles
      const profilesResult = await repo.getAllProfiles();

      if (installedResult.ok && profilesResult.ok) {
        // Merge: start with installed apps, overlay with saved profiles
        const profileMap = new Map<string, AppProfile>();
        for (const p of profilesResult.value) {
          profileMap.set(p.bundleId, p);
        }

        const apps: AppInfo[] = installedResult.value.map((app) => {
          const savedProfile = profileMap.get(app.bundleId);
          return profileToAppInfo(savedProfile ?? app);
        });

        // Also include any saved profiles not in installed list
        for (const p of profilesResult.value) {
          if (!apps.find((a) => a.bundleId === p.bundleId)) {
            apps.push(profileToAppInfo(p));
          }
        }

        set({ apps, isLoading: false });
      } else {
        // If both fail, show empty state
        const error = !installedResult.ok
          ? installedResult.error.message
          : !profilesResult.ok
            ? profilesResult.error.message
            : 'Unknown error';
        set({ apps: [], isLoading: false, error });
      }
    } catch {
      set({ apps: [], isLoading: false, error: 'Failed to scan installed apps' });
    }
  },

  updateProfile: (bundleId, updates) => {
    // Optimistic update
    set((state) => ({
      apps: state.apps.map((a) => (a.bundleId === bundleId ? { ...a, ...updates } : a)),
    }));

    // Persist to repository
    const repo = safeGetAppProfileRepo();
    if (repo) {
      repo.updateAppProfile(bundleId, updates).catch(() => {
        // Revert would be complex; just set error
        set({ error: 'Failed to update app profile' });
      });
    }
  },

  setWhitelist: (bundleId, isWhitelisted) => {
    const updates = {
      isWhitelisted,
      filterProfile: isWhitelisted ? FilterProfile.None : FilterProfile.Default,
    };

    set((state) => ({
      apps: state.apps.map((a) => (a.bundleId === bundleId ? { ...a, ...updates } : a)),
    }));

    const repo = safeGetAppProfileRepo();
    if (repo) {
      repo.setWhitelist(bundleId, isWhitelisted).catch(() => {
        set({ error: 'Failed to set whitelist' });
      });
    }
  },

  toggleAppBypass: (bundleId) => {
    set((state) => ({
      apps: state.apps.map((a) => {
        if (a.bundleId !== bundleId) return a;
        const isBypassed = a.filterProfile === FilterProfile.None;
        return {
          ...a,
          filterProfile: isBypassed ? FilterProfile.Default : FilterProfile.None,
          isWhitelisted: !isBypassed,
        };
      }),
    }));

    const state = get();
    const app = state.apps.find((a) => a.bundleId === bundleId);
    if (app) {
      const repo = safeGetAppProfileRepo();
      if (repo) {
        repo
          .updateAppProfile(bundleId, {
            isWhitelisted: app.isWhitelisted,
            filterProfile: app.filterProfile,
          })
          .catch(() => {
            set({ error: 'Failed to toggle app bypass' });
          });
      }
    }
  },

  setFilterProfile: (bundleId, profile) => {
    set((state) => ({
      apps: state.apps.map((a) =>
        a.bundleId === bundleId
          ? {
              ...a,
              filterProfile: profile,
              isWhitelisted: profile === FilterProfile.None,
            }
          : a,
      ),
    }));

    const repo = safeGetAppProfileRepo();
    if (repo) {
      repo
        .updateAppProfile(bundleId, {
          filterProfile: profile,
          isWhitelisted: profile === FilterProfile.None,
        })
        .catch(() => {
          set({ error: 'Failed to set filter profile' });
        });
    }
  },

  searchApps: (query) => {
    set({ searchQuery: query });
  },

  setFilterMode: (mode) => {
    set({ filterMode: mode });
  },

  protectAll: () => {
    set((state) => ({
      apps: state.apps.map((a) => ({
        ...a,
        filterProfile: FilterProfile.Default,
        isWhitelisted: false,
      })),
    }));

    const repo = safeGetAppProfileRepo();
    if (repo) {
      const bundleIds = get().apps.map((a) => a.bundleId);
      repo.setBatchFilterProfile(bundleIds, FilterProfile.Default).catch(() => {
        set({ error: 'Failed to protect all apps' });
      });
    }
  },

  bypassNone: () => {
    // Same as protectAll - removes all bypasses
    set((state) => ({
      apps: state.apps.map((a) => ({
        ...a,
        filterProfile: FilterProfile.Default,
        isWhitelisted: false,
      })),
    }));

    const repo = safeGetAppProfileRepo();
    if (repo) {
      const bundleIds = get().apps.map((a) => a.bundleId);
      repo.setBatchFilterProfile(bundleIds, FilterProfile.Default).catch(() => {
        set({ error: 'Failed to remove bypasses' });
      });
    }
  },

  clearError: () => {
    set({ error: null });
  },
}));
