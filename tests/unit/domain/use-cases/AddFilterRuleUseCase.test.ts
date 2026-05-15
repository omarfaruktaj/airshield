import { AddFilterRuleUseCase } from '@/domain/use-cases/AddFilterRuleUseCase';
import { FilterRule } from '@/domain/entities/FilterRule';
import { FilterRuleType, VpnState } from '@/domain/types/enums';
import { ok, err, ValidationError } from '@/domain/types/Result';
import {
  IFilterRuleRepository,
  AddFilterRuleData,
  ExportedRules,
} from '@/domain/repositories/IFilterRuleRepository';
import { Result } from '@/domain/types/Result';

/**
 * Mock FilterRuleRepository for AddFilterRuleUseCase tests.
 */
class MockFilterRuleRepo implements IFilterRuleRepository {
  private _rules: FilterRule[] = [];

  setRules(rules: FilterRule[]): void {
    this._rules = rules;
  }

  async addRule(rule: AddFilterRuleData): Promise<Result<FilterRule>> {
    const newRuleResult = FilterRule.create({
      id: `rule_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      domain: rule.domain,
      type: rule.type,
      source: rule.source,
      isActive: rule.isActive,
    });
    if (!newRuleResult.ok) return err(newRuleResult.error);
    const newRule = newRuleResult.value;
    this._rules.push(newRule);
    return ok(newRule);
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
    if (!rule) return err(new ValidationError('Rule not found'));
    const toggled = rule.withActiveState(!rule.isActive);
    this._rules = this._rules.map((r) => (r.id === ruleId ? toggled : r));
    return ok(toggled);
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

describe('AddFilterRuleUseCase', () => {
  let useCase: AddFilterRuleUseCase;
  let mockFilterRepo: MockFilterRuleRepo;
  let mockVpnRepo: {
    isActive: jest.Mock;
    updateConfig: jest.Mock;
    startVpn: jest.Mock;
    stopVpn: jest.Mock;
    getStats: jest.Mock;
    getState: jest.Mock;
    addStateListener: jest.Mock;
    addStatsListener: jest.Mock;
    requestPermission: jest.Mock;
  };

  beforeEach(() => {
    mockFilterRepo = new MockFilterRuleRepo();
    mockVpnRepo = {
      isActive: jest.fn().mockResolvedValue(false),
      updateConfig: jest.fn().mockResolvedValue(ok({ needsRestart: false })),
      startVpn: jest.fn().mockResolvedValue(ok(undefined)),
      stopVpn: jest.fn().mockResolvedValue(ok(undefined)),
      getStats: jest.fn().mockResolvedValue(ok({ blockedCount: 0, totalRequests: 0 })),
      getState: jest.fn().mockResolvedValue(VpnState.Disconnected),
      addStateListener: jest.fn().mockReturnValue(() => { }),
      addStatsListener: jest.fn().mockReturnValue(() => { }),
      requestPermission: jest.fn().mockResolvedValue(ok(true)),
    };

    useCase = new AddFilterRuleUseCase(mockFilterRepo as any, mockVpnRepo as any);
  });

  // ── Happy Path ───────────────────────────────────────────────────────

  describe('successful rule addition', () => {
    it('should add a block rule and return it', async () => {
      const result = await useCase.execute({
        domain: 'ads.example.com',
        type: FilterRuleType.Block,
      });

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value.domain).toBe('ads.example.com');
        expect(result.value.type).toBe(FilterRuleType.Block);
        expect(result.value.isBlockRule).toBe(true);
      }
    });

    it('should add an allow rule', async () => {
      const result = await useCase.execute({
        domain: 'safe.example.com',
        type: FilterRuleType.Allow,
      });

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value.type).toBe(FilterRuleType.Allow);
        expect(result.value.isAllowRule).toBe(true);
      }
    });

    it('should default source to "custom"', async () => {
      const result = await useCase.execute({
        domain: 'example.com',
        type: FilterRuleType.Block,
      });

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value.source).toBe('custom');
      }
    });

    it('should accept a custom source', async () => {
      const result = await useCase.execute({
        domain: 'example.com',
        type: FilterRuleType.Block,
        source: 'my-blocklist',
      });

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value.source).toBe('my-blocklist');
      }
    });
  });

  // ── Domain Validation ────────────────────────────────────────────────

  describe('domain validation', () => {
    it('should fail on empty domain', async () => {
      const result = await useCase.execute({
        domain: '',
        type: FilterRuleType.Block,
      });

      expect(result.ok).toBe(false);
    });

    it('should fail on whitespace-only domain', async () => {
      const result = await useCase.execute({
        domain: '   ',
        type: FilterRuleType.Block,
      });

      expect(result.ok).toBe(false);
    });

    it('should normalize domain to lowercase', async () => {
      const result = await useCase.execute({
        domain: 'ADS.EXAMPLE.COM',
        type: FilterRuleType.Block,
      });

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value.domain).toBe('ads.example.com');
      }
    });

    it('should trim domain whitespace', async () => {
      const result = await useCase.execute({
        domain: '  example.com  ',
        type: FilterRuleType.Block,
      });

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value.domain).toBe('example.com');
      }
    });
  });

  // ── Duplicate Detection ──────────────────────────────────────────────

  describe('duplicate detection', () => {
    it('should fail when rule already exists for same domain and type', async () => {
      // Pre-seed a rule
      const existing = FilterRule.create({
        id: 'existing-1',
        domain: 'ads.example.com',
        type: FilterRuleType.Block,
      });
      if (existing.ok) {
        mockFilterRepo.setRules([existing.value]);
      }

      const result = await useCase.execute({
        domain: 'ads.example.com',
        type: FilterRuleType.Block,
      });

      expect(result.ok).toBe(false);
    });

    it('should allow same domain with different type', async () => {
      const existing = FilterRule.create({
        id: 'existing-2',
        domain: 'example.com',
        type: FilterRuleType.Block,
      });
      if (existing.ok) {
        mockFilterRepo.setRules([existing.value]);
      }

      const result = await useCase.execute({
        domain: 'example.com',
        type: FilterRuleType.Allow,
      });

      expect(result.ok).toBe(true);
    });

    it('should detect duplicates with case-insensitive domain', async () => {
      const existing = FilterRule.create({
        id: 'existing-3',
        domain: 'ads.example.com',
        type: FilterRuleType.Block,
      });
      if (existing.ok) {
        mockFilterRepo.setRules([existing.value]);
      }

      const result = await useCase.execute({
        domain: 'ADS.EXAMPLE.COM',
        type: FilterRuleType.Block,
      });

      expect(result.ok).toBe(false);
    });
  });

  // ── VPN Notification ─────────────────────────────────────────────────

  describe('VPN notification', () => {
    it('should not update VPN config when VPN is inactive', async () => {
      mockVpnRepo.isActive.mockResolvedValue(false);

      await useCase.execute({
        domain: 'example.com',
        type: FilterRuleType.Block,
      });

      expect(mockVpnRepo.updateConfig).not.toHaveBeenCalled();
    });

    it('should update VPN config when VPN is active', async () => {
      mockVpnRepo.isActive.mockResolvedValue(true);

      await useCase.execute({
        domain: 'example.com',
        type: FilterRuleType.Block,
      });

      expect(mockVpnRepo.updateConfig).toHaveBeenCalledTimes(1);
    });

    it('should not fail if VPN update throws', async () => {
      mockVpnRepo.isActive.mockResolvedValue(true);
      mockVpnRepo.updateConfig.mockRejectedValue(new Error('VPN error'));

      const result = await useCase.execute({
        domain: 'example.com',
        type: FilterRuleType.Block,
      });

      // Rule should still be added even if VPN notification fails
      expect(result.ok).toBe(true);
    });
  });
});
