import { FilterRuleRepository } from '@/data/repositories/FilterRuleRepository';
import { FilterRuleStorage } from '@/data/local/FilterRuleStorage';
import { MmkvStorage } from '@/data/local/MmkvStorage';
import { FilterRuleType } from '@/domain/types/enums';

describe('FilterRuleRepository', () => {
  let repository: FilterRuleRepository;
  let mmkv: MmkvStorage;

  beforeEach(() => {
    mmkv = new MmkvStorage('test_filter_repo');
    const storage = new FilterRuleStorage(mmkv);
    repository = new FilterRuleRepository(storage);
  });

  afterEach(() => {
    mmkv.clear();
  });

  // ── Add Rule ─────────────────────────────────────────────────────────

  describe('addRule()', () => {
    it('should add a new filter rule', async () => {
      const result = await repository.addRule({
        domain: 'ads.example.com',
        type: FilterRuleType.Block,
        source: 'custom',
        isActive: true,
      });

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value.domain).toBe('ads.example.com');
        expect(result.value.type).toBe(FilterRuleType.Block);
        expect(result.value.source).toBe('custom');
      }
    });

    it('should add an allow rule', async () => {
      const result = await repository.addRule({
        domain: 'safe.example.com',
        type: FilterRuleType.Allow,
        source: 'custom',
        isActive: true,
      });

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value.type).toBe(FilterRuleType.Allow);
      }
    });
  });

  // ── Get Rules ────────────────────────────────────────────────────────

  describe('getRules()', () => {
    it('should return all rules', async () => {
      await repository.addRule({
        domain: 'ads.com',
        type: FilterRuleType.Block,
        source: 'custom',
        isActive: true,
      });
      await repository.addRule({
        domain: 'tracker.com',
        type: FilterRuleType.Block,
        source: 'custom',
        isActive: true,
      });

      const result = await repository.getRules();

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value).toHaveLength(2);
      }
    });

    it('should return empty array when no rules', async () => {
      const result = await repository.getRules();

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value).toEqual([]);
      }
    });
  });

  // ── Get Rules By Source ──────────────────────────────────────────────

  describe('getRulesBySource()', () => {
    it('should filter rules by source', async () => {
      await repository.addRule({
        domain: 'a.com',
        type: FilterRuleType.Block,
        source: 'easylist',
        isActive: true,
      });
      await repository.addRule({
        domain: 'b.com',
        type: FilterRuleType.Block,
        source: 'custom',
        isActive: true,
      });

      const result = await repository.getRulesBySource('easylist');

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value).toHaveLength(1);
        expect(result.value![0]!.source).toBe('easylist');
      }
    });
  });

  // ── Get Rules By Type ────────────────────────────────────────────────

  describe('getRulesByType()', () => {
    it('should filter rules by type', async () => {
      await repository.addRule({
        domain: 'ads.com',
        type: FilterRuleType.Block,
        source: 'custom',
        isActive: true,
      });
      await repository.addRule({
        domain: 'safe.com',
        type: FilterRuleType.Allow,
        source: 'custom',
        isActive: true,
      });

      const result = await repository.getRulesByType(FilterRuleType.Allow);

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value).toHaveLength(1);
        expect(result.value![0]!.type).toBe(FilterRuleType.Allow);
      }
    });
  });

  // ── Remove Rule ──────────────────────────────────────────────────────

  describe('removeRule()', () => {
    it('should remove a rule by ID', async () => {
      const addResult = await repository.addRule({
        domain: 'ads.com',
        type: FilterRuleType.Block,
        source: 'custom',
        isActive: true,
      });
      
      if (addResult.ok) {
        const result = await repository.removeRule(addResult.value.id);
        expect(result.ok).toBe(true);
        const rules = await repository.getRules();
        if (rules.ok) {
          expect(rules.value).toHaveLength(0);
        }
      }
    });
  });

  // ── Import Rules ─────────────────────────────────────────────────────

  describe('importRules()', () => {
    it('should import multiple domains as rules', async () => {
      const result = await repository.importRules(
        'easylist',
        ['ads.com', 'tracker.com', 'analytics.com'],
        FilterRuleType.Block,
      );

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value).toBe(3);
      }
    });
  });

  // ── Export Rules ─────────────────────────────────────────────────────

  describe('exportRules()', () => {
    it('should export all rules with metadata', async () => {
      await repository.importRules('test', ['a.com', 'b.com'], FilterRuleType.Block);

      const result = await repository.exportRules();

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value.version).toBe(1);
        expect(result.value.exportedAt).toBeDefined();
        expect(result.value.rules.length).toBeGreaterThan(0);
      }
    });
  });

  // ── Toggle Rule ──────────────────────────────────────────────────────

  describe('toggleRule()', () => {
    it('should toggle rule active state', async () => {
      const addResult = await repository.addRule({
        domain: 'ads.com',
        type: FilterRuleType.Block,
        source: 'custom',
        isActive: true,
      });
      
      if (addResult.ok) {
        const toggleResult = await repository.toggleRule(addResult.value.id);
        expect(toggleResult.ok).toBe(true);
        if (toggleResult.ok) {
          expect(toggleResult.value.isActive).toBe(false);
        }
      }
    });

    it('should return error for non-existent rule', async () => {
      const result = await repository.toggleRule('nonexistent-id');

      expect(result.ok).toBe(false);
    });
  });

  // ── Remove Rules By Source ───────────────────────────────────────────

  describe('removeRulesBySource()', () => {
    it('should remove all rules from a source', async () => {
      await repository.importRules('easylist', ['a.com', 'b.com'], FilterRuleType.Block);
      await repository.importRules('custom', ['c.com'], FilterRuleType.Block);

      const result = await repository.removeRulesBySource('easylist');

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value).toBe(2);
      }
    });
  });

  // ── Active Block Rule Count ──────────────────────────────────────────

  describe('getActiveBlockRuleCount()', () => {
    it('should count active block rules', async () => {
      await repository.importRules('test', ['a.com', 'b.com'], FilterRuleType.Block);
      await repository.importRules('test', ['c.com'], FilterRuleType.Allow);

      const count = await repository.getActiveBlockRuleCount();
      expect(count).toBe(2);
    });
  });
});
