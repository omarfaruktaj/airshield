import { RemoveFilterRuleUseCase } from '@/domain/use-cases/RemoveFilterRuleUseCase';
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
 * Mock FilterRuleRepository for RemoveFilterRuleUseCase tests.
 */
class MockFilterRuleRepo implements IFilterRuleRepository {
  private _rules: FilterRule[] = [];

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
    return ok(0);
  }

  async exportRules(): Promise<Result<ExportedRules>> {
    return ok({ version: 1, exportedAt: new Date().toISOString(), rules: [] });
  }

  async toggleRule(ruleId: string): Promise<Result<FilterRule>> {
    return ok({} as FilterRule);
  }

  async removeRulesBySource(source: string): Promise<Result<number>> {
    return ok(0);
  }

  async getActiveBlockRuleCount(): Promise<number> {
    return this._rules.filter((r) => r.isActive && r.isBlockRule).length;
  }
}

describe('RemoveFilterRuleUseCase', () => {
  let useCase: RemoveFilterRuleUseCase;
  let mockFilterRepo: MockFilterRuleRepo;
  let mockVpnRepo: {
    isActive: jest.Mock;
    updateConfig: jest.Mock;
  };

  beforeEach(() => {
    mockFilterRepo = new MockFilterRuleRepo();
    mockVpnRepo = {
      isActive: jest.fn().mockResolvedValue(false),
      updateConfig: jest.fn().mockResolvedValue(ok({ needsRestart: false })),
    };

    useCase = new RemoveFilterRuleUseCase(mockFilterRepo as any, mockVpnRepo as any);
  });

  it('should remove an existing rule', async () => {
    const ruleResult = FilterRule.create({
      id: 'rule-1',
      domain: 'ads.com',
      type: FilterRuleType.Block,
    });
    if (ruleResult.ok) {
      mockFilterRepo.setRules([ruleResult.value]);
    }

    const result = await useCase.execute({ ruleId: 'rule-1' });

    expect(result.ok).toBe(true);
    const rules = await mockFilterRepo.getRules();
    if (rules.ok) {
      expect(rules.value).toHaveLength(0);
    }
  });

  it('should fail when ruleId is empty', async () => {
    const result = await useCase.execute({ ruleId: '' });
    expect(result.ok).toBe(false);
  });

  it('should update VPN config when active', async () => {
    mockVpnRepo.isActive.mockResolvedValue(true);
    const ruleResult = FilterRule.create({
      id: 'rule-1',
      domain: 'ads.com',
      type: FilterRuleType.Block,
    });
    if (ruleResult.ok) {
      mockFilterRepo.setRules([ruleResult.value]);
    }

    await useCase.execute({ ruleId: 'rule-1' });

    expect(mockVpnRepo.updateConfig).toHaveBeenCalled();
  });

  it('should not update VPN config when inactive', async () => {
    mockVpnRepo.isActive.mockResolvedValue(false);
    const ruleResult = FilterRule.create({
      id: 'rule-1',
      domain: 'ads.com',
      type: FilterRuleType.Block,
    });
    if (ruleResult.ok) {
      mockFilterRepo.setRules([ruleResult.value]);
    }

    await useCase.execute({ ruleId: 'rule-1' });

    expect(mockVpnRepo.updateConfig).not.toHaveBeenCalled();
  });

  it('should not fail if VPN update fails', async () => {
    mockVpnRepo.isActive.mockResolvedValue(true);
    mockVpnRepo.updateConfig.mockRejectedValue(new Error('VPN error'));
    
    const ruleResult = FilterRule.create({
      id: 'rule-1',
      domain: 'ads.com',
      type: FilterRuleType.Block,
    });
    if (ruleResult.ok) {
      mockFilterRepo.setRules([ruleResult.value]);
    }

    const result = await useCase.execute({ ruleId: 'rule-1' });

    expect(result.ok).toBe(true);
  });
});
