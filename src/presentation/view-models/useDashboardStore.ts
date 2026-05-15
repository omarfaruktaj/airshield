/**
 * useDashboardStore - Zustand store for Dashboard screen state.
 *
 * Manages time range selection, selected metric,
 * and refresh state for the main dashboard screen.
 * Uses real repository calls for data refresh.
 */

import { create } from 'zustand';
import { StatsTimeRange } from './useStatsStore';
import { getServiceContainer } from '@/infrastructure/di/ServiceContainer';
import { DnsEncryption } from '@/domain/types/enums';

// ── Types ──────────────────────────────────────────────────────────────

export type DashboardMetric = 'blocked' | 'saved' | 'connections' | 'rate';

interface DashboardStoreState {
  /** Selected time range for statistics */
  timeRange: StatsTimeRange;
  /** Currently highlighted metric card */
  selectedMetric: DashboardMetric | null;
  /** Whether the dashboard is refreshing */
  isRefreshing: boolean;
  /** Whether DNS encryption is enabled */
  dnsEncryptionEnabled: boolean;
  /** Last refresh timestamp */
  lastRefreshedAt: number | null;
}

interface DashboardStoreActions {
  /** Set the time range for stats */
  setTimeRange: (range: StatsTimeRange) => void;
  /** Select a metric card */
  setSelectedMetric: (metric: DashboardMetric | null) => void;
  /** Start a refresh (pull-to-refresh) */
  refresh: () => Promise<void>;
  /** Toggle DNS encryption */
  toggleDnsEncryption: () => Promise<void>;
  /** Reset to defaults */
  reset: () => void;
}

export type DashboardStore = DashboardStoreState & DashboardStoreActions;

// ── Initial State ─────────────────────────────────────────────────────

const initialState: DashboardStoreState = {
  timeRange: 'today',
  selectedMetric: null,
  isRefreshing: false,
  dnsEncryptionEnabled: false,
  lastRefreshedAt: null,
};

// ── Helpers ────────────────────────────────────────────────────────────

/** Safely get the stats repository */
function safeGetStatsRepo() {
  try {
    return getServiceContainer().getStatsRepository();
  } catch {
    return null;
  }
}

/** Safely get the VPN repository */
function safeGetVpnRepo() {
  try {
    return getServiceContainer().getVpnRepository();
  } catch {
    return null;
  }
}

// ── Store ─────────────────────────────────────────────────────────────

export const useDashboardStore = create<DashboardStore>((set, get) => ({
  ...initialState,

  setTimeRange: (range: StatsTimeRange) => {
    set({ timeRange: range });
  },

  setSelectedMetric: (metric: DashboardMetric | null) => {
    set({ selectedMetric: metric });
  },

  refresh: async () => {
    set({ isRefreshing: true });
    try {
      // Refresh stats from repository
      const statsRepo = safeGetStatsRepo();
      if (statsRepo) {
        await statsRepo.getStats();
      }

      // Refresh VPN state from repository
      const vpnRepo = safeGetVpnRepo();
      if (vpnRepo) {
        await vpnRepo.isActive();
      }

      set({
        isRefreshing: false,
        lastRefreshedAt: Date.now(),
      });
    } catch {
      set({ isRefreshing: false });
    }
  },

  toggleDnsEncryption: async () => {
    const previousValue = get().dnsEncryptionEnabled;
    // Optimistically flip the boolean
    set((state) => ({
      dnsEncryptionEnabled: !state.dnsEncryptionEnabled,
    }));

    try {
      const useCase = getServiceContainer().getToggleDnsEncryptionUseCase();
      const encryption = get().dnsEncryptionEnabled ? DnsEncryption.Doh : DnsEncryption.None;
      const result = await useCase.execute({ encryption });
      if (!result.ok) {
        // Revert on failure
        set({ dnsEncryptionEnabled: previousValue });
      }
    } catch {
      // Revert on error
      set({ dnsEncryptionEnabled: previousValue });
    }
  },

  reset: () => {
    set(initialState);
  },
}));
