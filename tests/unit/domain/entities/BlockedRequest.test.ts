import { BlockedRequest } from '@/domain/entities/BlockedRequest';

describe('BlockedRequest Entity', () => {
  // ── Factory: create() ────────────────────────────────────────────────

  describe('create()', () => {
    it('should create a valid BlockedRequest with required fields', () => {
      const result = BlockedRequest.create({
        id: 'br-1',
        domain: 'ads.example.com',
        appBundleId: 'com.example.app',
        ruleId: 'rule-1',
      });

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value.id).toBe('br-1');
        expect(result.value.domain).toBe('ads.example.com');
        expect(result.value.appBundleId).toBe('com.example.app');
        expect(result.value.ruleId).toBe('rule-1');
        expect(result.value.timestamp).toBeInstanceOf(Date);
        expect(result.value.bytesSaved).toBe(0);
      }
    });

    it('should create a BlockedRequest with all optional fields', () => {
      const timestamp = new Date('2024-06-15T10:30:00Z');
      const result = BlockedRequest.create({
        id: 'br-2',
        domain: 'tracker.example.com',
        appBundleId: 'com.app',
        timestamp,
        ruleId: 'rule-2',
        bytesSaved: 75000,
      });

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value.timestamp).toBe(timestamp);
        expect(result.value.bytesSaved).toBe(75000);
      }
    });

    it('should default timestamp to current time', () => {
      const before = new Date();
      const result = BlockedRequest.create({
        id: 'br-3',
        domain: 'ads.com',
        appBundleId: 'com.app',
        ruleId: 'rule-3',
      });
      const after = new Date();

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value.timestamp.getTime()).toBeGreaterThanOrEqual(before.getTime());
        expect(result.value.timestamp.getTime()).toBeLessThanOrEqual(after.getTime());
      }
    });

    it('should default bytesSaved to 0', () => {
      const result = BlockedRequest.create({
        id: 'br-4',
        domain: 'ads.com',
        appBundleId: 'com.app',
        ruleId: 'rule-4',
      });

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value.bytesSaved).toBe(0);
      }
    });

    it('should normalize domain to lowercase and trim', () => {
      const result = BlockedRequest.create({
        id: 'br-5',
        domain: '  ADS.EXAMPLE.COM  ',
        appBundleId: 'com.app',
        ruleId: 'rule-5',
      });

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value.domain).toBe('ads.example.com');
      }
    });

    it('should fail when domain is empty', () => {
      const result = BlockedRequest.create({
        id: 'br-err',
        domain: '',
        appBundleId: 'com.app',
        ruleId: 'rule-err',
      });

      expect(result.ok).toBe(false);
    });

    it('should fail when domain is whitespace only', () => {
      const result = BlockedRequest.create({
        id: 'br-err2',
        domain: '   ',
        appBundleId: 'com.app',
        ruleId: 'rule-err2',
      });

      expect(result.ok).toBe(false);
    });
  });

  // ── Factory: reconstitute() ─────────────────────────────────────────

  describe('reconstitute()', () => {
    it('should restore from persistence without validation', () => {
      const date = new Date('2024-03-01');
      const request = BlockedRequest.reconstitute({
        id: 'r-1',
        domain: 'UPPERCASE.COM', // reconstitute does NOT normalize
        appBundleId: 'com.app',
        timestamp: date,
        ruleId: 'rule-x',
        bytesSaved: 100,
      });

      expect(request.id).toBe('r-1');
      expect(request.domain).toBe('UPPERCASE.COM');
      expect(request.bytesSaved).toBe(100);
    });
  });

  // ── Immutability ────────────────────────────────────────────────────

  describe('immutability', () => {
    it('should be frozen after creation', () => {
      const result = BlockedRequest.create({
        id: 'br-imm',
        domain: 'ads.com',
        appBundleId: 'com.app',
        ruleId: 'rule-imm',
      });

      if (result.ok) {
        expect(Object.isFrozen(result.value)).toBe(true);
      }
    });
  });

  // ── isFromApp() ────────────────────────────────────────────────────

  describe('isFromApp()', () => {
    it('should return true when bundle IDs match', () => {
      const result = BlockedRequest.create({
        id: 'br-app',
        domain: 'ads.com',
        appBundleId: 'com.example.app',
        ruleId: 'rule-app',
      });

      if (result.ok) {
        expect(result.value.isFromApp('com.example.app')).toBe(true);
      }
    });

    it('should return false when bundle IDs do not match', () => {
      const result = BlockedRequest.create({
        id: 'br-app2',
        domain: 'ads.com',
        appBundleId: 'com.example.app',
        ruleId: 'rule-app2',
      });

      if (result.ok) {
        expect(result.value.isFromApp('com.other.app')).toBe(false);
      }
    });
  });

  // ── isInRange() ────────────────────────────────────────────────────

  describe('isInRange()', () => {
    it('should return true when timestamp is within range', () => {
      const ts = new Date('2024-06-15T12:00:00Z');
      const result = BlockedRequest.create({
        id: 'br-range',
        domain: 'ads.com',
        appBundleId: 'com.app',
        timestamp: ts,
        ruleId: 'rule-range',
      });

      if (result.ok) {
        const start = new Date('2024-06-15T00:00:00Z');
        const end = new Date('2024-06-15T23:59:59Z');
        expect(result.value.isInRange(start, end)).toBe(true);
      }
    });

    it('should return false when timestamp is before range', () => {
      const ts = new Date('2024-06-14T12:00:00Z');
      const result = BlockedRequest.create({
        id: 'br-range2',
        domain: 'ads.com',
        appBundleId: 'com.app',
        timestamp: ts,
        ruleId: 'rule-range2',
      });

      if (result.ok) {
        const start = new Date('2024-06-15T00:00:00Z');
        const end = new Date('2024-06-15T23:59:59Z');
        expect(result.value.isInRange(start, end)).toBe(false);
      }
    });

    it('should return false when timestamp is after range', () => {
      const ts = new Date('2024-06-16T12:00:00Z');
      const result = BlockedRequest.create({
        id: 'br-range3',
        domain: 'ads.com',
        appBundleId: 'com.app',
        timestamp: ts,
        ruleId: 'rule-range3',
      });

      if (result.ok) {
        const start = new Date('2024-06-15T00:00:00Z');
        const end = new Date('2024-06-15T23:59:59Z');
        expect(result.value.isInRange(start, end)).toBe(false);
      }
    });

    it('should return true at exact boundary timestamps', () => {
      const ts = new Date('2024-06-15T00:00:00Z');
      const result = BlockedRequest.create({
        id: 'br-boundary',
        domain: 'ads.com',
        appBundleId: 'com.app',
        timestamp: ts,
        ruleId: 'rule-boundary',
      });

      if (result.ok) {
        const start = new Date('2024-06-15T00:00:00Z');
        const end = new Date('2024-06-15T23:59:59Z');
        expect(result.value.isInRange(start, end)).toBe(true);
      }
    });
  });

  // ── Static Constants ────────────────────────────────────────────────

  describe('static constants', () => {
    it('should have AVERAGE_AD_SIZE_BYTES constant', () => {
      expect(BlockedRequest.AVERAGE_AD_SIZE_BYTES).toBe(75_000);
    });
  });
});
