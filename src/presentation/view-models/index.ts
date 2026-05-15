/**
 * View Models - Barrel Export
 *
 * Re-exports all Zustand view model stores for convenient access.
 */

export { useBlocklistStore } from './useBlocklistStore';
export type { BlocklistSourceItem } from './useBlocklistStore';

export { useFilterRuleStore } from './useFilterRuleStore';
export type { FilterRuleItem } from './useFilterRuleStore';

export { useAppProfileStore } from './useAppProfileStore';
export type { AppInfo } from './useAppProfileStore';

export { useStatsStore } from './useStatsStore';
export type { StatsStore, StatsTimeRange, HourlyStats, DailyStats } from './useStatsStore';
export { selectBlockedToday, selectSavedData, selectBlockingRate } from './useStatsStore';

export { useDashboardStore } from './useDashboardStore';
export type { DashboardStore, DashboardMetric } from './useDashboardStore';

export { useVpnStore } from './useVpnStore';
export type { VpnStore } from './useVpnStore';

export { useAnalyticsStore } from './useAnalyticsStore';
export type { AnalyticsTimeRange, TrafficDataPoint, DomainStat as AnalyticsDomainStat, AppBreakdown, ThreatCategoryStat } from './useAnalyticsStore';

export { useScheduleStore } from './useScheduleStore';
export type { ScheduleFormData } from './useScheduleStore';

export { useSettingsStore } from './useSettingsStore';
