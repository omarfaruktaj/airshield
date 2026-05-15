import type { BackupData, BackupMetadata } from '@/domain/repositories';
import type { FilterRuleDto } from './FilterRuleDto';
import type { BlocklistSourceDto } from './BlocklistSourceDto';
import type { ScheduleRuleDto } from './ScheduleRuleDto';
import type { AppProfileDto } from './AppProfileDto';

/**
 * Schema for backup export/import JSON format.
 */
export interface BackupDto {
  version: number;
  createdAt: string;
  appVersion: string;
  filterRules: FilterRuleDto[];
  blocklistSources: BlocklistSourceDto[];
  scheduleRules: ScheduleRuleDto[];
  appProfiles: AppProfileDto[];
  vpnConfig: {
    dnsServers: string[];
    enableDoh: boolean;
    isAutoStart: boolean;
  };
  themeConfig: {
    themeName: string;
    isOled: boolean;
  };
}

export const BACKUP_VERSION = 1;
export const APP_VERSION = '1.0.0';

import { FilterRuleType, BlocklistFormat, BlocklistCategory, DayOfWeek, ScheduleAction, FilterProfile } from '@/domain/types/enums';

/**
 * Convert a FilterRule from BackupData shape to FilterRuleDto shape.
 */
function filterRuleToDto(rule: BackupData['filterRules'][number]): FilterRuleDto {
  return {
    id: rule.domain, // Use domain as ID fallback for backup entries without ID
    domain: rule.domain,
    type: rule.type as FilterRuleType,
    source: rule.source,
    createdAt: Date.now(), // Backup entries don't have createdAt; use current time
    isActive: rule.isActive,
  };
}

/**
 * Convert a BlocklistSource from BackupData shape to BlocklistSourceDto shape.
 */
function blocklistSourceToDto(source: BackupData['blocklistSources'][number]): BlocklistSourceDto {
  return {
    id: source.url, // Use URL as ID fallback
    name: source.name,
    url: source.url,
    format: source.format as BlocklistFormat,
    lastUpdated: null,
    entryCount: 0,
    isEnabled: source.isEnabled,
    category: source.category as BlocklistCategory,
  };
}

/**
 * Convert a ScheduleRule from BackupData shape to ScheduleRuleDto shape.
 */
function scheduleRuleToDto(rule: BackupData['scheduleRules'][number]): ScheduleRuleDto {
  return {
    id: `sr_backup_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    name: rule.name,
    startTime: rule.startTime,
    endTime: rule.endTime,
    daysOfWeek: rule.daysOfWeek as DayOfWeek[],
    isEnabled: rule.isEnabled,
    action: rule.action as ScheduleAction,
  };
}

/**
 * Convert an AppProfile from BackupData shape to AppProfileDto shape.
 */
function appProfileToDto(profile: BackupData['appProfiles'][number]): AppProfileDto {
  return {
    bundleId: profile.bundleId,
    appName: profile.appName,
    icon: '',
    isWhitelisted: profile.isWhitelisted,
    filterProfile: profile.filterProfile as FilterProfile,
  };
}

export function toBackupDto(data: BackupData): BackupDto {
  return {
    version: data.version,
    createdAt: data.createdAt,
    appVersion: data.appVersion,
    filterRules: data.filterRules.map(filterRuleToDto),
    blocklistSources: data.blocklistSources.map(blocklistSourceToDto),
    scheduleRules: data.scheduleRules.map(scheduleRuleToDto),
    appProfiles: data.appProfiles.map(appProfileToDto),
    vpnConfig: data.vpnConfig,
    themeConfig: data.themeConfig,
  };
}

export function validateBackupDto(raw: unknown): { valid: boolean; error?: string } {
  if (!raw || typeof raw !== 'object') {
    return { valid: false, error: 'Invalid backup data: expected an object' };
  }
  const obj = raw as Record<string, unknown>;

  if (typeof obj.version !== 'number') {
    return { valid: false, error: 'Missing or invalid version' };
  }
  if (obj.version !== BACKUP_VERSION) {
    return {
      valid: false,
      error: `Unsupported backup version: ${obj.version}. Expected: ${BACKUP_VERSION}`,
    };
  }
  if (typeof obj.createdAt !== 'string') {
    return { valid: false, error: 'Missing or invalid createdAt' };
  }
  if (!Array.isArray(obj.filterRules)) {
    return { valid: false, error: 'Missing or invalid filterRules' };
  }
  if (!Array.isArray(obj.blocklistSources)) {
    return { valid: false, error: 'Missing or invalid blocklistSources' };
  }
  if (!Array.isArray(obj.appProfiles)) {
    return { valid: false, error: 'Missing or invalid appProfiles' };
  }
  if (!Array.isArray(obj.scheduleRules)) {
    return { valid: false, error: 'Missing or invalid scheduleRules' };
  }

  return { valid: true };
}

export function extractBackupMetadata(raw: unknown): BackupMetadata | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;

  const filterRules = Array.isArray(obj.filterRules) ? obj.filterRules : [];
  const blocklistSources = Array.isArray(obj.blocklistSources) ? obj.blocklistSources : [];
  const scheduleRules = Array.isArray(obj.scheduleRules) ? obj.scheduleRules : [];
  const appProfiles = Array.isArray(obj.appProfiles) ? obj.appProfiles : [];

  return {
    version: typeof obj.version === 'number' ? obj.version : 0,
    createdAt: typeof obj.createdAt === 'string' ? obj.createdAt : '',
    appVersion: typeof obj.appVersion === 'string' ? obj.appVersion : 'unknown',
    ruleCount: filterRules.length,
    sourceCount: blocklistSources.length,
    scheduleCount: scheduleRules.length,
    hasAppProfiles: appProfiles.length > 0,
    hasVpnConfig: !!obj.vpnConfig,
    hasThemeConfig: !!obj.themeConfig,
  };
}
