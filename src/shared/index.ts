/**
 * Shared module barrel exports.
 */

// Types
export type { Result } from '@/domain/types/Result';
export { ok, err, mapResult, mapError, unwrap, unwrapOr, tryCatch, tryCatchAsync } from '@/domain/types/Result';
export type { RootRouteParams, TabScreen, SettingsSection, DeepLinkParams, NavigationState } from './types/Navigation';
export { RouteNames } from './types/Navigation';

// Constants
export {
  APP_NAME,
  APP_VERSION,
  APP_BUILD_NUMBER,
  VPN_NOTIFICATION_CHANNEL,
  VPN_NOTIFICATION_ID,
  VPN_NOTIFICATION_TITLE,
  VPN_NOTIFICATION_BODY,
  VPN_MAX_CONNECTIONS,
  DEFAULT_DNS_SERVERS,
  PREDEFINED_BLOCKLISTS,
  SCHEDULE_DEFAULTS,
  WIDGET_UPDATE_INTERVAL,
  FILTER_RULE_DEFAULTS,
  LOG_RETENTION_DAYS,
  LOG_MAX_ENTRIES,
  BLOCKLIST_FETCH_TIMEOUT,
  BLOCKLIST_UPDATE_INTERVAL,
  ANALYTICS_MAX_EVENTS,
  ANALYTICS_RETENTION_DAYS,
  SENTRY_DSN,
  StorageKeys,
} from './constants/AppConstants';
export type { BlocklistDefinition } from './constants/AppConstants';

// Helpers
export {
  isValidDomain,
  isValidWildcardDomain,
  normalizeDomain,
  extractDomain,
  isSubdomain,
  getRootDomain,
  domainMatchesPattern,
} from './helpers/DomainValidator';

export {
  formatRelativeTime,
  formatDuration,
  formatDurationVerbose,
  formatDurationHHMMSS,
  getDayStart,
  getWeekStart,
  getMonthStart,
  getYearStart,
  isSameDay,
  formatLocalDate,
  formatBytes,
  formatCompactNumber,
} from './helpers/TimeUtils';

export {
  pickFile,
  pickSingleFile,
  readFile,
  readFileAsJson,
  writeFile,
  writeFileAsJson,
  saveFile,
  exportJsonFile,
  fileExists,
  deleteFile,
  getFileSize,
} from './helpers/FileSystem';
export type { PickedFile, SavedFile } from './helpers/FileSystem';
