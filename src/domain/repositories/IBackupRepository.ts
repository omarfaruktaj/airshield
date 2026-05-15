import { Result } from '@/domain/types/Result';

/**
 * Metadata about a backup file.
 */
export interface BackupMetadata {
  version: number;
  createdAt: string;
  appVersion: string;
  ruleCount: number;
  sourceCount: number;
  scheduleCount: number;
  hasAppProfiles: boolean;
  hasVpnConfig: boolean;
  hasThemeConfig: boolean;
}

/**
 * Complete backup data structure.
 */
export interface BackupData {
  version: number;
  createdAt: string;
  appVersion: string;
  filterRules: Array<{
    domain: string;
    type: string;
    source: string;
    isActive: boolean;
  }>;
  blocklistSources: Array<{
    name: string;
    url: string;
    format: string;
    isEnabled: boolean;
    category: string;
  }>;
  appProfiles: Array<{
    bundleId: string;
    appName: string;
    isWhitelisted: boolean;
    filterProfile: string;
  }>;
  scheduleRules: Array<{
    name: string;
    startTime: string;
    endTime: string;
    daysOfWeek: number[];
    isEnabled: boolean;
    action: string;
  }>;
  vpnConfig: {
    dnsServers: string[];
    enableDoh: boolean;
    isAutoStart: boolean;
  };
  themeConfig: {
    themeName: string;
    isOled: boolean;
  };
  rawSettings?: any; // Stores the full actual settings state for exact restoration
}

/**
 * Repository interface for backup and restore operations.
 */
export interface IBackupRepository {
  /**
   * Export all app configuration as a backup JSON string.
   */
  exportBackup(): Promise<Result<string>>;

  /**
   * Import and restore configuration from a backup JSON string.
   * Validates the backup before applying.
   */
  importBackup(json: string): Promise<Result<BackupData>>;

  /**
   * Get metadata about a backup without importing it.
   */
  getBackupMetadata(json: string): Promise<Result<BackupMetadata>>;

  /**
   * Validate a backup JSON string.
   * Checks version compatibility and structure.
   */
  validateBackup(json: string): Promise<Result<boolean>>;
}
