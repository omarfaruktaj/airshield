/**
 * useBlocklists - Hook for blocklist operations.
 *
 * Wraps the useBlocklistStore and useFilterRuleStore to provide
 * a unified interface for blocklist screen operations.
 * Handles loading states, error recovery, and data fetching.
 * Uses proper React state for isRefreshing instead of a stale ref.
 */

import { useCallback, useState } from 'react';
import {
  useBlocklistStore,
  BlocklistSourceItem,
  selectFilteredSources,
  selectEnabledCount,
  selectTotalRules,
} from '@/presentation/view-models/useBlocklistStore';
import { useFilterRuleStore, FilterRuleItem } from '@/presentation/view-models/useFilterRuleStore';
import { BlocklistFormat, BlocklistCategory, FilterRuleType } from '@/domain/types/enums';

// ── Types ──────────────────────────────────────────────────────────────

export type BlocklistTab = 'sources' | 'customRules' | 'whitelist';

interface UseBlocklistsReturn {
  // Blocklist sources
  sources: BlocklistSourceItem[];
  filteredSources: BlocklistSourceItem[];
  isLoading: boolean;
  isUpdating: boolean;
  enabledCount: number;
  totalRules: number;
  lastUpdated: Date | null;
  searchQuery: string;
  error: string | null;

  // Source actions
  fetchSources: () => Promise<void>;
  addSource: (props: {
    name: string;
    url: string;
    format?: BlocklistFormat;
    category?: BlocklistCategory;
  }) => Promise<void>;
  removeSource: (sourceId: string) => Promise<void>;
  toggleSource: (sourceId: string) => void;
  updateAll: () => Promise<void>;
  updateSource: (sourceId: string) => Promise<void>;
  searchSources: (query: string) => void;
  clearError: () => void;

  // Custom rules
  customRules: FilterRuleItem[];
  filteredRules: FilterRuleItem[];
  activeRuleCount: number;
  ruleFilterMode: 'all' | 'block' | 'allow';

  // Rule actions
  addRule: (domain: string, type: FilterRuleType) => void;
  removeRule: (ruleId: string) => void;
  removeRuleByDomain: (domain: string) => void;
  toggleRule: (ruleId: string) => void;
  importRules: (domains: string[], type: FilterRuleType, source: string) => number;
  exportRules: () => string;
  searchRules: (query: string) => void;
  setRuleFilterMode: (mode: 'all' | 'block' | 'allow') => void;

  // Whitelist/Blacklist
  whitelist: string[];
  blacklist: string[];
  addWhitelist: (domain: string) => void;
  removeWhitelist: (domain: string) => void;
  addBlacklist: (domain: string) => void;
  removeBlacklist: (domain: string) => void;

  // Refresh
  refresh: () => Promise<void>;
  isRefreshing: boolean;
}

// ── Hook ───────────────────────────────────────────────────────────────

export function useBlocklists(): UseBlocklistsReturn {
  // Use proper React state for isRefreshing instead of a ref
  // This ensures the component re-renders when refreshing state changes
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Blocklist store selectors
  const sources = useBlocklistStore((s) => s.sources);
  const isLoading = useBlocklistStore((s) => s.isLoading);
  const isUpdating = useBlocklistStore((s) => s.isUpdating);
  const lastUpdated = useBlocklistStore((s) => s.lastUpdated);
  const searchQuery = useBlocklistStore((s) => s.searchQuery);
  const blocklistError = useBlocklistStore((s) => s.error);

  // Computed selectors
  const filteredSources = useBlocklistStore(selectFilteredSources);
  const enabledCount = useBlocklistStore(selectEnabledCount);
  const totalRules = useBlocklistStore(selectTotalRules);

  // Blocklist store actions
  const fetchSources = useBlocklistStore((s) => s.fetchSources);
  const addSource = useBlocklistStore((s) => s.addSource);
  const removeSource = useBlocklistStore((s) => s.removeSource);
  const toggleSource = useBlocklistStore((s) => s.toggleSource);
  const updateAll = useBlocklistStore((s) => s.updateAll);
  const updateSource = useBlocklistStore((s) => s.updateSource);
  const searchSources = useBlocklistStore((s) => s.searchSources);
  const clearBlocklistError = useBlocklistStore((s) => s.clearError);

  // Filter rule store selectors
  const customRules = useFilterRuleStore((s) => s.customRules);
  const filteredRules = useFilterRuleStore((s) => s.filteredRules);
  const activeRuleCount = useFilterRuleStore((s) => s.activeRuleCount);
  const ruleFilterMode = useFilterRuleStore((s) => s.filterMode);
  const ruleError = useFilterRuleStore((s) => s.error);

  // Filter rule store actions
  const addRule = useFilterRuleStore((s) => s.addRule);
  const removeRule = useFilterRuleStore((s) => s.removeRule);
  const removeRuleByDomain = useFilterRuleStore((s) => s.removeRuleByDomain);
  const toggleRule = useFilterRuleStore((s) => s.toggleRule);
  const importRules = useFilterRuleStore((s) => s.importRules);
  const exportRules = useFilterRuleStore((s) => s.exportRules);
  const searchRules = useFilterRuleStore((s) => s.searchRules);
  const setRuleFilterMode = useFilterRuleStore((s) => s.setFilterMode);

  // Whitelist/Blacklist
  const whitelist = useFilterRuleStore((s) => s.whitelist);
  const blacklist = useFilterRuleStore((s) => s.blacklist);
  const addWhitelist = useFilterRuleStore((s) => s.addWhitelist);
  const removeWhitelist = useFilterRuleStore((s) => s.removeWhitelist);
  const addBlacklist = useFilterRuleStore((s) => s.addBlacklist);
  const removeBlacklist = useFilterRuleStore((s) => s.removeBlacklist);

  const refresh = useCallback(async () => {
    if (isRefreshing) return;
    setIsRefreshing(true);
    try {
      await fetchSources();
    } finally {
      setIsRefreshing(false);
    }
  }, [fetchSources, isRefreshing]);

  const clearError = useCallback(() => {
    clearBlocklistError();
  }, [clearBlocklistError]);

  return {
    // Sources
    sources,
    filteredSources,
    isLoading,
    isUpdating,
    enabledCount,
    totalRules,
    lastUpdated,
    searchQuery,
    error: blocklistError || ruleError,

    // Source actions
    fetchSources,
    addSource,
    removeSource,
    toggleSource,
    updateAll,
    updateSource,
    searchSources,
    clearError,

    // Rules
    customRules,
    filteredRules,
    activeRuleCount,
    ruleFilterMode,

    // Rule actions
    addRule,
    removeRule,
    removeRuleByDomain,
    toggleRule,
    importRules,
    exportRules,
    searchRules,
    setRuleFilterMode,

    // Whitelist/Blacklist
    whitelist,
    blacklist,
    addWhitelist,
    removeWhitelist,
    addBlacklist,
    removeBlacklist,

    // Refresh
    refresh,
    isRefreshing,
  };
}
