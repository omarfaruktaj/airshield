/**
 * useAnalytics - Hook for analytics data fetching and computed metrics.
 */

import { useEffect, useCallback } from 'react';
import { useAnalyticsStore } from '@/presentation/view-models/useAnalyticsStore';
import type { AnalyticsTimeRange } from '@/presentation/view-models/useAnalyticsStore';

export interface UseAnalyticsReturn {
  // State
  timeRange: AnalyticsTimeRange;
  chartData: ReturnType<typeof useAnalyticsStore.getState>['chartData'];
  topDomains: ReturnType<typeof useAnalyticsStore.getState>['topDomains'];
  appBreakdown: ReturnType<typeof useAnalyticsStore.getState>['appBreakdown'];
  threatStats: ReturnType<typeof useAnalyticsStore.getState>['threatStats'];
  bandwidthSaved: number;
  totalBlocked: number;
  totalAllowed: number;
  isLoading: boolean;
  error: string | null;
  lastRefreshed: number | null;

  // Actions
  setTimeRange: (range: AnalyticsTimeRange) => void;
  refreshData: () => void;
  clearError: () => void;

  // Computed
  blockingRate: number;
  averageBlockedPerDay: number;
  formattedBandwidthSaved: string;
}

function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  const value = bytes / Math.pow(1024, i);
  return `${value.toFixed(i === 0 ? 0 : 1)} ${units[i]}`;
}

export function useAnalytics(): UseAnalyticsReturn {
  const store = useAnalyticsStore();

  // Fetch analytics on mount
  useEffect(() => {
    store.fetchAnalytics();
  }, []);

  const refreshData = useCallback(() => {
    store.refreshData();
  }, [store]);

  const blockingRate = store.blockingRate();
  const averageBlockedPerDay = store.averageBlockedPerDay();
  const formattedBandwidthSaved = formatBytes(store.bandwidthSaved);

  return {
    timeRange: store.timeRange,
    chartData: store.chartData,
    topDomains: store.topDomains,
    appBreakdown: store.appBreakdown,
    threatStats: store.threatStats,
    bandwidthSaved: store.bandwidthSaved,
    totalBlocked: store.totalBlocked,
    totalAllowed: store.totalAllowed,
    isLoading: store.isLoading,
    error: store.error,
    lastRefreshed: store.lastRefreshed,

    setTimeRange: store.setTimeRange,
    refreshData,
    clearError: store.clearError,

    blockingRate,
    averageBlockedPerDay,
    formattedBandwidthSaved,
  };
}
