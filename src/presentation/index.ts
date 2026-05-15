/**
 * Presentation module barrel exports.
 */

// Theme
export { ThemeProvider, useTheme, ThemeContext } from './theme/ThemeProvider';
export type { ThemeContextValue } from './theme/ThemeProvider';
export { themes, LightTheme, DarkTheme, OledTheme, getTheme } from './theme/themes';
export type { ThemeMode, ThemeTokens, ColorTokens, SpacingTokens, TypographyTokens, BorderRadiusTokens, ShadowTokens } from './theme/themes';

// View Models (Zustand Stores)
export { useVpnStore } from './view-models/useVpnStore';
export type { VpnStore } from './view-models/useVpnStore';
export { useStatsStore, selectBlockedToday, selectSavedData, selectBlockingRate } from './view-models/useStatsStore';
export type { StatsStore, StatsTimeRange, HourlyStats, DailyStats } from './view-models/useStatsStore';
export { useDashboardStore } from './view-models/useDashboardStore';
export type { DashboardStore, DashboardMetric } from './view-models/useDashboardStore';
export { useBlocklistStore } from './view-models/useBlocklistStore';
export type { BlocklistSourceItem } from './view-models/useBlocklistStore';
export { useFilterRuleStore } from './view-models/useFilterRuleStore';
export type { FilterRuleItem } from './view-models/useFilterRuleStore';
export { useAppProfileStore } from './view-models/useAppProfileStore';
export type { AppInfo } from './view-models/useAppProfileStore';
export { useSettingsStore } from './view-models/useSettingsStore';
export type { ThemeMode as SettingsThemeMode, DnsEncryptionMode, BlocklistUpdateFrequency, AccentColor, SettingsState, SettingsActions } from './view-models/useSettingsStore';
export { useScheduleStore } from './view-models/useScheduleStore';
export type { ScheduleFormData, ScheduleState, ScheduleActions } from './view-models/useScheduleStore';
export { useAnalyticsStore } from './view-models/useAnalyticsStore';
export type { AnalyticsTimeRange, TrafficDataPoint, DomainStat as AnalyticsDomainStat, AppBreakdown, ThreatCategoryStat, AnalyticsState, AnalyticsActions } from './view-models/useAnalyticsStore';

// Hooks
export { useVpnControl } from './hooks/useVpnControl';
export type { UseVpnControlReturn } from './hooks/useVpnControl';
export { useLiveStats } from './hooks/useLiveStats';
export type { UseLiveStatsOptions, UseLiveStatsReturn } from './hooks/useLiveStats';
export { useOnboarding, ONBOARDING_STEPS } from './hooks/useOnboarding';
export type { OnboardingStep, OnboardingStepIndex } from './hooks/useOnboarding';
export { useBlocklists } from './hooks/useBlocklists';
export type { BlocklistTab } from './hooks/useBlocklists';
export { useAppProfiles } from './hooks/useAppProfiles';
export { useSettings } from './hooks/useSettings';
export type { UseSettingsReturn } from './hooks/useSettings';
export { useSchedules } from './hooks/useSchedules';
export type { UseSchedulesReturn } from './hooks/useSchedules';
export { useAnalytics } from './hooks/useAnalytics';
export type { UseAnalyticsReturn } from './hooks/useAnalytics';

// UI Components
export { Button } from './components/ui/Button';
export { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from './components/ui/Card';
export { Switch } from './components/ui/Switch';
export { Badge } from './components/ui/Badge';
export { ShieldIcon } from './components/ui/ShieldIcon';
export { StatsCounter } from './components/ui/StatsCounter';
export { ProgressBar } from './components/ui/ProgressBar';
export { MiniChart } from './components/ui/MiniChart';
export { ListItem } from './components/ui/ListItem';
export { SectionHeader } from './components/ui/SectionHeader';
export { EmptyState } from './components/ui/EmptyState';
export { LoadingSkeleton, SkeletonGroup } from './components/ui/LoadingSkeleton';
export { Modal } from './components/ui/Modal';
export { SearchBar } from './components/ui/SearchBar';
export { ToggleChip } from './components/ui/ToggleChip';
export { VpnToggle } from './components/ui/VpnToggle';
export { TrafficGraph } from './components/ui/TrafficGraph';
export { DomainListEditor } from './components/ui/DomainListEditor';
