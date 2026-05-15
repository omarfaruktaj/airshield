import { BackupRepository } from '@/data/repositories/BackupRepository';
import { FilterRuleStorage } from '@/data/local/FilterRuleStorage';
import { ScheduleStorage } from '@/data/local/ScheduleStorage';
import { AppProfileStorage } from '@/data/local/AppProfileStorage';
import { ScheduleRule } from '@/domain/entities/ScheduleRule';
import { AppProfile } from '@/domain/entities/AppProfile';
import { FilterRuleType, ScheduleAction, FilterProfile } from '@/domain/types/enums';
import { BACKUP_VERSION } from '@/data/dto/BackupDto';

/**
 * Integration test for backup export → import round-trip.
 * Verifies that all settings survive serialization and deserialization.
 */
describe('Backup & Restore Integration', () => {
  let backupRepo: BackupRepository;
  let filterStorage: FilterRuleStorage;
  let scheduleStorage: ScheduleStorage;
  let appProfileStorage: AppProfileStorage;

  beforeEach(() => {
    filterStorage = new FilterRuleStorage();
    scheduleStorage = new ScheduleStorage();
    appProfileStorage = new AppProfileStorage();
    backupRepo = new BackupRepository(filterStorage, scheduleStorage, appProfileStorage);

    // Clear all storage
    filterStorage.clearAll();
    scheduleStorage.clearAll();
    appProfileStorage.clearAll();
  });

  // ── Export ───────────────────────────────────────────────────────────

  describe('export', () => {
    it('should export an empty backup with valid structure', async () => {
      const result = await backupRepo.exportBackup();

      expect(result.ok).toBe(true);
      if (result.ok) {
        const parsed = JSON.parse(result.value);
        expect(parsed.version).toBe(BACKUP_VERSION);
        expect(parsed.appVersion).toBe('1.0.0');
        expect(parsed.filterRules).toEqual([]);
        expect(parsed.scheduleRules).toEqual([]);
        expect(parsed.appProfiles).toEqual([]);
        expect(parsed.blocklistSources).toEqual([]);
        expect(parsed.vpnConfig).toBeDefined();
        expect(parsed.themeConfig).toBeDefined();
      }
    });

    it('should export filter rules', async () => {
      filterStorage.importRules(
        'custom',
        ['ads.example.com', 'tracker.example.com'],
        FilterRuleType.Block,
      );

      const result = await backupRepo.exportBackup();

      expect(result.ok).toBe(true);
      if (result.ok) {
        const parsed = JSON.parse(result.value);
        expect(parsed.filterRules.length).toBe(2);
        expect(parsed.filterRules[0].domain).toBe('ads.example.com');
      }
    });

    it('should export with correct schema version', async () => {
      const result = await backupRepo.exportBackup();

      expect(result.ok).toBe(true);
      if (result.ok) {
        const parsed = JSON.parse(result.value);
        expect(parsed.version).toBe(BACKUP_VERSION);
        expect(parsed.createdAt).toBeDefined();
      }
    });
  });

  // ── Import ───────────────────────────────────────────────────────────

  describe('import', () => {
    it('should import a valid backup', async () => {
      const backupJson = JSON.stringify({
        version: BACKUP_VERSION,
        createdAt: new Date().toISOString(),
        appVersion: '1.0.0',
        filterRules: [
          { domain: 'ads.example.com', type: 'block', source: 'custom', isActive: true },
          { domain: 'safe.example.com', type: 'allow', source: 'custom', isActive: true },
        ],
        blocklistSources: [
          {
            name: 'EasyList',
            url: 'https://easylist.to/easylist/easylist.txt',
            format: 'adguard',
            isEnabled: true,
            category: 'advertising',
          },
        ],
        appProfiles: [
          {
            bundleId: 'com.example.app',
            appName: 'Example',
            isWhitelisted: false,
            filterProfile: 'default',
          },
        ],
        scheduleRules: [
          {
            name: 'Night Mode',
            startTime: '22:00',
            endTime: '07:00',
            daysOfWeek: [1, 2, 3, 4, 5],
            isEnabled: true,
            action: 'start',
          },
        ],
        vpnConfig: {
          dnsServers: ['1.1.1.1', '1.0.0.1'],
          enableDoh: true,
          isAutoStart: false,
        },
        themeConfig: {
          themeName: 'dark',
          isOled: false,
        },
      });

      const result = await backupRepo.importBackup(backupJson);

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value.filterRules.length).toBe(2);
        expect(result.value.scheduleRules.length).toBe(1);
        expect(result.value.appProfiles.length).toBe(1);
        expect(result.value.vpnConfig.enableDoh).toBe(true);
      }
    });

    it('should reject invalid JSON', async () => {
      const result = await backupRepo.importBackup('not valid json');

      expect(result.ok).toBe(false);
    });

    it('should reject backup with wrong version', async () => {
      const backupJson = JSON.stringify({
        version: 999,
        createdAt: new Date().toISOString(),
        appVersion: '1.0.0',
        filterRules: [],
        blocklistSources: [],
        appProfiles: [],
        scheduleRules: [],
        vpnConfig: { dnsServers: [], enableDoh: false, isAutoStart: false },
        themeConfig: { themeName: 'dark', isOled: false },
      });

      const result = await backupRepo.importBackup(backupJson);

      expect(result.ok).toBe(false);
    });

    it('should reject backup missing required fields', async () => {
      const backupJson = JSON.stringify({
        version: BACKUP_VERSION,
        // Missing createdAt, filterRules, etc.
      });

      const result = await backupRepo.importBackup(backupJson);

      expect(result.ok).toBe(false);
    });
  });

  // ── Export → Import Round-Trip ───────────────────────────────────────

  describe('round-trip', () => {
    it('should preserve filter rules through export and import', async () => {
      // Setup: add filter rules
      filterStorage.importRules(
        'custom',
        ['ads.example.com', 'tracker.example.com'],
        FilterRuleType.Block,
      );

      // Export
      const exportResult = await backupRepo.exportBackup();
      expect(exportResult.ok).toBe(true);
      
      if (exportResult.ok) {
        // Clear storage
        filterStorage.clearAll();
        expect(filterStorage.getRules()).toHaveLength(0);

        // Import
        const importResult = await backupRepo.importBackup(exportResult.value);
        expect(importResult.ok).toBe(true);

        // Verify rules are restored
        const rules = filterStorage.getRules();
        expect(rules.length).toBe(2);
      }
    });

    it('should preserve schedule rules through export and import', async () => {
      // Setup: add a schedule
      const schedule = ScheduleRule.reconstitute({
        id: 'schedule-1',
        name: 'Night Mode',
        startTime: '22:00',
        endTime: '07:00',
        daysOfWeek: [1, 2, 3, 4, 5],
        isEnabled: true,
        action: ScheduleAction.Start,
      });
      scheduleStorage.saveSchedule(schedule);

      // Export
      const exportResult = await backupRepo.exportBackup();
      expect(exportResult.ok).toBe(true);
      
      if (exportResult.ok) {
        // Clear
        scheduleStorage.clearAll();

        // Import
        const importResult = await backupRepo.importBackup(exportResult.value);
        expect(importResult.ok).toBe(true);

        // Verify
        const schedules = scheduleStorage.getSchedules();
        expect(schedules.length).toBe(1);
        expect(schedules[0]!.name).toBe('Night Mode');
      }
    });

    it('should preserve app profiles through export and import', async () => {
      // Setup: add an app profile
      const profile = AppProfile.reconstitute({
        bundleId: 'com.example.app',
        appName: 'Example App',
        icon: '📱',
        isWhitelisted: false,
        filterProfile: FilterProfile.Default,
      });
      appProfileStorage.saveProfile(profile);

      // Export
      const exportResult = await backupRepo.exportBackup();
      expect(exportResult.ok).toBe(true);
      
      if (exportResult.ok) {
        // Clear
        appProfileStorage.clearAll();

        // Import
        const importResult = await backupRepo.importBackup(exportResult.value);
        expect(importResult.ok).toBe(true);

        // Verify
        const profiles = appProfileStorage.getAllProfiles();
        expect(profiles.length).toBe(1);
        expect(profiles[0]!.bundleId).toBe('com.example.app');
      }
    });
  });

  // ── Validation ───────────────────────────────────────────────────────

  describe('validation', () => {
    it('should validate a correct backup', async () => {
      const backupJson = JSON.stringify({
        version: BACKUP_VERSION,
        createdAt: new Date().toISOString(),
        appVersion: '1.0.0',
        filterRules: [],
        blocklistSources: [],
        appProfiles: [],
        scheduleRules: [],
        vpnConfig: { dnsServers: [], enableDoh: false, isAutoStart: false },
        themeConfig: { themeName: 'dark', isOled: false },
      });

      const result = await backupRepo.validateBackup(backupJson);

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value).toBe(true);
      }
    });

    it('should reject invalid backup', async () => {
      const result = await backupRepo.validateBackup('not json');

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value).toBe(false);
      }
    });
  });

  // ── Metadata ─────────────────────────────────────────────────────────

  describe('metadata', () => {
    it('should extract backup metadata', async () => {
      const backupJson = JSON.stringify({
        version: BACKUP_VERSION,
        createdAt: '2024-06-15T10:00:00Z',
        appVersion: '1.0.0',
        filterRules: [
          { domain: 'ads.example.com', type: 'block', source: 'custom', isActive: true },
        ],
        blocklistSources: [
          {
            name: 'EasyList',
            url: 'https://example.com',
            format: 'adguard',
            isEnabled: true,
            category: 'advertising',
          },
        ],
        appProfiles: [],
        scheduleRules: [
          {
            name: 'Test',
            startTime: '22:00',
            endTime: '07:00',
            daysOfWeek: [1],
            isEnabled: true,
            action: 'start',
          },
        ],
        vpnConfig: { dnsServers: [], enableDoh: false, isAutoStart: false },
        themeConfig: { themeName: 'dark', isOled: false },
      });

      const result = await backupRepo.getBackupMetadata(backupJson);

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value.version).toBe(BACKUP_VERSION);
        expect(result.value.ruleCount).toBe(1);
        expect(result.value.sourceCount).toBe(1);
        expect(result.value.scheduleCount).toBe(1);
        expect(result.value.hasAppProfiles).toBe(false);
        expect(result.value.hasVpnConfig).toBe(true);
        expect(result.value.hasThemeConfig).toBe(true);
      }
    });

    it('should return error for invalid JSON metadata', async () => {
      const result = await backupRepo.getBackupMetadata('not json');

      expect(result.ok).toBe(false);
    });
  });
});
