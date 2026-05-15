/**
 * useAppProfiles - Hook for per-app VPN control.
 *
 * Wraps the useAppProfileStore to provide a convenient interface
 * for the apps screen. Handles fetch lifecycle, search, and filtering.
 */

import { useCallback, useEffect, useState } from 'react';
import { useAppProfileStore, AppInfo } from '@/presentation/view-models/useAppProfileStore';
import { FilterProfile } from '@/domain/types/enums';

// ── Types ──────────────────────────────────────────────────────────────

interface UseAppProfilesReturn {
  /** All app profiles */
  apps: AppInfo[];
  /** Filtered apps based on search and mode */
  filteredApps: AppInfo[];
  /** Loading state */
  isLoading: boolean;
  /** Current search query */
  searchQuery: string;
  /** Active filter mode */
  filterMode: 'all' | 'protected' | 'bypassed';
  /** Number of bypassed apps */
  bypassedCount: number;
  /** Number of protected apps */
  protectedCount: number;
  /** Error message */
  error: string | null;

  // Actions
  /** Fetch installed apps */
  fetchApps: () => Promise<void>;
  /** Update an app's profile */
  updateProfile: (
    bundleId: string,
    updates: { isWhitelisted?: boolean; filterProfile?: FilterProfile },
  ) => void;
  /** Set whitelist status */
  setWhitelist: (bundleId: string, isWhitelisted: boolean) => void;
  /** Toggle app bypass */
  toggleAppBypass: (bundleId: string) => void;
  /** Set filter profile */
  setFilterProfile: (bundleId: string, profile: FilterProfile) => void;
  /** Search apps */
  searchApps: (query: string) => void;
  /** Set filter mode */
  setFilterMode: (mode: 'all' | 'protected' | 'bypassed') => void;
  /** Protect all apps */
  protectAll: () => void;
  /** Remove bypass from all */
  bypassNone: () => void;
  /** Clear error */
  clearError: () => void;

  /** Refresh apps */
  refresh: () => Promise<void>;
  /** Whether a refresh is in progress */
  isRefreshing: boolean;
}

// ── Hook ───────────────────────────────────────────────────────────────

export function useAppProfiles(): UseAppProfilesReturn {
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Store selectors
  const apps = useAppProfileStore((s) => s.apps);
  const filteredApps = useAppProfileStore((s) => s.filteredApps);
  const isLoading = useAppProfileStore((s) => s.isLoading);
  const searchQuery = useAppProfileStore((s) => s.searchQuery);
  const filterMode = useAppProfileStore((s) => s.filterMode);
  const bypassedCount = useAppProfileStore((s) => s.bypassedCount);
  const protectedCount = useAppProfileStore((s) => s.protectedCount);
  const error = useAppProfileStore((s) => s.error);

  // Store actions
  const fetchApps = useAppProfileStore((s) => s.fetchApps);
  const updateProfile = useAppProfileStore((s) => s.updateProfile);
  const setWhitelist = useAppProfileStore((s) => s.setWhitelist);
  const toggleAppBypass = useAppProfileStore((s) => s.toggleAppBypass);
  const setFilterProfile = useAppProfileStore((s) => s.setFilterProfile);
  const searchApps = useAppProfileStore((s) => s.searchApps);
  const setFilterMode = useAppProfileStore((s) => s.setFilterMode);
  const protectAll = useAppProfileStore((s) => s.protectAll);
  const bypassNone = useAppProfileStore((s) => s.bypassNone);
  const clearError = useAppProfileStore((s) => s.clearError);

  const refresh = useCallback(async () => {
    setIsRefreshing(true);
    try {
      await fetchApps();
    } finally {
      setIsRefreshing(false);
    }
  }, [fetchApps]);

  return {
    apps,
    filteredApps,
    isLoading,
    searchQuery,
    filterMode,
    bypassedCount,
    protectedCount,
    error,

    fetchApps,
    updateProfile,
    setWhitelist,
    toggleAppBypass,
    setFilterProfile,
    searchApps,
    setFilterMode,
    protectAll,
    bypassNone,
    clearError,

    refresh,
    isRefreshing,
  };
}
