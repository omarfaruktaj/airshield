import {
  ImportBackupUseCase,
  ImportMode,
} from '@/domain/use-cases/ImportBackupUseCase';
import { FilterRule } from '@/domain/entities/FilterRule';
import { ScheduleRule } from '@/domain/entities/ScheduleRule';
import { AppProfile } from '@/domain/entities/AppProfile';
import {
  FilterRuleType,
  BlocklistFormat,
  BlocklistCategory,
  FilterProfile,
  ScheduleAction,
  DayOfWeek,
} from '@/domain/types/enums';
import { ok, err, ValidationError, StorageError } from '@/domain/types/Result';
import {
  IBackupRepository,
  BackupData,
  BackupMetadata,
} from '@/domain/repositories/IBackupRepository';
import {
  IFilterRuleRepository,
  ExportedRules,
} from '@/domain/repositories/IFilterRuleRepository';
import { IBlocklistRepository } from '@/domain/repositories/IBlocklistRepository';
import { IAppProfileRepository } from '@/domain/repositories/IAppProfileRepository';
import {
  IScheduleRepository,
} from '@/domain/repositories/IScheduleRepository';
import { BlocklistSource } from '@/domain/entities/BlocklistSource';
import { Result } from '@/domain/types/Result';

// ── Mock Repositories ──────────────────────────────────────────────────

class MockBackupRepository implements IBackupRepository {
  private _backupData: BackupData | null = null;
  private _shouldValidateFail = false;
  private _shouldImportFail = false;

  setBackupData(data: BackupData): void {
    this._backupData = data;
  }

  setShouldValidateFail(value: boolean): void {
    this._shouldValidateFail = value;
  }

  setShouldImportFail(value: boolean): void {
    this._shouldImportFail = value;
  }

  async exportBackup(): Promise<Result<string>> {
    return ok('{}');
  }

  async importBackup(json: string): Promise<Result<BackupData>> {
    if (this._shouldImportFail) return err(new StorageError('Import failed'));
    return ok(this._backupData ?? ({} as BackupData));
  }

  async getBackupMetadata(json: string): Promise<Result<BackupMetadata>> {
    return ok({
      version: 1,
      createdAt: '2024-01-01',
      appVersion: '1.0.0',
      ruleCount: 10,
      sourceCount: 2,
      scheduleCount: 1,
      hasAppProfiles: true,
      hasVpnConfig: true,
      hasThemeConfig: true,
    });
  }

  async validateBackup(json: string): Promise<Result<boolean>> {
    if (this._shouldValidateFail) return err(new ValidationError('Invalid backup'));
    return ok(true);
  }
}

class MockFilterRuleRepo implements IFilterRuleRepository {
  private _rules: FilterRule[] = [];
  public importRulesCalls: Array<{
    source: string;
    domains: readonly string[];
    type: FilterRuleType;
  }> = [];

  async addRule(rule: any): Promise<Result<FilterRule>> {
    const newRuleResult = FilterRule.create({
      id: `r_${Date.now()}`,
      domain: rule.domain,
      type: rule.type,
      source: rule.source,
      isActive: rule.isActive,
    });
    if (newRuleResult.ok) {
      this._rules.push(newRuleResult.value);
      return ok(newRuleResult.value);
    }
    return err(newRuleResult.error);
  }

  async removeRule(ruleId: string): Promise<Result<void>> {
    this._rules = this._rules.filter((r) => r.id !== ruleId);
    return ok(undefined);
  }

  async getRules(): Promise<Result<FilterRule[]>> {
    return ok([...this._rules]);
  }

  async getRulesBySource(source: string): Promise<Result<FilterRule[]>> {
    return ok(this._rules.filter((r) => r.source === source));
  }

  async getRulesByType(type: FilterRuleType): Promise<Result<FilterRule[]>> {
    return ok(this._rules.filter((r) => r.type === type));
  }

  async importRules(
    source: string,
    domains: readonly string[],
    type: FilterRuleType,
  ): Promise<Result<number>> {
    this.importRulesCalls.push({ source, domains, type });
    let added = 0;
    for (const domain of domains) {
      const ruleResult = FilterRule.create({
        id: `${source}_${domain}_${Date.now()}`,
        domain,
        type,
        source,
        isActive: true,
      });
      if (ruleResult.ok) {
        this._rules.push(ruleResult.value);
        added++;
      }
    }
    return ok(added);
  }

  async exportRules(): Promise<Result<ExportedRules>> {
    return ok({ version: 1, exportedAt: new Date().toISOString(), rules: [] });
  }

  async toggleRule(ruleId: string): Promise<Result<FilterRule>> {
    return ok({} as FilterRule);
  }

  async removeRulesBySource(source: string): Promise<Result<number>> {
    const count = this._rules.filter((r) => r.source === source).length;
    this._rules = this._rules.filter((r) => r.source !== source);
    return ok(count);
  }

  async getActiveBlockRuleCount(): Promise<number> {
    return this._rules.filter((r) => r.isActive && r.isBlockRule).length;
  }
}

class MockBlocklistRepo implements IBlocklistRepository {
  public addSourceCalls: any[] = [];

  async fetchBlocklist(sourceId: string): Promise<Result<string[]>> {
    return ok([]);
  }
  async updateBlocklist(sourceId: string): Promise<Result<BlocklistSource>> {
    return ok({} as BlocklistSource);
  }
  async getSources(): Promise<Result<BlocklistSource[]>> {
    return ok([]);
  }
  async getEnabledSources(): Promise<Result<BlocklistSource[]>> {
    return ok([]);
  }
  async addSource(props: any): Promise<Result<BlocklistSource>> {
    this.addSourceCalls.push(props);
    const sourceResult = BlocklistSource.create({ id: `bl_${Date.now()}`, name: props.name, url: props.url });
    if (sourceResult.ok) return ok(sourceResult.value);
    return err(sourceResult.error);
  }
  async removeSource(sourceId: string): Promise<Result<void>> {
    return ok(undefined);
  }
  async toggleSource(sourceId: string): Promise<Result<BlocklistSource>> {
    return ok({} as BlocklistSource);
  }
  async updateAllEnabled(): Promise<Result<BlocklistSource[]>> {
    return ok([]);
  }
  async initializeDefaultBlocklists(): Promise<Result<void>> {
    return ok(undefined);
  }
  parseBlocklist(content: string, format: BlocklistFormat): string[] {
    return [];
  }
}

class MockAppProfileRepo implements IAppProfileRepository {
  public updateCalls: any[] = [];

  async getAppProfile(bundleId: string): Promise<Result<AppProfile | null>> {
    return ok(null);
  }
  async getAllProfiles(): Promise<Result<AppProfile[]>> {
    return ok([]);
  }
  async updateAppProfile(
    bundleId: string,
    updates: { isWhitelisted?: boolean; filterProfile?: FilterProfile },
  ): Promise<Result<AppProfile>> {
    this.updateCalls.push({ bundleId, updates });
    return ok(
      AppProfile.reconstitute({
        bundleId,
        appName: 'App',
        icon: '',
        isWhitelisted: updates.isWhitelisted ?? false,
        filterProfile: updates.filterProfile ?? FilterProfile.Default,
      }),
    );
  }
  async removeAppProfile(bundleId: string): Promise<Result<void>> {
    return ok(undefined);
  }
  async getInstalledApps(): Promise<Result<AppProfile[]>> {
    return ok([]);
  }
  async setWhitelist(bundleId: string, isWhitelisted: boolean): Promise<Result<AppProfile>> {
    return ok({} as AppProfile);
  }
  async getWhitelistedApps(): Promise<Result<AppProfile[]>> {
    return ok([]);
  }
  async getStrictApps(): Promise<Result<AppProfile[]>> {
    return ok([]);
  }
  async setBatchFilterProfile(
    bundleIds: readonly string[],
    profile: FilterProfile,
  ): Promise<Result<number>> {
    return ok(0);
  }
}

class MockScheduleRepo implements IScheduleRepository {
  public addCalls: any[] = [];

  async getScheduleRules(): Promise<Result<ScheduleRule[]>> {
    return ok([]);
  }
  async getScheduleRule(id: string): Promise<Result<ScheduleRule | null>> {
    return ok(null);
  }
  async addScheduleRule(rule: any): Promise<Result<ScheduleRule>> {
    this.addCalls.push(rule);
    return ok(
      ScheduleRule.reconstitute({
        id: 'new',
        name: rule.name ?? 'test',
        startTime: rule.startTime ?? '09:00',
        endTime: rule.endTime ?? '17:00',
        daysOfWeek: rule.daysOfWeek ?? [DayOfWeek.Monday],
        isEnabled: rule.isEnabled ?? true,
        action: rule.action ?? ScheduleAction.Start,
      }),
    );
  }
  async updateScheduleRule(id: string, updates: any): Promise<Result<ScheduleRule>> {
    return ok({} as ScheduleRule);
  }
  async removeScheduleRule(id: string): Promise<Result<void>> {
    return ok(undefined);
  }
  async getActiveSchedule(): Promise<Result<ScheduleRule | null>> {
    return ok(null);
  }
  async toggleScheduleRule(id: string): Promise<Result<ScheduleRule>> {
    return ok({} as ScheduleRule);
  }
  async getEnabledRules(): Promise<Result<ScheduleRule[]>> {
    return ok([]);
  }
  async registerBackgroundTask(rule: ScheduleRule): Promise<Result<void>> {
    return ok(undefined);
  }
  async unregisterBackgroundTask(ruleId: string): Promise<Result<void>> {
    return ok(undefined);
  }
}

describe('ImportBackupUseCase', () => {
  let useCase: ImportBackupUseCase;
  let mockBackupRepo: MockBackupRepository;
  let mockFilterRuleRepo: MockFilterRuleRepo;
  let mockBlocklistRepo: MockBlocklistRepo;
  let mockAppProfileRepo: MockAppProfileRepo;
  let mockScheduleRepo: MockScheduleRepo;

  const validBackupData: BackupData = {
    version: 1,
    createdAt: '2024-01-01T00:00:00Z',
    appVersion: '1.0.0',
    filterRules: [
      { domain: 'ads.com', type: FilterRuleType.Block, source: 'easylist', isActive: true },
      { domain: 'tracker.com', type: FilterRuleType.Block, source: 'easylist', isActive: true },
    ],
    blocklistSources: [
      {
        name: 'EasyList',
        url: 'https://easylist.to/easylist/easylist.txt',
        format: BlocklistFormat.Domains,
        isEnabled: true,
        category: BlocklistCategory.Advertising,
      },
    ],
    appProfiles: [
      { bundleId: 'com.app', appName: 'Test App', isWhitelisted: false, filterProfile: FilterProfile.Default },
    ],
    scheduleRules: [
      {
        name: 'Night',
        startTime: '22:00',
        endTime: '07:00',
        daysOfWeek: [1, 2, 3],
        isEnabled: true,
        action: ScheduleAction.Start,
      },
    ],
    vpnConfig: {
      dnsServers: ['1.1.1.1'],
      enableDoh: true,
      isAutoStart: false,
    },
    themeConfig: {
      themeName: 'dark',
      isOled: false,
    },
  };

  beforeEach(() => {
    mockBackupRepo = new MockBackupRepository();
    mockFilterRuleRepo = new MockFilterRuleRepo();
    mockBlocklistRepo = new MockBlocklistRepo();
    mockAppProfileRepo = new MockAppProfileRepo();
    mockScheduleRepo = new MockScheduleRepo();
    useCase = new ImportBackupUseCase(
      mockBackupRepo as any,
      mockFilterRuleRepo as any,
      mockBlocklistRepo as any,
      mockAppProfileRepo as any,
      mockScheduleRepo as any,
    );
  });

  // ── Happy Path ───────────────────────────────────────────────────────

  describe('successful import', () => {
    it('should import all data from a valid backup', async () => {
      mockBackupRepo.setBackupData(validBackupData);

      const result = await useCase.execute({ json: '{}' });

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value.rulesImported).toBeGreaterThan(0);
        expect(result.value.sourcesImported).toBe(1);
        expect(result.value.profilesImported).toBe(1);
        expect(result.value.schedulesImported).toBe(1);
        expect(result.value.vpnConfigRestored).toBe(true);
        expect(result.value.themeConfigRestored).toBe(true);
      }
    });

    it('should import filter rules from backup', async () => {
      mockBackupRepo.setBackupData(validBackupData);

      await useCase.execute({ json: '{}' });

      expect(mockFilterRuleRepo.importRulesCalls).toHaveLength(1);
      expect(mockFilterRuleRepo.importRulesCalls[0]!.source).toBe('backup');
    });

    it('should import blocklist sources', async () => {
      mockBackupRepo.setBackupData(validBackupData);

      await useCase.execute({ json: '{}' });

      expect(mockBlocklistRepo.addSourceCalls).toHaveLength(1);
      expect(mockBlocklistRepo.addSourceCalls[0]!.name).toBe('EasyList');
    });

    it('should import app profiles', async () => {
      mockBackupRepo.setBackupData(validBackupData);

      await useCase.execute({ json: '{}' });

      expect(mockAppProfileRepo.updateCalls).toHaveLength(1);
      expect(mockAppProfileRepo.updateCalls[0]!.bundleId).toBe('com.app');
    });

    it('should import schedule rules', async () => {
      mockBackupRepo.setBackupData(validBackupData);

      await useCase.execute({ json: '{}' });

      expect(mockScheduleRepo.addCalls).toHaveLength(1);
    });
  });

  // ── Validation ───────────────────────────────────────────────────────

  describe('validation', () => {
    it('should fail when backup validation fails', async () => {
      mockBackupRepo.setShouldValidateFail(true);

      const result = await useCase.execute({ json: 'invalid' });

      expect(result.ok).toBe(false);
    });

    it('should fail when backup version is too high', async () => {
      const highVersionMeta: BackupMetadata = {
        version: 999,
        createdAt: '2024-01-01',
        appVersion: '1.0.0',
        ruleCount: 0,
        sourceCount: 0,
        scheduleCount: 0,
        hasAppProfiles: false,
        hasVpnConfig: false,
        hasThemeConfig: false,
      };

      // Override getBackupMetadata to return high version
      mockBackupRepo.getBackupMetadata = async () => ok(highVersionMeta);

      const result = await useCase.execute({ json: '{}' });

      expect(result.ok).toBe(false);
    });
  });

  // ── Empty Backup ─────────────────────────────────────────────────────

  describe('empty backup', () => {
    it('should handle backup with empty data sections', async () => {
      const emptyBackup: BackupData = {
        version: 1,
        createdAt: '2024-01-01',
        appVersion: '1.0.0',
        filterRules: [],
        blocklistSources: [],
        appProfiles: [],
        scheduleRules: [],
        vpnConfig: { dnsServers: ['1.1.1.1'], enableDoh: false, isAutoStart: false },
        themeConfig: { themeName: 'light', isOled: false },
      };
      mockBackupRepo.setBackupData(emptyBackup);

      const result = await useCase.execute({ json: '{}' });

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value.rulesImported).toBe(0);
        expect(result.value.sourcesImported).toBe(0);
        expect(result.value.profilesImported).toBe(0);
        expect(result.value.schedulesImported).toBe(0);
      }
    });

    it('should handle backup without vpnConfig', async () => {
      const noVpnBackup = {
        ...validBackupData,
        vpnConfig: null as any,
        themeConfig: null as any,
      };
      mockBackupRepo.setBackupData(noVpnBackup);

      const result = await useCase.execute({ json: '{}' });

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value.vpnConfigRestored).toBe(false);
        expect(result.value.themeConfigRestored).toBe(false);
      }
    });
  });

  // ── Import Mode ──────────────────────────────────────────────────────

  describe('import mode', () => {
    it('should proceed in Replace mode', async () => {
      mockBackupRepo.setBackupData(validBackupData);

      const result = await useCase.execute({ json: '{}', mode: ImportMode.Replace });

      expect(result.ok).toBe(true);
    });
  });
});
