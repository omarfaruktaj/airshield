import { StatsRepository } from '@/data/repositories/StatsRepository';
import { StatsStorage } from '@/data/local/StatsStorage';
import { MmkvStorage } from '@/data/local/MmkvStorage';

describe('StatsRepository', () => {
  let repository: StatsRepository;
  let statsMmkv: MmkvStorage;
  let statsStorage: StatsStorage;

  beforeEach(() => {
    statsMmkv = new MmkvStorage('test_stats_repo');
    statsStorage = new StatsStorage(statsMmkv);
    repository = new StatsRepository(statsStorage);
  });

  afterEach(() => {
    statsMmkv.clear();
  });

  // ── Get Stats ────────────────────────────────────────────────────────

  describe('getStats()', () => {
    it('should return empty stats when no data recorded', async () => {
      const result = await repository.getStats();

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value.blockedCount).toBe(0);
        expect(result.value.bytesSaved).toBe(0);
      }
    });

    it('should return stats after recording requests', async () => {
      await repository.recordBlockedRequest({
        domain: 'ads.example.com',
        appBundleId: 'com.app',
        ruleId: 'rule-1',
      });

      const result = await repository.getStats();

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value.blockedCount).toBe(1);
        expect(result.value.bytesSaved).toBeGreaterThan(0);
      }
    });
  });

  // ── Record Blocked Request ───────────────────────────────────────────

  describe('recordBlockedRequest()', () => {
    it('should record a blocked request', async () => {
      const result = await repository.recordBlockedRequest({
        domain: 'ads.example.com',
        appBundleId: 'com.app',
        ruleId: 'rule-1',
        bytesSaved: 75000,
      });

      expect(result.ok).toBe(true);
    });

    it('should record multiple blocked requests', async () => {
      await repository.recordBlockedRequest({
        domain: 'ads.com',
        appBundleId: 'com.app',
        ruleId: 'r1',
      });
      await repository.recordBlockedRequest({
        domain: 'tracker.com',
        appBundleId: 'com.app',
        ruleId: 'r2',
      });
      await repository.recordBlockedRequest({
        domain: 'ads.com',
        appBundleId: 'com.other',
        ruleId: 'r3',
      });

      const stats = await repository.getStats();
      if (stats.ok) {
        expect(stats.value.blockedCount).toBe(3);
      }
    });
  });

  // ── Get Top Blocked Domains ──────────────────────────────────────────

  describe('getTopBlockedDomains()', () => {
    it('should return top domains sorted by count', async () => {
      await repository.recordBlockedRequest({
        domain: 'ads.com',
        appBundleId: 'com.app',
        ruleId: 'r1',
      });
      await repository.recordBlockedRequest({
        domain: 'ads.com',
        appBundleId: 'com.app',
        ruleId: 'r2',
      });
      await repository.recordBlockedRequest({
        domain: 'tracker.com',
        appBundleId: 'com.app',
        ruleId: 'r3',
      });

      const result = await repository.getTopBlockedDomains(10);

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value.length).toBeGreaterThan(0);
        expect(result.value[0]!.domain).toBe('ads.com');
        expect(result.value[0]!.count).toBe(2);
      }
    });

    it('should respect limit parameter', async () => {
      await repository.recordBlockedRequest({
        domain: 'a.com',
        appBundleId: 'com.app',
        ruleId: 'r1',
      });
      await repository.recordBlockedRequest({
        domain: 'b.com',
        appBundleId: 'com.app',
        ruleId: 'r2',
      });
      await repository.recordBlockedRequest({
        domain: 'c.com',
        appBundleId: 'com.app',
        ruleId: 'r3',
      });

      const result = await repository.getTopBlockedDomains(2);

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value.length).toBeLessThanOrEqual(2);
      }
    });
  });

  // ── Get Per App Stats ────────────────────────────────────────────────

  describe('getPerAppStats()', () => {
    it('should return per-app blocking stats', async () => {
      await repository.recordBlockedRequest({
        domain: 'ads.com',
        appBundleId: 'com.app1',
        ruleId: 'r1',
      });
      await repository.recordBlockedRequest({
        domain: 'ads.com',
        appBundleId: 'com.app1',
        ruleId: 'r2',
      });
      await repository.recordBlockedRequest({
        domain: 'ads.com',
        appBundleId: 'com.app2',
        ruleId: 'r3',
      });

      const result = await repository.getPerAppStats();

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value.length).toBeGreaterThan(0);
      }
    });
  });

  // ── Clear Stats ──────────────────────────────────────────────────────

  describe('clearStats()', () => {
    it('should clear all recorded stats', async () => {
      await repository.recordBlockedRequest({
        domain: 'ads.com',
        appBundleId: 'com.app',
        ruleId: 'r1',
      });

      const clearResult = await repository.clearStats();
      expect(clearResult.ok).toBe(true);

      const stats = await repository.getStats();
      if (stats.ok) {
        expect(stats.value.blockedCount).toBe(0);
      }
    });
  });

  // ── Get Stats By Range ───────────────────────────────────────────────

  describe('getStatsByRange()', () => {
    it('should return stats for a time range', async () => {
      await repository.recordBlockedRequest({
        domain: 'ads.com',
        appBundleId: 'com.app',
        ruleId: 'r1',
      });

      const start = new Date(Date.now() - 24 * 60 * 60 * 1000);
      const end = new Date();

      const result = await repository.getStatsByRange(start, end);

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value.blockedCount).toBeGreaterThanOrEqual(0);
      }
    });
  });

  // ── Get Daily Stats ──────────────────────────────────────────────────

  describe('getDailyStats()', () => {
    it('should return daily breakdown', async () => {
      await repository.recordBlockedRequest({
        domain: 'ads.com',
        appBundleId: 'com.app',
        ruleId: 'r1',
      });

      const start = new Date();
      start.setHours(0, 0, 0, 0);
      const end = new Date();
      end.setHours(23, 59, 59, 999);

      const result = await repository.getDailyStats(start, end);

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(Array.isArray(result.value)).toBe(true);
      }
    });
  });

  // ── Get Total Bytes Saved ────────────────────────────────────────────

  describe('getTotalBytesSaved()', () => {
    it('should return total bytes saved', async () => {
      await repository.recordBlockedRequest({
        domain: 'ads.com',
        appBundleId: 'com.app',
        ruleId: 'r1',
      });

      const result = await repository.getTotalBytesSaved();

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value).toBeGreaterThan(0);
      }
    });
  });

  // ── Get Total Blocked Count ──────────────────────────────────────────

  describe('getTotalBlockedCount()', () => {
    it('should return total blocked count', async () => {
      await repository.recordBlockedRequest({
        domain: 'ads.com',
        appBundleId: 'com.app',
        ruleId: 'r1',
      });
      await repository.recordBlockedRequest({
        domain: 'tracker.com',
        appBundleId: 'com.app',
        ruleId: 'r2',
      });

      const result = await repository.getTotalBlockedCount();

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value).toBe(2);
      }
    });
  });
});
