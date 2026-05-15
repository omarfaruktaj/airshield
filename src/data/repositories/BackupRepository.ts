import { stringifyError } from '@/shared/helpers/ErrorUtils';
import { ok, err, Result, StorageError, ValidationError } from '@/domain/types/Result';
import type { IBackupRepository, BackupData, BackupMetadata } from '@/domain/repositories';
import { FilterRuleStorage } from '@/data/local/FilterRuleStorage';
import { ScheduleStorage } from '@/data/local/ScheduleStorage';
import { AppProfileStorage } from '@/data/local/AppProfileStorage';
import { MmkvStorage } from '@/data/local/MmkvStorage';
import { BlocklistCache } from '@/data/local/BlocklistCache';
import { validateBackupDto, extractBackupMetadata, BACKUP_VERSION, APP_VERSION } from '@/data/dto';
import { FilterRuleType } from '@/domain/types/enums';
import { FilterProfile } from '@/domain/types/enums';
import { BlocklistFormat, BlocklistCategory } from '@/domain/types/enums';
import { DayOfWeek, ScheduleAction } from '@/domain/types/enums';
import { ScheduleRule } from '@/domain/entities/ScheduleRule';
import { AppProfile } from '@/domain/entities/AppProfile';
import { StorageIds } from '@/shared/constants/AppConstants';

const SOURCES_KEY = 'blocklist_sources';
const SETTINGS_KEY = 'settings_state';

/**
 * BackupRepository implementation.
 * Collects all data from other storage modules, serializes to JSON,
 * and can restore from a JSON backup.
 */
export class BackupRepository implements IBackupRepository {
  private filterRuleStorage: FilterRuleStorage;
  private scheduleStorage: ScheduleStorage;
  private appProfileStorage: AppProfileStorage;
  private blocklistMetaStorage: MmkvStorage;
  private defaultStorage: MmkvStorage;
  private blocklistCache: BlocklistCache;

  constructor(
    filterRuleStorage?: FilterRuleStorage,
    scheduleStorage?: ScheduleStorage,
    appProfileStorage?: AppProfileStorage,
  ) {
    this.filterRuleStorage = filterRuleStorage ?? new FilterRuleStorage();
    this.scheduleStorage = scheduleStorage ?? new ScheduleStorage();
    this.appProfileStorage = appProfileStorage ?? new AppProfileStorage();
    this.blocklistMetaStorage = new MmkvStorage(StorageIds.BLOCKLISTS);
    this.defaultStorage = new MmkvStorage(StorageIds.DEFAULT);
    this.blocklistCache = new BlocklistCache();
  }

  async exportBackup(): Promise<Result<string>> {
    try {
      const rules = this.filterRuleStorage.exportRules();
      const schedules = this.scheduleStorage.getSchedules();
      const profiles = this.appProfileStorage.getAllProfiles();
      
      const settingsRaw = this.defaultStorage.getString(SETTINGS_KEY);
      const settingsState = settingsRaw ? JSON.parse(settingsRaw) : {};
      
      const blocklistSources =
        this.blocklistMetaStorage.getObject<unknown[]>(SOURCES_KEY) ?? [];

      const backup: BackupData = {
        version: BACKUP_VERSION,
        createdAt: new Date().toISOString(),
        appVersion: APP_VERSION,
        filterRules: rules.map((r) => ({
          domain: r.domain,
          type: r.type,
          source: r.source,
          isActive: r.isActive,
        })),
        blocklistSources: (
          blocklistSources as Array<{
            name: string;
            url: string;
            format: string;
            isEnabled: boolean;
            category: string;
          }>
        ).map((s) => ({
          name: s.name,
          url: s.url,
          format: s.format,
          isEnabled: s.isEnabled,
          category: s.category,
        })),
        appProfiles: profiles.map((p) => ({
          bundleId: p.bundleId,
          appName: p.appName,
          isWhitelisted: p.isWhitelisted,
          filterProfile: p.filterProfile,
        })),
        scheduleRules: schedules.map((s) => ({
          name: s.name,
          startTime: s.startTime,
          endTime: s.endTime,
          daysOfWeek: [...s.daysOfWeek],
          isEnabled: s.isEnabled,
          action: s.action,
        })),
        vpnConfig: {
          dnsServers: settingsState.dnsServers ?? ['94.140.14.14', '94.140.15.15'],
          enableDoh: settingsState.dnsEncryption === 'doh',
          isAutoStart: settingsState.autoStart ?? false,
        },
        themeConfig: {
          themeName: settingsState.theme ?? 'system',
          isOled: settingsState.theme === 'oled',
        },
        // Store the full raw settings state for complete restore
        rawSettings: settingsState,
      };

      return ok(JSON.stringify(backup, null, 2));
    } catch (error) {
      return err(new StorageError(`Failed to export backup: ${stringifyError(error)}`));
    }
  }

  async importBackup(json: string): Promise<Result<BackupData>> {
    try {
      let parsed: unknown;
      try {
        parsed = JSON.parse(json);
      } catch {
        return err(new ValidationError('Invalid JSON format'));
      }

      const validation = validateBackupDto(parsed);
      if (!validation.valid) {
        return err(new ValidationError(validation.error ?? 'Invalid backup data'));
      }

      const data = parsed as BackupData;
      const errors: string[] = [];

      // Restore filter rules
      this.filterRuleStorage.clearAll();
      const sourceGroups = new Map<string, { domains: string[]; type: FilterRuleType }>();
      for (const rule of data.filterRules) {
        const source = rule.source ?? 'custom';
        if (!sourceGroups.has(source)) {
          sourceGroups.set(source, {
            domains: [],
            type: (rule.type as FilterRuleType) ?? FilterRuleType.Block,
          });
        }
        sourceGroups.get(source)!.domains.push(rule.domain);
      }
      for (const [source, group] of sourceGroups) {
        this.filterRuleStorage.importRules(source, group.domains, group.type);
      }

      // Restore schedule rules with error tracking
      this.scheduleStorage.clearAll();
      for (const rule of data.scheduleRules) {
        try {
          const scheduleRule = {
            id: `sr_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
            name: rule.name,
            startTime: rule.startTime,
            endTime: rule.endTime,
            daysOfWeek: rule.daysOfWeek,
            isEnabled: rule.isEnabled,
            action: rule.action,
          };
          this.scheduleStorage.saveSchedule(
            ScheduleRule.reconstitute({
              id: scheduleRule.id,
              name: scheduleRule.name,
              startTime: scheduleRule.startTime,
              endTime: scheduleRule.endTime,
              daysOfWeek: scheduleRule.daysOfWeek as DayOfWeek[],
              isEnabled: scheduleRule.isEnabled,
              action: scheduleRule.action as ScheduleAction,
            }),
          );
        } catch (error) {
          const errorMsg = error instanceof Error ? error.message : 'Unknown error';
          errors.push(`Schedule rule "${rule.name}" skipped: ${errorMsg}`);
        }
      }

      // Restore app profiles with error tracking
      this.appProfileStorage.clearAll();
      for (const profile of data.appProfiles) {
        try {
          const appProfile = {
            bundleId: profile.bundleId,
            appName: profile.appName,
            icon: '',
            isWhitelisted: profile.isWhitelisted,
            filterProfile: profile.filterProfile,
          };
          this.appProfileStorage.saveProfile(
            AppProfile.reconstitute({
              bundleId: appProfile.bundleId,
              appName: appProfile.appName,
              icon: appProfile.icon ?? '',
              isWhitelisted: appProfile.isWhitelisted,
              filterProfile: appProfile.filterProfile as FilterProfile,
            }),
          );
        } catch (error) {
          const errorMsg = error instanceof Error ? error.message : 'Unknown error';
          errors.push(`App profile "${profile.appName}" skipped: ${errorMsg}`);
        }
      }

      // Restore full settings state if available, otherwise reconstruct from individual fields
      if (data.rawSettings) {
        this.defaultStorage.setObject(SETTINGS_KEY, data.rawSettings);
      } else {
        // Fallback for older backups
        const currentSettingsRaw = this.defaultStorage.getString(SETTINGS_KEY);
        const currentSettings = currentSettingsRaw ? JSON.parse(currentSettingsRaw) : {};
        
        if (data.vpnConfig) {
          currentSettings.dnsServers = data.vpnConfig.dnsServers;
          currentSettings.dnsEncryption = data.vpnConfig.enableDoh ? 'doh' : 'none';
          currentSettings.autoStart = data.vpnConfig.isAutoStart;
        }
        
        if (data.themeConfig) {
          currentSettings.theme = data.themeConfig.isOled ? 'oled' : data.themeConfig.themeName;
        }
        
        this.defaultStorage.setObject(SETTINGS_KEY, currentSettings);
      }

      // Restore blocklist sources
      if (data.blocklistSources) {
        this.blocklistMetaStorage.setObject(SOURCES_KEY, data.blocklistSources);
      }

      // Clear blocklist cache to force re-fetch
      this.blocklistCache.clearCache();

      // If there were errors during restore, return warning
      if (errors.length > 0) {
        const warningMessage = `Backup imported with ${errors.length} errors: ${errors.join('; ')}`;
        return err(new ValidationError(warningMessage));
      }

      return ok(data);
    } catch (error) {
      return err(new StorageError(`Failed to import backup: ${stringifyError(error)}`));
    }
  }

  async getBackupMetadata(json: string): Promise<Result<BackupMetadata>> {
    try {
      let parsed: unknown;
      try {
        parsed = JSON.parse(json);
      } catch {
        return err(new ValidationError('Invalid JSON format'));
      }

      const metadata = extractBackupMetadata(parsed);
      if (!metadata) {
        return err(new ValidationError('Could not extract backup metadata'));
      }

      return ok(metadata);
    } catch (error) {
      return err(new StorageError(`Failed to get backup metadata: ${stringifyError(error)}`));
    }
  }

  async validateBackup(json: string): Promise<Result<boolean>> {
    try {
      let parsed: unknown;
      try {
        parsed = JSON.parse(json);
      } catch {
        return ok(false);
      }

      const validation = validateBackupDto(parsed);
      return ok(validation.valid);
    } catch (error) {
      return ok(false);
    }
  }

}
