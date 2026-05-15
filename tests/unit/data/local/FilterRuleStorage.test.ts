import { FilterRuleStorage } from '@/data/local/FilterRuleStorage';
import { MmkvStorage } from '@/data/local/MmkvStorage';
import { FilterRule } from '@/domain/entities/FilterRule';
import { FilterRuleType } from '@/domain/types/enums';

describe('FilterRuleStorage', () => {
  let storage: FilterRuleStorage;
  let mmkv: MmkvStorage;

  beforeEach(() => {
    mmkv = new MmkvStorage('test_filters');
    storage = new FilterRuleStorage(mmkv);
  });

  // ── Save & Get ───────────────────────────────────────────────────────

  describe('saveRules() / getRules()', () => {
    it('should save and retrieve rules', () => {
      const ruleResult = FilterRule.create({
        id: 'rule-1',
        domain: 'ads.example.com',
        type: FilterRuleType.Block,
        source: 'easylist',
        isActive: true,
      });
      
      if (ruleResult.ok) {
        storage.saveRules([ruleResult.value]);
        const rules = storage.getRules();

        expect(rules).toHaveLength(1);
        expect(rules[0]!.domain).toBe('ads.example.com');
        expect(rules[0]!.type).toBe(FilterRuleType.Block);
        expect(rules[0]!.source).toBe('easylist');
      }
    });

    it('should return empty array when no rules stored', () => {
      const rules = storage.getRules();
      expect(rules).toEqual([]);
    });

    it('should overwrite existing rules on save', () => {
      const rule1Result = FilterRule.create({ id: 'r1', domain: 'ads.com', type: FilterRuleType.Block });
      const rule2Result = FilterRule.create({
        id: 'r2',
        domain: 'tracker.com',
        type: FilterRuleType.Block,
      });
      
      if (rule1Result.ok && rule2Result.ok) {
        storage.saveRules([rule1Result.value]);
        storage.saveRules([rule2Result.value]);

        const rules = storage.getRules();
        expect(rules).toHaveLength(1);
        expect(rules[0]!.domain).toBe('tracker.com');
      }
    });
  });

  // ── Get By Source ────────────────────────────────────────────────────

  describe('getRulesBySource()', () => {
    it('should return rules filtered by source', () => {
      const rule1Result = FilterRule.create({
        id: 'r1',
        domain: 'a.com',
        type: FilterRuleType.Block,
        source: 'easylist',
      });
      const rule2Result = FilterRule.create({
        id: 'r2',
        domain: 'b.com',
        type: FilterRuleType.Block,
        source: 'custom',
      });
      
      if (rule1Result.ok && rule2Result.ok) {
        storage.saveRules([rule1Result.value, rule2Result.value]);

        const easylistRules = storage.getRulesBySource('easylist');
        expect(easylistRules).toHaveLength(1);
        expect(easylistRules[0]!.source).toBe('easylist');
      }
    });

    it('should return empty array for unknown source', () => {
      const rules = storage.getRulesBySource('nonexistent');
      expect(rules).toEqual([]);
    });
  });

  // ── Find Rule ────────────────────────────────────────────────────────

  describe('findRule()', () => {
    it('should find an active rule by domain', () => {
      const ruleResult = FilterRule.create({
        id: 'r1',
        domain: 'ads.com',
        type: FilterRuleType.Block,
        isActive: true,
      });
      
      if (ruleResult.ok) {
        storage.saveRules([ruleResult.value]);

        const found = storage.findRule('ads.com');
        expect(found).toBeDefined();
        expect(found!.domain).toBe('ads.com');
      }
    });

    it('should not find inactive rules', () => {
      const ruleResult = FilterRule.create({
        id: 'r1',
        domain: 'ads.com',
        type: FilterRuleType.Block,
        isActive: false,
      });
      
      if (ruleResult.ok) {
        storage.saveRules([ruleResult.value]);

        const found = storage.findRule('ads.com');
        expect(found).toBeUndefined();
      }
    });

    it('should match wildcard domains', () => {
      const ruleResult = FilterRule.create({
        id: 'r1',
        domain: '*.example.com',
        type: FilterRuleType.Block,
        isActive: true,
      });
      
      if (ruleResult.ok) {
        storage.saveRules([ruleResult.value]);

        const found = storage.findRule('sub.example.com');
        expect(found).toBeDefined();
      }
    });

    it('should return undefined for non-matching domain', () => {
      const found = storage.findRule('nonexistent.com');
      expect(found).toBeUndefined();
    });
  });

  // ── Add Rule ─────────────────────────────────────────────────────────

  describe('addRule()', () => {
    it('should add a new rule', () => {
      const ruleResult = FilterRule.create({ id: 'r1', domain: 'ads.com', type: FilterRuleType.Block });
      
      if (ruleResult.ok) {
        storage.addRule(ruleResult.value);

        const rules = storage.getRules();
        expect(rules).toHaveLength(1);
      }
    });

    it('should replace existing rule with same ID', () => {
      const rule1Result = FilterRule.create({
        id: 'r1',
        domain: 'ads.com',
        type: FilterRuleType.Block,
        isActive: true,
      });
      const rule2Result = FilterRule.create({
        id: 'r1',
        domain: 'ads.com',
        type: FilterRuleType.Block,
        isActive: false,
      });
      
      if (rule1Result.ok && rule2Result.ok) {
        storage.addRule(rule1Result.value);
        storage.addRule(rule2Result.value);

        const rules = storage.getRules();
        expect(rules).toHaveLength(1);
        expect(rules[0]!.isActive).toBe(false);
      }
    });
  });

  // ── Remove Rule ──────────────────────────────────────────────────────

  describe('removeRule()', () => {
    it('should remove a rule by ID', () => {
      const ruleResult = FilterRule.create({ id: 'r1', domain: 'ads.com', type: FilterRuleType.Block });
      
      if (ruleResult.ok) {
        storage.addRule(ruleResult.value);
        storage.removeRule('r1');

        const rules = storage.getRules();
        expect(rules).toHaveLength(0);
      }
    });
  });

  // ── Import Rules ─────────────────────────────────────────────────────

  describe('importRules()', () => {
    it('should import new domains as rules', () => {
      const added = storage.importRules(
        'easylist',
        ['ads.com', 'tracker.com'],
        FilterRuleType.Block,
      );

      expect(added).toBe(2);
      const rules = storage.getRules();
      expect(rules).toHaveLength(2);
    });

    it('should skip duplicate domains', () => {
      storage.importRules('easylist', ['ads.com'], FilterRuleType.Block);
      const added = storage.importRules('easylist', ['ads.com', 'new.com'], FilterRuleType.Block);

      expect(added).toBe(1);
    });

    it('should import rules with correct source and type', () => {
      storage.importRules('custom', ['test.com'], FilterRuleType.Allow);

      const rules = storage.getRules();
      expect(rules[0]!.source).toBe('custom');
      expect(rules[0]!.type).toBe(FilterRuleType.Allow);
    });
  });

  // ── Export Rules ─────────────────────────────────────────────────────

  describe('exportRules()', () => {
    it('should return all stored rules', () => {
      storage.importRules('test', ['a.com', 'b.com'], FilterRuleType.Block);

      const exported = storage.exportRules();
      expect(exported).toHaveLength(2);
    });
  });

  // ── Remove Rules By Source ───────────────────────────────────────────

  describe('removeRulesBySource()', () => {
    it('should remove all rules from a given source', () => {
      storage.importRules('easylist', ['a.com'], FilterRuleType.Block);
      storage.importRules('custom', ['b.com'], FilterRuleType.Block);

      const removed = storage.removeRulesBySource('easylist');

      expect(removed).toBe(1);
      expect(storage.getRules()).toHaveLength(1);
    });
  });

  // ── Active Block Rule Count ──────────────────────────────────────────

  describe('getActiveBlockRuleCount()', () => {
    it('should count only active block rules', () => {
      const rule1Result = FilterRule.create({
        id: 'r1',
        domain: 'a.com',
        type: FilterRuleType.Block,
        isActive: true,
      });
      const rule2Result = FilterRule.create({
        id: 'r2',
        domain: 'b.com',
        type: FilterRuleType.Block,
        isActive: false,
      });
      const rule3Result = FilterRule.create({
        id: 'r3',
        domain: 'c.com',
        type: FilterRuleType.Allow,
        isActive: true,
      });
      
      if (rule1Result.ok && rule2Result.ok && rule3Result.ok) {
        storage.saveRules([rule1Result.value, rule2Result.value, rule3Result.value]);

        expect(storage.getActiveBlockRuleCount()).toBe(1);
      }
    });

    it('should return 0 when no active block rules', () => {
      expect(storage.getActiveBlockRuleCount()).toBe(0);
    });
  });

  // ── Clear All ────────────────────────────────────────────────────────

  describe('clearAll()', () => {
    it('should remove all rules and source indexes', () => {
      storage.importRules('test', ['a.com', 'b.com'], FilterRuleType.Block);
      storage.clearAll();

      expect(storage.getRules()).toEqual([]);
      expect(storage.getRulesBySource('test')).toEqual([]);
    });
  });
});
