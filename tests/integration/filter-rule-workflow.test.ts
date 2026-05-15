import { FilterRuleStorage } from '@/data/local/FilterRuleStorage';
import { FilterRule } from '@/domain/entities/FilterRule';
import { FilterRuleType } from '@/domain/types/enums';
import { ok } from '@/domain/types/Result';
import {
  IVpnRepository,
  VpnStateListener,
  VpnStatsListener,
} from '@/domain/repositories/IVpnRepository';
import { VpnStats } from '@/domain/entities/VpnStats';
import { VpnConfig } from '@/domain/entities/VpnConfig';
import { VpnState } from '@/domain/types/enums';
import { Result } from '@/domain/types/Result';

/**
 * Stub VPN repository for integration tests.
 */
class StubVpnRepository implements IVpnRepository {
  private _active = false;
  public updateConfigCalls: VpnConfig[] = [];

  setActive(v: boolean) {
    this._active = v;
  }

  async startVpn(config: VpnConfig): Promise<Result<void>> {
    return ok(undefined);
  }
  async stopVpn(): Promise<Result<void>> {
    return ok(undefined);
  }
  async getStats(): Promise<Result<VpnStats>> {
    const statsResult = VpnStats.create({ blockedCount: 0, totalRequests: 0, bytesSaved: 0, activeConnections: 0 });
    return statsResult.ok ? ok(statsResult.value) : (statsResult as any);
  }
  async isActive(): Promise<boolean> {
    return this._active;
  }
  async getState(): Promise<VpnState> {
    return this._active ? VpnState.Connected : VpnState.Disconnected;
  }
  addStateListener(listener: VpnStateListener): () => void {
    return () => {};
  }
  addStatsListener(listener: VpnStatsListener): () => void {
    return () => {};
  }
  addBlockedRequestListener(): () => void {
    return () => {};
  }
  async updateConfig(config: VpnConfig): Promise<Result<{ needsRestart: boolean }>> {
    this.updateConfigCalls.push(config);
    return ok({ needsRestart: false });
  }
  async requestPermission(): Promise<Result<boolean>> {
    return ok(true);
  }
}

/**
 * Integration test for filter rule workflow:
 * Add → Toggle → Remove → Verify end-to-end
 */
describe('Filter Rule Workflow Integration', () => {
  let ruleStorage: FilterRuleStorage;
  let vpnRepo: StubVpnRepository;

  beforeEach(() => {
    ruleStorage = new FilterRuleStorage();
    vpnRepo = new StubVpnRepository();
    ruleStorage.clearAll();
  });

  // ── Add Rule Workflow ───────────────────────────────────────────────

  describe('add rule workflow', () => {
    it('should add a single block rule', () => {
      const ruleResult = FilterRule.create({
        id: 'rule-1',
        domain: 'ads.example.com',
        type: FilterRuleType.Block,
        source: 'custom',
      });

      if (ruleResult.ok) {
        ruleStorage.addRule(ruleResult.value);

        const rules = ruleStorage.getRules();
        expect(rules).toHaveLength(1);
        expect(rules[0]!.domain).toBe('ads.example.com');
        expect(rules[0]!.isBlockRule).toBe(true);
      }
    });

    it('should add a single allow rule', () => {
      const ruleResult = FilterRule.create({
        id: 'rule-2',
        domain: 'safe.example.com',
        type: FilterRuleType.Allow,
        source: 'custom',
      });

      if (ruleResult.ok) {
        ruleStorage.addRule(ruleResult.value);

        const rules = ruleStorage.getRules();
        expect(rules).toHaveLength(1);
        expect(rules[0]!.isAllowRule).toBe(true);
      }
    });

    it('should bulk import rules from domain list', () => {
      const domains = ['ads.example.com', 'tracker.example.com', 'analytics.example.com'];
      const imported = ruleStorage.importRules('easylist', domains, FilterRuleType.Block);

      expect(imported).toBe(3);
      expect(ruleStorage.getRules()).toHaveLength(3);
      expect(ruleStorage.getRulesBySource('easylist')).toHaveLength(3);
    });
  });

  // ── Toggle Rule Workflow ────────────────────────────────────────────

  describe('toggle rule workflow', () => {
    it('should toggle rule active state', () => {
      const ruleResult = FilterRule.create({
        id: 'rule-toggle',
        domain: 'ads.example.com',
        type: FilterRuleType.Block,
        isActive: true,
      });

      if (ruleResult.ok) {
        ruleStorage.addRule(ruleResult.value);

        // Toggle to inactive
        const toggled = ruleResult.value.withActiveState(false);
        ruleStorage.addRule(toggled); // addRule replaces by id

        const rules = ruleStorage.getRules();
        expect(rules[0]!.isActive).toBe(false);
        expect(ruleStorage.getActiveBlockRuleCount()).toBe(0);
      }
    });

    it('should toggle rule back to active', () => {
      const ruleResult = FilterRule.create({
        id: 'rule-toggle2',
        domain: 'ads.example.com',
        type: FilterRuleType.Block,
        isActive: false,
      });

      if (ruleResult.ok) {
        ruleStorage.addRule(ruleResult.value);
        const active = ruleResult.value.withActiveState(true);
        ruleStorage.addRule(active);

        expect(ruleStorage.getActiveBlockRuleCount()).toBe(1);
      }
    });

    it('should affect active block rule count when toggling', () => {
      ruleStorage.importRules('test', ['a.com', 'b.com', 'c.com'], FilterRuleType.Block);
      expect(ruleStorage.getActiveBlockRuleCount()).toBe(3);

      // Toggle one off
      const rules = ruleStorage.getRules();
      const toggled = rules[0]!.withActiveState(false);
      ruleStorage.addRule(toggled);

      expect(ruleStorage.getActiveBlockRuleCount()).toBe(2);
    });
  });

  // ── Remove Rule Workflow ────────────────────────────────────────────

  describe('remove rule workflow', () => {
    it('should remove a single rule by ID', () => {
      const ruleResult = FilterRule.create({
        id: 'rule-remove',
        domain: 'ads.example.com',
        type: FilterRuleType.Block,
      });

      if (ruleResult.ok) {
        ruleStorage.addRule(ruleResult.value);
        expect(ruleStorage.getRules()).toHaveLength(1);

        ruleStorage.removeRule('rule-remove');
        expect(ruleStorage.getRules()).toHaveLength(0);
      }
    });

    it('should remove all rules from a specific source', () => {
      ruleStorage.importRules('source-a', ['a1.com', 'a2.com'], FilterRuleType.Block);
      ruleStorage.importRules('source-b', ['b1.com'], FilterRuleType.Block);

      const removed = ruleStorage.removeRulesBySource('source-a');
      expect(removed).toBe(2);

      const remaining = ruleStorage.getRules();
      expect(remaining).toHaveLength(1);
      expect(remaining[0]!.source).toBe('source-b');
    });

    it('should handle removing from non-existent source gracefully', () => {
      ruleStorage.importRules('source-a', ['a1.com'], FilterRuleType.Block);
      const removed = ruleStorage.removeRulesBySource('nonexistent');
      expect(removed).toBe(0);
      expect(ruleStorage.getRules()).toHaveLength(1);
    });
  });

  // ── Full Workflow: Add → Toggle → Remove ────────────────────────────

  describe('full add → toggle → remove workflow', () => {
    it('should handle complete lifecycle of filter rules', () => {
      // 1. Add rules
      const domains = ['ads.example.com', 'tracker.example.com', 'analytics.example.com'];
      ruleStorage.importRules('my-source', domains, FilterRuleType.Block);
      expect(ruleStorage.getRules()).toHaveLength(3);
      expect(ruleStorage.getActiveBlockRuleCount()).toBe(3);

      // 2. Add an allow rule
      const allowRuleResult = FilterRule.create({
        id: 'allow-1',
        domain: 'safe.example.com',
        type: FilterRuleType.Allow,
        source: 'custom',
      });
      if (allowRuleResult.ok) {
        ruleStorage.addRule(allowRuleResult.value);
        expect(ruleStorage.getRules()).toHaveLength(4);

        // 3. Toggle one block rule off
        const rules = ruleStorage.getRules();
        const toggled = rules[0]!.withActiveState(false);
        ruleStorage.addRule(toggled);
        expect(ruleStorage.getActiveBlockRuleCount()).toBe(2);

        // 4. Remove all rules from source
        ruleStorage.removeRulesBySource('my-source');
        const remaining = ruleStorage.getRules();
        expect(remaining).toHaveLength(1); // only the allow rule remains
        expect(remaining[0]!.domain).toBe('safe.example.com');

        // 5. Clear all
        ruleStorage.clearAll();
        expect(ruleStorage.getRules()).toHaveLength(0);
        expect(ruleStorage.getActiveBlockRuleCount()).toBe(0);
      }
    });
  });

  // ── Search/Find Workflow ────────────────────────────────────────────

  describe('search and find workflow', () => {
    it('should find a rule by domain', () => {
      ruleStorage.importRules('test', ['ads.example.com'], FilterRuleType.Block);

      const found = ruleStorage.findRule('ads.example.com');
      expect(found).toBeDefined();
      expect(found!.domain).toBe('ads.example.com');
    });

    it('should find a rule by subdomain when wildcard exists', () => {
      const ruleResult = FilterRule.create({
        id: 'wildcard-1',
        domain: '*.example.com',
        type: FilterRuleType.Block,
      });
      if (ruleResult.ok) {
        ruleStorage.addRule(ruleResult.value);

        const found = ruleStorage.findRule('sub.example.com');
        expect(found).toBeDefined();
      }
    });

    it('should return undefined when domain not found', () => {
      ruleStorage.importRules('test', ['ads.example.com'], FilterRuleType.Block);

      const found = ruleStorage.findRule('nonexistent.com');
      expect(found).toBeUndefined();
    });
  });

  // ── Export/Import Round-Trip ────────────────────────────────────────

  describe('export/import round-trip', () => {
    it('should preserve rules through export and re-import', () => {
      ruleStorage.importRules('source-a', ['a1.com', 'a2.com'], FilterRuleType.Block);
      const allowRuleResult = FilterRule.create({
        id: 'allow-export',
        domain: 'safe.com',
        type: FilterRuleType.Allow,
        source: 'custom',
      });
      if (allowRuleResult.ok) {
        ruleStorage.addRule(allowRuleResult.value);

        const exported = ruleStorage.exportRules();
        expect(exported.length).toBe(3);

        // Clear and re-import
        ruleStorage.clearAll();
        const blockDomains = exported.filter((r) => r.isBlockRule).map((r) => r.domain);
        ruleStorage.importRules('source-a', blockDomains, FilterRuleType.Block);

        const restored = ruleStorage.getRules();
        expect(restored.length).toBe(2); // Block rules from source-a
      }
    });
  });
});
