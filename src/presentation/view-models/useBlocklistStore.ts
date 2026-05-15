/**
 * useBlocklistStore - Zustand store for blocklist source management.
 *
 * Manages blocklist sources state, CRUD operations, and update lifecycle.
 * Uses BlocklistRepository from the domain layer via DI infrastructure.
 * Follows the established Zustand pattern with typed state and actions.
 */

import { create } from 'zustand';
import { BlocklistSource } from '@/domain/entities';
import { BlocklistFormat, BlocklistCategory } from '@/domain/types/enums';
import { getServiceContainer } from '@/infrastructure/di/ServiceContainer';

// ── Types ──────────────────────────────────────────────────────────────

export interface BlocklistSourceItem {
  id: string;
  name: string;
  url: string;
  format: BlocklistFormat;
  lastUpdated: Date | null;
  entryCount: number;
  isEnabled: boolean;
  category: BlocklistCategory;
  isPredefined: boolean;
  isUpdating: boolean;
}

interface BlocklistState {
  /** All blocklist sources */
  sources: BlocklistSourceItem[];
  /** Global loading state */
  isLoading: boolean;
  /** Whether an update-all operation is running */
  isUpdating: boolean;
  /** Timestamp of last full update */
  lastUpdated: Date | null;
  /** Current search query */
  searchQuery: string;
  /** Error message if any */
  error: string | null;
}

interface BlocklistActions {
  /** Fetch and initialize all sources */
  fetchSources: () => Promise<void>;
  /** Add a new custom source */
  addSource: (props: {
    name: string;
    url: string;
    format?: BlocklistFormat;
    category?: BlocklistCategory;
  }) => Promise<void>;
  /** Remove a source by ID */
  removeSource: (sourceId: string) => Promise<void>;
  /** Toggle a source enabled/disabled */
  toggleSource: (sourceId: string) => void;
  /** Update all enabled sources */
  updateAll: () => Promise<void>;
  /** Update a single source */
  updateSource: (sourceId: string) => Promise<void>;
  /** Set search query */
  searchSources: (query: string) => void;
  /** Clear error */
  clearError: () => void;
}

// ── Selectors ──────────────────────────────────────────────────────────

export const selectEnabledCount = (state: BlocklistState): number => {
  return state.sources.filter((s) => s.isEnabled).length;
};

export const selectTotalRules = (state: BlocklistState): number => {
  return state.sources.filter((s) => s.isEnabled).reduce((sum, s) => sum + s.entryCount, 0);
};

export const selectFilteredSources = (state: BlocklistState): BlocklistSourceItem[] => {
  if (!state.searchQuery.trim()) return state.sources;
  const q = state.searchQuery.toLowerCase().trim();
  return state.sources.filter(
    (s) =>
      s.name.toLowerCase().includes(q) ||
      s.url.toLowerCase().includes(q) ||
      s.category.toLowerCase().includes(q),
  );
};

// ── Helpers ────────────────────────────────────────────────────────────

/** Safely get the blocklist repository, returns null if not available */
function safeGetBlocklistRepo() {
  try {
    return getServiceContainer().getBlocklistRepository();
  } catch {
    return null;
  }
}

/** Convert a BlocklistSource domain entity to a store item */
function sourceToItem(source: BlocklistSource): BlocklistSourceItem {
  return {
    id: source.id,
    name: source.name,
    url: source.url,
    format: source.format,
    lastUpdated: source.lastUpdated,
    entryCount: source.entryCount,
    isEnabled: source.isEnabled,
    category: source.category,
    isPredefined: source.id.startsWith('predefined_') || source.id.startsWith('bl_'),
    isUpdating: false,
  };
}

// ── Store ──────────────────────────────────────────────────────────────

export const useBlocklistStore = create<BlocklistState & BlocklistActions>()(
  (set, get) => ({
    // ── State ──────────────────────────────────────────────────────
    sources: [],
    isLoading: false,
    isUpdating: false,
    lastUpdated: null,
    searchQuery: '',
    error: null,

    // ── Actions ────────────────────────────────────────────────────
    fetchSources: async () => {
      set({ isLoading: true, error: null });
      try {
        const repo = safeGetBlocklistRepo();
        if (!repo) {
          set({ isLoading: false });
          return;
        }

        const result = await repo.getSources();
        if (result.ok) {
          const sources = result.value.map(sourceToItem);
          set({ sources, isLoading: false });
        } else {
          set({ isLoading: false, error: result.error.message });
        }
      } catch {
        set({ isLoading: false, error: 'Failed to load blocklists' });
      }
    },

    addSource: async (props) => {
      set({ error: null });
      try {
        const repo = safeGetBlocklistRepo();
        if (!repo) {
          set({ error: 'Repository not available' });
          return;
        }

        const result = await repo.addSource({
          name: props.name,
          url: props.url,
          format: props.format,
          category: props.category,
        });

        if (result.ok) {
          const newItem = sourceToItem(result.value);
          set((state) => ({
            sources: [...state.sources, newItem],
          }));
        } else {
          set({ error: result.error.message });
        }
      } catch {
        set({ error: 'Failed to add blocklist source' });
      }
    },

    removeSource: async (sourceId) => {
      set({ error: null });
      try {
        const repo = safeGetBlocklistRepo();
        if (!repo) {
          set({ error: 'Repository not available' });
          return;
        }

        const result = await repo.removeSource(sourceId);
        if (result.ok) {
          set((state) => ({
            sources: state.sources.filter((s) => s.id !== sourceId),
          }));
        } else {
          set({ error: result.error.message });
        }
      } catch {
        set({ error: 'Failed to remove blocklist source' });
      }
    },

    toggleSource: (sourceId) => {
      // Optimistic update
      set((state) => ({
        sources: state.sources.map((s) =>
          s.id === sourceId ? { ...s, isEnabled: !s.isEnabled } : s,
        ),
      }));

      // Persist to repository
      const repo = safeGetBlocklistRepo();
      if (repo) {
        repo.toggleSource(sourceId).catch(() => {
          // Revert on failure
          set((state) => ({
            sources: state.sources.map((s) =>
              s.id === sourceId ? { ...s, isEnabled: !s.isEnabled } : s,
            ),
            error: 'Failed to toggle blocklist source',
          }));
        });
      }
    },

    updateAll: async () => {
      set({ isUpdating: true, error: null });
      try {
        const repo = safeGetBlocklistRepo();
        if (!repo) {
          set({ isUpdating: false, error: 'Repository not available' });
          return;
        }

        // Mark each enabled source as updating
        set((state) => ({
          sources: state.sources.map((s) => (s.isEnabled ? { ...s, isUpdating: true } : s)),
        }));

        const result = await repo.updateAllEnabled();
        if (result.ok) {
          // Refresh all sources from repository to get updated entry counts
          const sourcesResult = await repo.getSources();
          if (sourcesResult.ok) {
            const updatedSources = sourcesResult.value.map(sourceToItem);
            set({
              sources: updatedSources,
              isUpdating: false,
              lastUpdated: new Date(),
            });
          } else {
            set({ isUpdating: false, error: sourcesResult.error.message });
          }
        } else {
          set({ isUpdating: false, error: result.error.message });
        }
      } catch {
        set({ isUpdating: false, error: 'Failed to update blocklists' });
      }
    },

    updateSource: async (sourceId) => {
      set((state) => ({
        sources: state.sources.map((s) => (s.id === sourceId ? { ...s, isUpdating: true } : s)),
        error: null,
      }));

      try {
        const repo = safeGetBlocklistRepo();
        if (!repo) {
          set((state) => ({
            sources: state.sources.map((s) =>
              s.id === sourceId ? { ...s, isUpdating: false } : s,
            ),
            error: 'Repository not available',
          }));
          return;
        }

        const result = await repo.updateBlocklist(sourceId);
        if (result.ok) {
          const updatedItem = sourceToItem(result.value);
          set((state) => ({
            sources: state.sources.map((s) =>
              s.id === sourceId ? { ...updatedItem, isUpdating: false } : s,
            ),
          }));
        } else {
          set((state) => ({
            sources: state.sources.map((s) =>
              s.id === sourceId ? { ...s, isUpdating: false } : s,
            ),
            error: result.error.message,
          }));
        }
      } catch {
        set((state) => ({
          sources: state.sources.map((s) => (s.id === sourceId ? { ...s, isUpdating: false } : s)),
          error: 'Failed to update blocklist',
        }));
      }
    },

    searchSources: (query) => {
      set({ searchQuery: query });
    },

    clearError: () => {
      set({ error: null });
    },
  }),
);
