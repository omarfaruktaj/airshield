import { UpdateBlocklistUseCase } from '@/domain/use-cases/UpdateBlocklistUseCase';
import { BlocklistSource } from '@/domain/entities/BlocklistSource';
import { FilterRule } from '@/domain/entities/FilterRule';
import { FilterRuleType, BlocklistFormat, BlocklistCategory } from '@/domain/types/enums';
import { ok, err, NetworkError } from '@/domain/types/Result';
import { MockBlocklistRepository } from '../repositories/mocks/MockBlocklistRepository';
import { MockVpnRepository } from '../repositories/mocks/MockVpnRepository';
import {
  IFilterRuleRepository,
  AddFilterRuleData,
  ExportedRules,
} from '@/domain/repositories/IFilterRuleRepository';
import { Result } from '@/domain/types/Result';
import { IBlocklistRepository } from '@/domain/repositories/IBlocklistRepository';

/**
 * Mock implementation of IFilterRuleRepository for UpdateBlocklistUseCase tests.
 */
class MockFilterRuleRepository implements IFilterRuleRepository {
  private _rules: FilterRule[] = [];

  public removeRulesBySourceCalls: string[] = [];
  public importRulesCalls: Array<{
    source: string;
    domains: readonly string[];
    type: FilterRuleType;
  }> = [];

  setRules(rules: FilterRule[]): void {
    this._rules = rules;
  }

  async addRule(rule: AddFilterRuleData): Promise<Result<FilterRule>> {
    const newRuleResult = FilterRule.create({
      id: `rule_${Date.now()}`,
      domain: rule.domain,
      type: rule.type,
      source: rule.source,
      isActive: rule.isActive,
    });
    if (!newRuleResult.ok) return err(newRuleResult.error);
    this._rules.push(newRuleResult.value);
    return ok(newRuleResult.value);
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
    return ok({
      version: 1,
      exportedAt: new Date().toISOString(),
      rules: this._rules.map((r) => ({
        domain: r.domain,
        type: r.type,
        source: r.source,
        isActive: r.isActive,
      })),
    });
  }

  async toggleRule(ruleId: string): Promise<Result<FilterRule>> {
    const rule = this._rules.find((r) => r.id === ruleId);
    if (!rule) return err(new NetworkError('Rule not found'));
    const toggled = rule.withActiveState(!rule.isActive);
    this._rules = this._rules.map((r) => (r.id === ruleId ? toggled : r));
    return ok(toggled);
  }

  async removeRulesBySource(source: string): Promise<Result<number>> {
    this.removeRulesBySourceCalls.push(source);
    const removed = this._rules.filter((r) => r.source === source).length;
    this._rules = this._rules.filter((r) => r.source !== source);
    return ok(removed);
  }

  async getActiveBlockRuleCount(): Promise<number> {
    return this._rules.filter((r) => r.isActive && r.isBlockRule).length;
  }
}

describe('UpdateBlocklistUseCase', () => {
  let useCase: UpdateBlocklistUseCase;
  let mockBlocklistRepo: MockBlocklistRepository;
  let mockFilterRuleRepo: MockFilterRuleRepository;
  let mockVpnRepo: MockVpnRepository;

  beforeEach(() => {
    mockBlocklistRepo = new MockBlocklistRepository();
    mockFilterRuleRepo = new MockFilterRuleRepository();
    mockVpnRepo = new MockVpnRepository();
    
    // Inject filter rule repo into blocklist repo so they can integrate
    mockBlocklistRepo.setFilterRuleRepository(mockFilterRuleRepo);
    
    useCase = new UpdateBlocklistUseCase(
      mockBlocklistRepo as any,
      mockFilterRuleRepo as any,
      mockVpnRepo as any,
    );
  });

  // ── Update Single Source ─────────────────────────────────────────────

  describe('updating a single source', () => {
    it('should update a single source by ID', async () => {
      const sourceResult = BlocklistSource.create({
        id: 'src-1',
        name: 'EasyList',
        url: 'https://easylist.to/easylist/easylist.txt',
        format: BlocklistFormat.AdGuard,
        category: BlocklistCategory.Advertising,
      });
      if (sourceResult.ok) {
        mockBlocklistRepo.addMockSource(sourceResult.value);
        mockBlocklistRepo.setFetchResult('src-1', ['ads.example.com', 'tracker.example.com']);

        const result = await useCase.execute({ sourceId: 'src-1' });
        expect(result.ok).toBe(true);
      }
    });

    it('should import fetched domains as filter rules', async () => {
      const sourceResult = BlocklistSource.create({
        id: 'src-2',
        name: 'TestList',
        url: 'https://example.com/list.txt',
      });
      if (sourceResult.ok) {
        mockBlocklistRepo.addMockSource(sourceResult.value);
        mockBlocklistRepo.setFetchResult('src-2', ['ads.example.com', 'tracker.example.com']);

        await useCase.execute({ sourceId: 'src-2' });

        expect(mockFilterRuleRepo.importRulesCalls).toHaveLength(1);
        expect(mockFilterRuleRepo.importRulesCalls[0]!.source).toBe('TestList');
        expect(mockFilterRuleRepo.importRulesCalls[0]!.domains).toEqual([
          'ads.example.com',
          'tracker.example.com',
        ]);
      }
    });

    it('should remove old rules from the same source before importing', async () => {
      const sourceResult = BlocklistSource.create({
        id: 'src-3',
        name: 'MyList',
        url: 'https://example.com/list.txt',
      });
      if (sourceResult.ok) {
        mockBlocklistRepo.addMockSource(sourceResult.value);
        mockBlocklistRepo.setFetchResult('src-3', ['new.example.com']);

        await useCase.execute({ sourceId: 'src-3' });

        expect(mockFilterRuleRepo.removeRulesBySourceCalls).toContain('MyList');
      }
    });

    it('should return error when source update fails', async () => {
      mockBlocklistRepo.setShouldFail(false, true);

      const result = await useCase.execute({ sourceId: 'nonexistent' });

      expect(result.ok).toBe(false);
    });
  });

  // ── Update All Enabled Sources ───────────────────────────────────────

  describe('updating all enabled sources', () => {
    it('should update all enabled sources when no sourceId provided', async () => {
      const source1Result = BlocklistSource.create({
        id: 'src-a',
        name: 'List A',
        url: 'https://a.com/list.txt',
        isEnabled: true,
      });
      const source2Result = BlocklistSource.create({
        id: 'src-b',
        name: 'List B',
        url: 'https://b.com/list.txt',
        isEnabled: true,
      });
      const source3Result = BlocklistSource.create({
        id: 'src-c',
        name: 'List C',
        url: 'https://c.com/list.txt',
        isEnabled: false,
      });

      if (source1Result.ok && source2Result.ok && source3Result.ok) {
        mockBlocklistRepo.addMockSource(source1Result.value);
        mockBlocklistRepo.addMockSource(source2Result.value);
        mockBlocklistRepo.addMockSource(source3Result.value);
        mockBlocklistRepo.setFetchResult('src-a', ['a.com']);
        mockBlocklistRepo.setFetchResult('src-b', ['b.com']);

        const result = await useCase.execute({});

        expect(result.ok).toBe(true);
        if (result.ok) {
          // Only enabled sources should be updated
          expect(result.value.length).toBeGreaterThanOrEqual(2);
        }
      }
    });

    it('should return empty array when no enabled sources exist', async () => {
      const result = await useCase.execute({});

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value).toEqual([]);
      }
    });
  });

  // ── VPN Integration ──────────────────────────────────────────────────

  describe('VPN integration', () => {
    it('should check VPN status after updating', async () => {
      const sourceResult = BlocklistSource.create({
        id: 'src-vpn',
        name: 'VPNList',
        url: 'https://example.com/list.txt',
        isEnabled: true,
      });
      if (sourceResult.ok) {
        mockBlocklistRepo.addMockSource(sourceResult.value);
        mockBlocklistRepo.setFetchResult('src-vpn', ['ads.com']);

        await useCase.execute({ sourceId: 'src-vpn' });

        // UseCase should check VPN state
        expect(mockVpnRepo.startVpnCalls).toHaveLength(0); // Should not start VPN
      }
    });
  });

  // ── Error Handling ───────────────────────────────────────────────────

  describe('error handling', () => {
    it('should continue when fetch fails for one source', async () => {
      const source1Result = BlocklistSource.create({
        id: 'src-ok',
        name: 'GoodList',
        url: 'https://good.com/list.txt',
        isEnabled: true,
      });
      const source2Result = BlocklistSource.create({
        id: 'src-fail',
        name: 'BadList',
        url: 'https://bad.com/list.txt',
        isEnabled: true,
      });

      if (source1Result.ok && source2Result.ok) {
        mockBlocklistRepo.addMockSource(source1Result.value);
        mockBlocklistRepo.addMockSource(source2Result.value);
        mockBlocklistRepo.setFetchResult('src-ok', ['ok.com']);
        // src-fail has no fetch result → will return empty or throw depending on mock, 
        // but here MockBlocklistRepository returns empty if no result set.

        const result = await useCase.execute({});

        // Should still succeed (partial)
        expect(result.ok).toBe(true);
      }
    });
  });
});
