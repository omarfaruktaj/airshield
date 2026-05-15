import { FilterRule } from '@/domain/entities/FilterRule';
import { FilterRuleType } from '@/domain/types/enums';

describe('FilterRule Entity', () => {
  // ── Factory: create() ────────────────────────────────────────────────

  describe('create()', () => {
    it('should create a valid FilterRule with required fields', () => {
      const result = FilterRule.create({
        id: 'rule-1',
        domain: 'ads.example.com',
        type: FilterRuleType.Block,
      });

      expect(result.ok).toBe(true);
      if (result.ok) {
        const rule = result.value;
        expect(rule.id).toBe('rule-1');
        expect(rule.domain).toBe('ads.example.com');
        expect(rule.type).toBe(FilterRuleType.Block);
        expect(rule.source).toBe('custom');
        expect(rule.isActive).toBe(true);
        expect(rule.createdAt).toBeInstanceOf(Date);
      }
    });

    it('should create a rule with all optional fields', () => {
      const date = new Date('2024-01-15T10:30:00Z');
      const result = FilterRule.create({
        id: 'rule-2',
        domain: 'tracker.example.com',
        type: FilterRuleType.Allow,
        source: 'easylist',
        createdAt: date,
        isActive: false,
      });

      expect(result.ok).toBe(true);
      if (result.ok) {
        const rule = result.value;
        expect(rule.domain).toBe('tracker.example.com');
        expect(rule.type).toBe(FilterRuleType.Allow);
        expect(rule.source).toBe('easylist');
        expect(rule.createdAt).toBe(date);
        expect(rule.isActive).toBe(false);
      }
    });

    it('should normalize domain to lowercase', () => {
      const result = FilterRule.create({
        id: 'rule-3',
        domain: 'ADS.EXAMPLE.COM',
        type: FilterRuleType.Block,
      });

      if (result.ok) {
        expect(result.value.domain).toBe('ads.example.com');
      }
    });

    it('should trim whitespace from domain', () => {
      const result = FilterRule.create({
        id: 'rule-4',
        domain: '  ads.example.com  ',
        type: FilterRuleType.Block,
      });

      if (result.ok) {
        expect(result.value.domain).toBe('ads.example.com');
      }
    });

    it('should support wildcard domains like *.example.com', () => {
      const result = FilterRule.create({
        id: 'rule-5',
        domain: '*.example.com',
        type: FilterRuleType.Block,
      });

      if (result.ok) {
        expect(result.value.domain).toBe('*.example.com');
      }
    });

    it('should fail on empty domain', () => {
      const result = FilterRule.create({
        id: 'rule-6',
        domain: '',
        type: FilterRuleType.Block,
      });

      expect(result.ok).toBe(false);
    });

    it('should fail on whitespace-only domain', () => {
      const result = FilterRule.create({
        id: 'rule-7',
        domain: '   ',
        type: FilterRuleType.Block,
      });

      expect(result.ok).toBe(false);
    });

    it('should fail on invalid domain format', () => {
      const result = FilterRule.create({
        id: 'rule-8',
        domain: 'not a domain!',
        type: FilterRuleType.Block,
      });

      expect(result.ok).toBe(false);
    });

    it('should fail on domain with only TLD', () => {
      const result = FilterRule.create({
        id: 'rule-9',
        domain: 'com',
        type: FilterRuleType.Block,
      });

      expect(result.ok).toBe(false);
    });

    it('should accept domain with hyphens', () => {
      const result = FilterRule.create({
        id: 'rule-10',
        domain: 'my-sub.domain.com',
        type: FilterRuleType.Block,
      });

      if (result.ok) {
        expect(result.value.domain).toBe('my-sub.domain.com');
      }
    });

    it('should accept domain with numbers', () => {
      const result = FilterRule.create({
        id: 'rule-11',
        domain: 'cdn2.example123.com',
        type: FilterRuleType.Block,
      });

      if (result.ok) {
        expect(result.value.domain).toBe('cdn2.example123.com');
      }
    });
  });

  // ── Factory: reconstitute() ─────────────────────────────────────────

  describe('reconstitute()', () => {
    it('should create a FilterRule without validation', () => {
      const date = new Date('2024-06-01');
      const rule = FilterRule.reconstitute({
        id: 'r-1',
        domain: 'any-domain.xyz',
        type: FilterRuleType.Block,
        source: 'test',
        createdAt: date,
        isActive: true,
      });

      expect(rule.id).toBe('r-1');
      expect(rule.domain).toBe('any-domain.xyz');
      expect(rule.source).toBe('test');
      expect(rule.createdAt).toBe(date);
    });

    it('should restore exact values without normalization', () => {
      const rule = FilterRule.reconstitute({
        id: 'r-2',
        domain: 'UPPERCASE.DOMAIN.COM',
        type: FilterRuleType.Allow,
        source: 'source',
        createdAt: new Date(),
        isActive: false,
      });

      // reconstitute does NOT normalize — it restores from persistence as-is
      expect(rule.domain).toBe('UPPERCASE.DOMAIN.COM');
    });
  });

  // ── Immutability ────────────────────────────────────────────────────

  describe('immutability', () => {
    it('should be frozen after creation', () => {
      const result = FilterRule.create({
        id: 'rule-imm',
        domain: 'example.com',
        type: FilterRuleType.Block,
      });

      if (result.ok) {
        expect(Object.isFrozen(result.value)).toBe(true);
      }
    });
  });

  // ── withActiveState() ───────────────────────────────────────────────

  describe('withActiveState()', () => {
    it('should return a new rule with toggled active state', () => {
      const result = FilterRule.create({
        id: 'rule-toggle',
        domain: 'example.com',
        type: FilterRuleType.Block,
        isActive: true,
      });

      if (result.ok) {
        const rule = result.value;
        const toggled = rule.withActiveState(false);

        expect(rule.isActive).toBe(true); // original unchanged
        expect(toggled.isActive).toBe(false);
        expect(toggled.id).toBe(rule.id);
        expect(toggled.domain).toBe(rule.domain);
      }
    });

    it('should preserve all other properties when toggling', () => {
      const date = new Date('2024-03-15');
      const result = FilterRule.create({
        id: 'rule-preserve',
        domain: 'example.com',
        type: FilterRuleType.Allow,
        source: 'easylist',
        createdAt: date,
        isActive: true,
      });

      if (result.ok) {
        const rule = result.value;
        const toggled = rule.withActiveState(false);

        expect(toggled.id).toBe('rule-preserve');
        expect(toggled.domain).toBe('example.com');
        expect(toggled.type).toBe(FilterRuleType.Allow);
        expect(toggled.source).toBe('easylist');
        expect(toggled.createdAt).toBe(date);
      }
    });
  });

  // ── Getters ─────────────────────────────────────────────────────────

  describe('getters', () => {
    it('isBlockRule should return true for Block type', () => {
      const result = FilterRule.create({
        id: 'r-block',
        domain: 'example.com',
        type: FilterRuleType.Block,
      });

      if (result.ok) {
        expect(result.value.isBlockRule).toBe(true);
        expect(result.value.isAllowRule).toBe(false);
      }
    });

    it('isAllowRule should return true for Allow type', () => {
      const result = FilterRule.create({
        id: 'r-allow',
        domain: 'example.com',
        type: FilterRuleType.Allow,
      });

      if (result.ok) {
        expect(result.value.isAllowRule).toBe(true);
        expect(result.value.isBlockRule).toBe(false);
      }
    });

    it('isCustom should return true when source is "custom"', () => {
      const customResult = FilterRule.create({
        id: 'r-custom',
        domain: 'example.com',
        type: FilterRuleType.Block,
      });
      const sourcedResult = FilterRule.create({
        id: 'r-sourced',
        domain: 'example.org',
        type: FilterRuleType.Block,
        source: 'easylist',
      });

      if (customResult.ok && sourcedResult.ok) {
        expect(customResult.value.isCustom).toBe(true);
        expect(sourcedResult.value.isCustom).toBe(false);
      }
    });
  });
});
