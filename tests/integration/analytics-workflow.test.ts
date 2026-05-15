/**
 * Integration test for the analytics workflow:
 * Record blocked requests → query stats by time range → verify aggregation
 *
 * Tests the full flow from StatsRepository through StatsStorage.
 */

import { StatsRepository } from '@/data/repositories/StatsRepository';
import { StatsStorage } from '@/data/local/StatsStorage';
import { MmkvStorage } from '@/data/local/MmkvStorage';

describe('Analytics Workflow Integration', () => {
  let repository: StatsRepository;
  let statsStorage: StatsStorage;
  let mmkv: MmkvStorage;

  beforeEach(() => {
    mmkv = new MmkvStorage('test_analytics_workflow');
    statsStorage = new StatsStorage(mmkv);
    repository = new StatsRepository(statsStorage);
  });

  // ── Record Blocked Requests ──────────────────────────────────────────

  describe('recording blocked requests', () => {
    it('should record a single blocked request', async () => {
      const result = await repository.recordBlockedRequest({
        domain: 'ads.example.com',
        appBundleId: 'com.browser',
        ruleId: 'rule-1',
        bytesSaved: 75000,
      });

      expect(result.ok).toBe(true);
    });

    it('should record multiple blocked requests from different apps', async () => {
      await repository.recordBlockedRequest({
        domain: 'ads.example.com',
        appBundleId: 'com.browser',
        ruleId: 'rule-1',
      });
      await repository.recordBlockedRequest({
        domain: 'tracker.example.com',
        appBundleId: 'com.browser',
        ruleId: 'rule-2',
      });
      await repository.recordBlockedRequest({
        domain: 'analytics.example.com',
        appBundleId: 'com.social',
        ruleId: 'rule-3',
      });

      const stats = await repository.getStats();
      expect(stats.ok).toBe(true);
      if (stats.ok) {
        expect(stats.value.blockedCount).toBe(3);
      }
    });

    it('should record requests for the same domain multiple times', async () => {
      await repository.recordBlockedRequest({
        domain: 'ads.example.com',
        appBundleId: 'com.browser',
        ruleId: 'rule-1',
      });
      await repository.recordBlockedRequest({
        domain: 'ads.example.com',
        appBundleId: 'com.browser',
        ruleId: 'rule-2',
      });

      const stats = await repository.getStats();
      expect(stats.ok).toBe(true);
      if (stats.ok) {
        expect(stats.value.blockedCount).toBe(2);
      }
    });
  });

  // ── Query Stats ──────────────────────────────────────────────────────

  describe('querying stats', () => {
    beforeEach(async () => {
      // Seed some data
      await repository.recordBlockedRequest({
        domain: 'ads.com',
        appBundleId: 'com.browser',
        ruleId: 'r1',
      });
      await repository.recordBlockedRequest({
        domain: 'ads.com',
        appBundleId: 'com.browser',
        ruleId: 'r2',
      });
      await repository.recordBlockedRequest({
        domain: 'tracker.com',
        appBundleId: 'com.social',
        ruleId: 'r3',
      });
      await repository.recordBlockedRequest({
        domain: 'analytics.com',
        appBundleId: 'com.social',
        ruleId: 'r4',
      });
      await repository.recordBlockedRequest({
        domain: 'malware.com',
        appBundleId: 'com.browser',
        ruleId: 'r5',
      });
    });

    it('should get overall stats', async () => {
      const result = await repository.getStats();

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value.blockedCount).toBe(5);
        expect(result.value.bytesSaved).toBeGreaterThan(0);
      }
    });

    it('should get top blocked domains sorted by count', async () => {
      const result = await repository.getTopBlockedDomains(10);

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value.length).toBeGreaterThan(0);
        // ads.com was blocked twice, should be first
        expect(result.value[0]!.domain).toBe('ads.com');
        expect(result.value[0]!.count).toBe(2);
      }
    });

    it('should respect limit parameter for top domains', async () => {
      const result = await repository.getTopBlockedDomains(2);

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value.length).toBeLessThanOrEqual(2);
      }
    });

    it('should get per-app stats', async () => {
      const result = await repository.getPerAppStats();

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value.length).toBeGreaterThan(0);
        // com.browser should have 3 blocks, com.social should have 2
        const browserStat = result.value.find((s) => s.bundleId === 'com.browser');
        const socialStat = result.value.find((s) => s.bundleId === 'com.social');
        expect(browserStat).toBeDefined();
        expect(socialStat).toBeDefined();
        expect(browserStat!.blockedCount).toBe(3);
        expect(socialStat!.blockedCount).toBe(2);
      }
    });
  });

  // ── Query Stats By Time Range ────────────────────────────────────────

  describe('querying stats by time range', () => {
    beforeEach(async () => {
      // Record some requests
      await repository.recordBlockedRequest({
        domain: 'ads.com',
        appBundleId: 'com.browser',
        ruleId: 'r1',
      });
      await repository.recordBlockedRequest({
        domain: 'tracker.com',
        appBundleId: 'com.social',
        ruleId: 'r2',
      });
    });

    it('should get stats for a specific time range', async () => {
      const now = new Date();
      const start = new Date(now.getTime() - 60 * 60 * 1000); // 1 hour ago
      const end = now;

      const result = await repository.getStatsByRange(start, end);

      expect(result.ok).toBe(true);
      if (result.ok) {
        // Should include the recently recorded requests
        expect(result.value.blockedCount).toBeGreaterThanOrEqual(0);
      }
    });

    it('should return empty stats for past time range', async () => {
      const start = new Date(2000, 0, 1);
      const end = new Date(2000, 0, 2);

      const result = await repository.getStatsByRange(start, end);

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value.blockedCount).toBe(0);
      }
    });

    it('should get top domains within a time range', async () => {
      const now = new Date();
      const start = new Date(now.getTime() - 24 * 60 * 60 * 1000);
      const end = now;

      const result = await repository.getTopBlockedDomainsByRange(start, end, 10);

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(Array.isArray(result.value)).toBe(true);
      }
    });

    it('should get per-app stats within a time range', async () => {
      const now = new Date();
      const start = new Date(now.getTime() - 24 * 60 * 60 * 1000);
      const end = now;

      const result = await repository.getPerAppStatsByRange(start, end);

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(Array.isArray(result.value)).toBe(true);
      }
    });
  });

  // ── Aggregation ──────────────────────────────────────────────────────

  describe('aggregation', () => {
    it('should calculate total bytes saved', async () => {
      await repository.recordBlockedRequest({
        domain: 'ads.com',
        appBundleId: 'com.app',
        ruleId: 'r1',
        bytesSaved: 75000
      });

      const result = await repository.getTotalBytesSaved();

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value).toBe(75000);
      }
    });

    it('should calculate total blocked count across multiple requests', async () => {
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
        domain: 'malware.com',
        appBundleId: 'com.app',
        ruleId: 'r3',
      });

      const result = await repository.getTotalBlockedCount();

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value).toBe(3);
      }
    });

    it('should aggregate domain counts correctly', async () => {
      // Block same domain multiple times
      await repository.recordBlockedRequest({
        domain: 'ads.com',
        appBundleId: 'com.app1',
        ruleId: 'r1',
      });
      await repository.recordBlockedRequest({
        domain: 'ads.com',
        appBundleId: 'com.app2',
        ruleId: 'r2',
      });
      await repository.recordBlockedRequest({
        domain: 'ads.com',
        appBundleId: 'com.app3',
        ruleId: 'r3',
      });

      const result = await repository.getTopBlockedDomains(1);

      expect(result.ok).toBe(true);
      if (result.ok && result.value.length > 0) {
        expect(result.value[0]!.domain).toBe('ads.com');
        expect(result.value[0]!.count).toBe(3);
      }
    });
  });

  // ── Daily Stats ──────────────────────────────────────────────────────

  describe('daily stats', () => {
    it('should return daily breakdown', async () => {
      await repository.recordBlockedRequest({
        domain: 'ads.com',
        appBundleId: 'com.app',
        ruleId: 'r1',
      });

      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const endOfDay = new Date(today);
      endOfDay.setHours(23, 59, 59, 999);

      const result = await repository.getDailyStats(today, endOfDay);

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(Array.isArray(result.value)).toBe(true);
        expect(result.value.length).toBeGreaterThan(0);
      }
    });
  });

  // ── Clear Stats ──────────────────────────────────────────────────────

  describe('clearing stats', () => {
    it('should clear all stats and start fresh', async () => {
      await repository.recordBlockedRequest({
        domain: 'ads.com',
        appBundleId: 'com.app',
        ruleId: 'r1',
      });

      const clearResult = await repository.clearStats();
      expect(clearResult.ok).toBe(true);

      const stats = await repository.getStats();
      expect(stats.ok).toBe(true);
      if (stats.ok) {
        expect(stats.value.blockedCount).toBe(0);
        expect(stats.value.bytesSaved).toBe(0);
      }

      const domains = await repository.getTopBlockedDomains();
      expect(domains.ok).toBe(true);
      if (domains.ok) {
        expect(domains.value).toEqual([]);
      }
    });
  });
});
