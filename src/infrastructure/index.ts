/**
 * Infrastructure module barrel exports.
 */

// DI
export {
  ServiceContainer,
  getServiceContainer,
  resetServiceContainer,
} from './di/ServiceContainer';
export { ServiceProvider, useServiceContainer, ServiceContext } from './di/ServiceContext';

// Re-export domain repository interfaces for convenience
export type {
  IVpnRepository,
  VpnStateListener,
  VpnStatsListener,
} from '@/domain/repositories/IVpnRepository';
export type {
  IFilterRuleRepository,
  AddFilterRuleData,
  ExportedRules,
} from '@/domain/repositories/IFilterRuleRepository';
export type { IBlocklistRepository } from '@/domain/repositories/IBlocklistRepository';
export type { IStatsRepository } from '@/domain/repositories/IStatsRepository';
export type { IAppProfileRepository } from '@/domain/repositories/IAppProfileRepository';
export type {
  IScheduleRepository,
  AddScheduleRuleData,
  UpdateScheduleRuleData,
} from '@/domain/repositories/IScheduleRepository';
export type {
  IBackupRepository,
  BackupMetadata,
  BackupData,
} from '@/domain/repositories/IBackupRepository';

// Analytics
export {
  AnalyticsService,
  getAnalyticsService,
  resetAnalyticsService,
} from './analytics/AnalyticsService';
export type {
  AnalyticsEvent,
  AnalyticsEventCategory,
  AnalyticsSummary,
  PerformanceMetric,
} from './analytics/AnalyticsService';

// Monitoring
export {
  initSentry,
  isSentryInitialized,
  addSentryBreadcrumb,
  addVpnBreadcrumb,
  SentryErrorBoundary,
} from './monitoring/SentryService';
export type { BreadcrumbCategory } from './monitoring/SentryService';

export {
  reportError,
  reportWarning,
  addBreadcrumb,
  setUser,
  clearUser,
  setTag,
  setExtra,
} from './monitoring/CrashReporter';
export type { CrashReportContext } from './monitoring/CrashReporter';

// i18n
export { default as i18n, SUPPORTED_LANGUAGES } from './i18n/i18n';
export type { TranslationKey, SupportedLanguageCode } from './i18n/i18n';
export { useTranslation } from './i18n/useTranslation';
export type { UseTranslationReturn } from './i18n/useTranslation';

// Navigation
export {
  setRouter,
  navigate,
  navigateToTab,
  navigateToShield,
  navigateToStats,
  navigateToSettings,
  navigateToSettingsDetail,
  navigateToBlocklistDetail,
  navigateToFilterRuleEdit,
  navigateToScheduleEditor,
  navigateToImportExport,
  navigateToOnboarding,
  goBack,
  reset,
  resetToHome,
  handleDeepLink,
} from './navigation/NavigationService';

// Query Client
export {
  QueryClientProvider,
  PersistedQueryClientProvider,
  useQueryClient,
} from './QueryClientProvider';

// VPN Context
export { VpnProvider, useVpn, VpnContext } from './VpnProvider';
export type { VpnContextValue } from './VpnProvider';
