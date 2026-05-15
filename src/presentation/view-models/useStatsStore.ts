/**
 * useStatsStore - Zustand store for statistics tracking.
 *
 * Manages current stats, historical data, top domains,
 * per-app breakdown, and computed values.
 * Uses StatsRepository from the domain layer via DI infrastructure.
 */

import { create } from 'zustand';
import { VpnStats, DomainStat, AppStat } from '@/domain/entities';
import { getServiceContainer } from '@/infrastructure/di/ServiceContainer';

// ── Types ──────────────────────────────────────────────────────────────

export type StatsTimeRange = 'today' | 'week' | 'month';

export interface HourlyStats {
  hour: number; // 0-23
  blocked: number;
  allowed: number;
}

export interface DailyStats {
  date: string; // YYYY-MM-DD
  blocked: number;
  allowed: number;
}

interface StatsStoreState {
  /** Current live statistics snapshot */
  currentStats: VpnStats;
  /** Hourly breakdown for the current day */
  hourlyHistory: HourlyStats[];
  /** Daily breakdown for the selected range */
  dailyHistory: DailyStats[];
  /** Top blocked domains */
  topDomains: DomainStat[];
  /** Per-app breakdown */
  perAppBreakdown: AppStat[];
  /** Whether stats are being fetched */
  isLoading: boolean;
  /** Error message if stats fetch failed */
  error: string | null;
  /** Selected time range for history */
  timeRange: StatsTimeRange;
}

interface StatsStoreActions {
  /** Fetch current stats from repository */
  fetchStats: () => Promise<void>;
  /** Fetch historical data for the given time range */
  fetchHistory: (range: StatsTimeRange) => Promise<void>;
  /** Fetch top blocked domains */
  fetchTopDomains: () => Promise<void>;
  /** Set the current stats (from live VPN module events) */
  setCurrentStats: (stats: VpnStats) => void;
  /** Set time range */
  setTimeRange: (range: StatsTimeRange) => void;
  /** Reset store */
  reset: () => void;
}

export type StatsStore = StatsStoreState & StatsStoreActions;

// ── Initial State ─────────────────────────────────────────────────────

const initialState: StatsStoreState = {
  currentStats: VpnStats.empty,
  hourlyHistory: [],
  dailyHistory: [],
  topDomains: [],
  perAppBreakdown: [],
  isLoading: false,
  error: null,
  timeRange: 'today',
};

// ── Helpers ────────────────────────────────────────────────────────────

/** Safely get the stats repository, returns null if not available */
function safeGetStatsRepo() {
  try {
    return getServiceContainer().getStatsRepository();
  } catch {
    return null;
  }
}

/** Compute the date range start for a given StatsTimeRange */
function getRangeStart(range: StatsTimeRange): Date {
  const now = new Date();
  switch (range) {
    case 'today':
      return new Date(now.getFullYear(), now.getMonth(), now.getDate());
    case 'week': {
      const dayOfWeek = now.getDay();
      const diff = dayOfWeek === 0 ? 6 : dayOfWeek - 1; // Monday start
      const start = new Date(now);
      start.setDate(now.getDate() - diff);
      start.setHours(0, 0, 0, 0);
      return start;
    }
    case 'month':
      return new Date(now.getFullYear(), now.getMonth(), 1);
  }
}

/** Convert daily VpnStats array to DailyStats[] */
function toDailyStats(statsList: VpnStats[]): DailyStats[] {
  return statsList.map((s, i) => ({
    date: new Date(Date.now() - (statsList.length - 1 - i) * 86400000).toISOString().split('T')[0] ?? '',
    blocked: s.blockedCount,
    allowed: s.totalRequests - s.blockedCount,
  }));
}

// ── Store ─────────────────────────────────────────────────────────────

export const useStatsStore = create<StatsStore>((set, get) => ({
  ...initialState,

  fetchStats: async () => {
    set({ isLoading: true, error: null });
    try {
      const repo = safeGetStatsRepo();
      if (!repo) {
        // Data layer not initialized — show empty state
        set({
          currentStats: VpnStats.empty,
          topDomains: [],
          perAppBreakdown: [],
          isLoading: false,
        });
        return;
      }

      const result = await repo.getStats();
      if (result.ok) {
        set({
          currentStats: result.value,
          topDomains: [...result.value.topBlockedDomains] as DomainStat[],
          perAppBreakdown: [...result.value.perAppBreakdown] as AppStat[],
          isLoading: false,
        });
      } else {
        set({
          error: result.error.message,
          isLoading: false,
        });
      }
    } catch (err) {
      set({
        error: err instanceof Error ? err.message : 'Failed to fetch stats',
        isLoading: false,
      });
    }
  },

  fetchHistory: async (range: StatsTimeRange) => {
    set({ isLoading: true, error: null, timeRange: range });
    try {
      const repo = safeGetStatsRepo();
      if (!repo) {
        set({ dailyHistory: [], hourlyHistory: [], isLoading: false });
        return;
      }

      const start = getRangeStart(range);
      const end = new Date();

      // Fetch daily stats for the range
      const dailyResult = await repo.getDailyStats(start, end);
      if (dailyResult.ok) {
        const dailyHistory = toDailyStats(dailyResult.value);
        set({ dailyHistory, isLoading: false });
      } else {
        set({ error: dailyResult.error.message, isLoading: false });
      }

      // Build hourly stats from today's blocked requests
      if (range === 'today') {
        const todayStart = new Date();
        todayStart.setHours(0, 0, 0, 0);
        const now = new Date();
        const hours: HourlyStats[] = [];

        for (let h = 0; h <= now.getHours(); h++) {
          const hourStart = new Date(todayStart);
          hourStart.setHours(h, 0, 0, 0);
          const hourEnd = new Date(todayStart);
          hourEnd.setHours(h, 59, 59, 999);

          const hourResult = await repo.getStatsByRange(hourStart, hourEnd);
          if (hourResult.ok) {
            const hourStats = hourResult.value;
            hours.push({
              hour: h,
              blocked: hourStats.blockedCount,
              allowed: Math.max(0, hourStats.totalRequests - hourStats.blockedCount),
            });
          } else {
            hours.push({ hour: h, blocked: 0, allowed: 0 });
          }
        }
        set({ hourlyHistory: hours });
      }
    } catch (err) {
      set({
        error: err instanceof Error ? err.message : 'Failed to fetch history',
        isLoading: false,
      });
    }
  },

  fetchTopDomains: async () => {
    set({ isLoading: true, error: null });
    try {
      const repo = safeGetStatsRepo();
      if (!repo) {
        set({ topDomains: [], isLoading: false });
        return;
      }

      const result = await repo.getTopBlockedDomains(10);
      if (result.ok) {
        set({ topDomains: result.value, isLoading: false });
      } else {
        set({ error: result.error.message, isLoading: false });
      }
    } catch (err) {
      set({
        error: err instanceof Error ? err.message : 'Failed to fetch top domains',
        isLoading: false,
      });
    }
  },

  setCurrentStats: (stats: VpnStats) => {
    set({
      currentStats: stats,
      topDomains: [...stats.topBlockedDomains] as DomainStat[],
      perAppBreakdown: [...stats.perAppBreakdown] as AppStat[],
    });
  },

  setTimeRange: (range: StatsTimeRange) => {
    set({ timeRange: range });
    get().fetchHistory(range);
  },

  reset: () => {
    set(initialState);
  },
}));

// ── Computed Selectors ─────────────────────────────────────────────────

/** Select the total blocked count for the current period */
export const selectBlockedToday = (state: StatsStore): number => state.currentStats.blockedCount;

/** Select the total data saved in human-readable format */
export const selectSavedData = (state: StatsStore): string =>
  state.currentStats.bytesSavedFormatted;

/** Select the blocking rate percentage */
export const selectBlockingRate = (state: StatsStore): number => state.currentStats.blockRate;
