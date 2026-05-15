/**
 * useFilterRuleStore - Zustand store for custom filter rules management.
 *
 * Manages custom block/allow rules, whitelist, and blacklist domains.
 * Supports search, import/export, and toggle operations.
 * Uses FilterRuleRepository from the domain layer via DI infrastructure.
 */

import { create } from 'zustand';
import { FilterRuleType } from '@/domain/types/enums';
import { FilterRule } from '@/domain/entities';
import { getServiceContainer } from '@/infrastructure/di/ServiceContainer';

// ── Types ──────────────────────────────────────────────────────────────

export interface FilterRuleItem {
  id: string;
  domain: string;
  type: FilterRuleType;
  source: string;
  isActive: boolean;
  createdAt: Date;
}

type FilterMode = 'all' | 'block' | 'allow';

interface FilterRuleState {
  /** All custom filter rules */
  customRules: FilterRuleItem[];
  /** Whitelist (allowed) domains */
  whitelist: string[];
  /** Blacklist (blocked) domains */
  blacklist: string[];
  /** Loading state */
  isLoading: boolean;
  /** Current search query */
  searchQuery: string;
  /** Active filter mode for display */
  filterMode: FilterMode;
  /** Error message */
  error: string | null;
}

interface FilterRuleActions {
  /** Add a new rule */
  addRule: (domain: string, type: FilterRuleType) => void;
  /** Remove a rule by ID */
  removeRule: (ruleId: string) => void;
  /** Remove a rule by domain name */
  removeRuleByDomain: (domain: string) => void;
  /** Toggle a rule active/inactive */
  toggleRule: (ruleId: string) => void;
  /** Import multiple rules */
  importRules: (domains: string[], type: FilterRuleType, source: string) => number;
  /** Export rules as text */
  exportRules: () => string;
  /** Set search query */
  searchRules: (query: string) => void;
  /** Set filter mode */
  setFilterMode: (mode: FilterMode) => void;
  /** Add domain to whitelist */
  addWhitelist: (domain: string) => void;
  /** Remove domain from whitelist */
  removeWhitelist: (domain: string) => void;
  /** Add domain to blacklist */
  addBlacklist: (domain: string) => void;
  /** Remove domain from blacklist */
  removeBlacklist: (domain: string) => void;
  /** Clear error */
  clearError: () => void;
  /** Load rules from storage */
  fetchRules: () => Promise<void>;
}

interface FilterRuleComputed {
  /** Number of active rules */
  activeRuleCount: number;
  /** Filtered rules based on search and mode */
  filteredRules: FilterRuleItem[];
}

// ── Helpers ────────────────────────────────────────────────────────────

/** Safely get the filter rule repository, returns null if not available */
function safeGetFilterRuleRepo() {
  try {
    return getServiceContainer().getFilterRuleRepository();
  } catch {
    return null;
  }
}

/** Convert a FilterRule domain entity to a store item */
function ruleToItem(rule: FilterRule): FilterRuleItem {
  return {
    id: rule.id,
    domain: rule.domain,
    type: rule.type,
    source: rule.source,
    isActive: rule.isActive,
    createdAt: rule.createdAt,
  };
}

// ── Store ──────────────────────────────────────────────────────────────

export const useFilterRuleStore = create<
  FilterRuleState & FilterRuleActions & FilterRuleComputed
>()((set, get) => ({
  // ── State ──────────────────────────────────────────────────────
  customRules: [],
  whitelist: [],
  blacklist: [],
  isLoading: false,
  searchQuery: '',
  filterMode: 'all',
  error: null,

  // ── Computed ───────────────────────────────────────────────────
  get activeRuleCount(): number {
    return get().customRules.filter((r) => r.isActive).length;
  },

  get filteredRules(): FilterRuleItem[] {
    const { customRules, searchQuery, filterMode } = get();
    let filtered = customRules;

    // Filter by type
    if (filterMode === 'block') {
      filtered = filtered.filter((r) => r.type === FilterRuleType.Block);
    } else if (filterMode === 'allow') {
      filtered = filtered.filter((r) => r.type === FilterRuleType.Allow);
    }

    // Filter by search
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      filtered = filtered.filter(
        (r) => r.domain.toLowerCase().includes(q) || r.source.toLowerCase().includes(q),
      );
    }

    return filtered;
  },

  // ── Actions ────────────────────────────────────────────────────
  addRule: (domain, type) => {
    const trimmed = domain.trim().toLowerCase();
    if (!trimmed) {
      set({ error: 'Domain cannot be empty' });
      return;
    }

    const existing = get().customRules.find((r) => r.domain === trimmed);
    if (existing) {
      set({ error: 'A rule for this domain already exists' });
      return;
    }

    // Optimistic add
    const tempId = `rule_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
    const newRule: FilterRuleItem = {
      id: tempId,
      domain: trimmed,
      type,
      source: 'custom',
      isActive: true,
      createdAt: new Date(),
    };

    set((state) => ({
      customRules: [newRule, ...state.customRules],
      error: null,
    }));

    // Persist to repository
    const repo = safeGetFilterRuleRepo();
    if (repo) {
      repo
        .addRule({
          domain: trimmed,
          type,
          source: 'custom',
          isActive: true,
        })
        .catch(() => {
          set({ error: 'Failed to persist rule' });
        });
    }
  },

  removeRule: (ruleId) => {
    set((state) => ({
      customRules: state.customRules.filter((r) => r.id !== ruleId),
    }));

    const repo = safeGetFilterRuleRepo();
    if (repo) {
      repo.removeRule(ruleId).catch(() => {
        set({ error: 'Failed to remove rule from storage' });
      });
    }
  },

  removeRuleByDomain: (domain) => {
    const d = domain.toLowerCase().trim();
    const removed = get().customRules.find((r) => r.domain === d);
    set((state) => ({
      customRules: state.customRules.filter((r) => r.domain !== d),
    }));

    if (removed) {
      const repo = safeGetFilterRuleRepo();
      if (repo) {
        repo.removeRule(removed.id).catch(() => {
          set({ error: 'Failed to remove rule from storage' });
        });
      }
    }
  },

  toggleRule: (ruleId) => {
    set((state) => ({
      customRules: state.customRules.map((r) =>
        r.id === ruleId ? { ...r, isActive: !r.isActive } : r,
      ),
    }));

    const repo = safeGetFilterRuleRepo();
    if (repo) {
      repo.toggleRule(ruleId).catch(() => {
        // Revert on failure
        set((state) => ({
          customRules: state.customRules.map((r) =>
            r.id === ruleId ? { ...r, isActive: !r.isActive } : r,
          ),
          error: 'Failed to toggle rule',
        }));
      });
    }
  },

  importRules: (domains, type, source) => {
    const existing = new Set(get().customRules.map((r) => r.domain));
    let imported = 0;

    const newRules: FilterRuleItem[] = [];
    for (const domain of domains) {
      const trimmed = domain.trim().toLowerCase();
      if (trimmed && !existing.has(trimmed)) {
        newRules.push({
          id: `rule_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`,
          domain: trimmed,
          type,
          source,
          isActive: true,
          createdAt: new Date(),
        });
        existing.add(trimmed);
        imported++;
      }
    }

    set((state) => ({
      customRules: [...newRules, ...state.customRules],
    }));

    // Persist to repository
    const repo = safeGetFilterRuleRepo();
    if (repo) {
      repo.importRules(source, domains, type).catch(() => {
        set({ error: 'Failed to persist imported rules' });
      });
    }

    return imported;
  },

  exportRules: () => {
    const { customRules, whitelist, blacklist } = get();
    const lines: string[] = [
      '# AirShield Filter Rules Export',
      `# Exported at: ${new Date().toISOString()}`,
      '',
      '## Block Rules',
      ...customRules
        .filter((r) => r.type === FilterRuleType.Block && r.isActive)
        .map((r) => r.domain),
      '',
      '## Allow Rules',
      ...customRules
        .filter((r) => r.type === FilterRuleType.Allow && r.isActive)
        .map((r) => r.domain),
      '',
      '## Whitelist',
      ...whitelist,
      '',
      '## Blacklist',
      ...blacklist,
    ];
    return lines.join('\n');
  },

  searchRules: (query) => {
    set({ searchQuery: query });
  },

  setFilterMode: (mode) => {
    set({ filterMode: mode });
  },

  addWhitelist: (domain) => {
    const trimmed = domain.trim().toLowerCase();
    if (!trimmed) return;
    set((state) => {
      if (state.whitelist.includes(trimmed)) return state;
      return { whitelist: [...state.whitelist, trimmed] };
    });

    // Persist as an allow rule via repository
    const repo = safeGetFilterRuleRepo();
    if (repo) {
      repo
        .addRule({
          domain: trimmed,
          type: FilterRuleType.Allow,
          source: 'whitelist',
          isActive: true,
        })
        .catch(() => {
          // Silent failure for whitelist persistence
        });
    }
  },

  removeWhitelist: (domain) => {
    set((state) => ({
      whitelist: state.whitelist.filter((d) => d !== domain),
    }));

    // Remove from repository
    const rule = get().customRules.find((r) => r.domain === domain && r.source === 'whitelist');
    if (rule) {
      const repo = safeGetFilterRuleRepo();
      if (repo) {
        repo.removeRule(rule.id).catch(() => {
          // Silent failure
        });
      }
    }
  },

  addBlacklist: (domain) => {
    const trimmed = domain.trim().toLowerCase();
    if (!trimmed) return;
    set((state) => {
      if (state.blacklist.includes(trimmed)) return state;
      return { blacklist: [...state.blacklist, trimmed] };
    });

    // Persist as a block rule via repository
    const repo = safeGetFilterRuleRepo();
    if (repo) {
      repo
        .addRule({
          domain: trimmed,
          type: FilterRuleType.Block,
          source: 'blacklist',
          isActive: true,
        })
        .catch(() => {
          // Silent failure for blacklist persistence
        });
    }
  },

  removeBlacklist: (domain) => {
    set((state) => ({
      blacklist: state.blacklist.filter((d) => d !== domain),
    }));

    // Remove from repository
    const rule = get().customRules.find((r) => r.domain === domain && r.source === 'blacklist');
    if (rule) {
      const repo = safeGetFilterRuleRepo();
      if (repo) {
        repo.removeRule(rule.id).catch(() => {
          // Silent failure
        });
      }
    }
  },

  clearError: () => {
    set({ error: null });
  },

  fetchRules: async () => {
    set({ isLoading: true, error: null });
    try {
      const repo = safeGetFilterRuleRepo();
      if (!repo) {
        set({ isLoading: false });
        return;
      }

      const result = await repo.getRules();
      if (result.ok) {
        const rules = result.value.map(ruleToItem);

        // Separate whitelist and blacklist from custom rules
        const customRules = rules.filter(
          (r) => r.source === 'custom' || r.source.startsWith('bl_'),
        );
        const whitelist = rules
          .filter((r) => r.source === 'whitelist' && r.type === FilterRuleType.Allow)
          .map((r) => r.domain);
        const blacklist = rules
          .filter((r) => r.source === 'blacklist' && r.type === FilterRuleType.Block)
          .map((r) => r.domain);

        set({
          customRules: rules, // Keep all rules together for filtering
          whitelist,
          blacklist,
          isLoading: false,
        });
      } else {
        set({ isLoading: false, error: result.error.message });
      }
    } catch {
      set({ isLoading: false, error: 'Failed to load filter rules' });
    }
  },
}));
