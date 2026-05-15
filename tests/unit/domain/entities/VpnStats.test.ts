import { VpnStats } from '@/domain/entities/VpnStats';

describe('VpnStats Entity', () => {
  // ── Factory: create() ────────────────────────────────────────────────

  describe('create()', () => {
    it('should create valid VpnStats with required fields', () => {
      const result = VpnStats.create({
        blockedCount: 100,
        totalRequests: 500,
        bytesSaved: 1024000,
        activeConnections: 5,
      });

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value.blockedCount).toBe(100);
        expect(result.value.totalRequests).toBe(500);
        expect(result.value.bytesSaved).toBe(1024000);
        expect(result.value.activeConnections).toBe(5);
        expect(result.value.blockedPerSecond).toBe(0);
        expect(result.value.topBlockedDomains).toEqual([]);
        expect(result.value.perAppBreakdown).toEqual([]);
      }
    });

    it('should create VpnStats with all optional fields', () => {
      const result = VpnStats.create({
        blockedCount: 50,
        totalRequests: 200,
        bytesSaved: 500000,
        activeConnections: 3,
        blockedPerSecond: 2.5,
        topBlockedDomains: [{ domain: 'ads.com', count: 30, bytesSaved: 300000 }],
        perAppBreakdown: [
          { bundleId: 'com.app', appName: 'App', blockedCount: 10, bytesSaved: 100000 },
        ],
      });

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value.blockedPerSecond).toBe(2.5);
        expect(result.value.topBlockedDomains).toHaveLength(1);
        expect(result.value.perAppBreakdown).toHaveLength(1);
      }
    });

    it('should fail when blockedCount is negative', () => {
      const result = VpnStats.create({
        blockedCount: -1,
        totalRequests: 0,
        bytesSaved: 0,
        activeConnections: 0,
      });

      expect(result.ok).toBe(false);
    });

    it('should fail when totalRequests is negative', () => {
      const result = VpnStats.create({
        blockedCount: 0,
        totalRequests: -5,
        bytesSaved: 0,
        activeConnections: 0,
      });

      expect(result.ok).toBe(false);
    });

    it('should fail when bytesSaved is negative', () => {
      const result = VpnStats.create({
        blockedCount: 0,
        totalRequests: 0,
        bytesSaved: -100,
        activeConnections: 0,
      });

      expect(result.ok).toBe(false);
    });

    it('should allow zero values', () => {
      const result = VpnStats.create({
        blockedCount: 0,
        totalRequests: 0,
        bytesSaved: 0,
        activeConnections: 0,
      });

      expect(result.ok).toBe(true);
    });
  });

  // ── Empty State ──────────────────────────────────────────────────────

  describe('empty', () => {
    it('should have all zero values', () => {
      expect(VpnStats.empty.blockedCount).toBe(0);
      expect(VpnStats.empty.totalRequests).toBe(0);
      expect(VpnStats.empty.bytesSaved).toBe(0);
      expect(VpnStats.empty.activeConnections).toBe(0);
      expect(VpnStats.empty.blockedPerSecond).toBe(0);
      expect(VpnStats.empty.topBlockedDomains).toEqual([]);
      expect(VpnStats.empty.perAppBreakdown).toEqual([]);
    });
  });

  // ── Computed Getters ────────────────────────────────────────────────

  describe('computed getters', () => {
    describe('blockRate', () => {
      it('should return 0 when totalRequests is 0', () => {
        const result = VpnStats.create({
          blockedCount: 0,
          totalRequests: 0,
          bytesSaved: 0,
          activeConnections: 0,
        });

        if (result.ok) {
          expect(result.value.blockRate).toBe(0);
        }
      });

      it('should calculate block rate as percentage', () => {
        const result = VpnStats.create({
          blockedCount: 50,
          totalRequests: 100,
          bytesSaved: 0,
          activeConnections: 0,
        });

        if (result.ok) {
          expect(result.value.blockRate).toBe(50);
        }
      });

      it('should round to 2 decimal places', () => {
        const result = VpnStats.create({
          blockedCount: 1,
          totalRequests: 3,
          bytesSaved: 0,
          activeConnections: 0,
        });

        if (result.ok) {
          expect(result.value.blockRate).toBe(33.33);
        }
      });
    });

    describe('bytesSavedFormatted', () => {
      it('should format 0 bytes', () => {
        const result = VpnStats.create({
          blockedCount: 0,
          totalRequests: 0,
          bytesSaved: 0,
          activeConnections: 0,
        });

        if (result.ok) {
          expect(result.value.bytesSavedFormatted).toBe('0 B');
        }
      });

      it('should format KB', () => {
        const result = VpnStats.create({
          blockedCount: 0,
          totalRequests: 0,
          bytesSaved: 1024,
          activeConnections: 0,
        });

        if (result.ok) {
          expect(result.value.bytesSavedFormatted).toBe('1.0 KB');
        }
      });

      it('should format MB', () => {
        const result = VpnStats.create({
          blockedCount: 0,
          totalRequests: 0,
          bytesSaved: 1024 * 1024,
          activeConnections: 0,
        });

        if (result.ok) {
          expect(result.value.bytesSavedFormatted).toBe('1.0 MB');
        }
      });
    });
  });

  // ── Immutability ────────────────────────────────────────────────────

  describe('immutability', () => {
    it('should be frozen after creation', () => {
      const result = VpnStats.create({
        blockedCount: 10,
        totalRequests: 100,
        bytesSaved: 500,
        activeConnections: 2,
      });

      if (result.ok) {
        expect(Object.isFrozen(result.value)).toBe(true);
      }
    });
  });

  // ── merge() ─────────────────────────────────────────────────────────

  describe('merge()', () => {
    it('should add blocked counts from both stats', () => {
      const a = VpnStats.reconstitute({
        blockedCount: 10,
        totalRequests: 50,
        bytesSaved: 1000,
        activeConnections: 2,
        blockedPerSecond: 1,
        topBlockedDomains: [],
        perAppBreakdown: [],
      });
      const b = VpnStats.reconstitute({
        blockedCount: 20,
        totalRequests: 100,
        bytesSaved: 2000,
        activeConnections: 3,
        blockedPerSecond: 2,
        topBlockedDomains: [],
        perAppBreakdown: [],
      });

      const merged = a.merge(b);
      expect(merged.blockedCount).toBe(30);
      expect(merged.totalRequests).toBe(150);
      expect(merged.bytesSaved).toBe(3000);
      expect(merged.blockedPerSecond).toBe(3);
    });

    it('should take max of activeConnections', () => {
      const a = VpnStats.reconstitute({
        blockedCount: 0,
        totalRequests: 0,
        bytesSaved: 0,
        activeConnections: 5,
        blockedPerSecond: 0,
        topBlockedDomains: [],
        perAppBreakdown: [],
      });
      const b = VpnStats.reconstitute({
        blockedCount: 0,
        totalRequests: 0,
        bytesSaved: 0,
        activeConnections: 3,
        blockedPerSecond: 0,
        topBlockedDomains: [],
        perAppBreakdown: [],
      });

      const merged = a.merge(b);
      expect(merged.activeConnections).toBe(5);
    });

    it('should merge and deduplicate top domains', () => {
      const a = VpnStats.reconstitute({
        blockedCount: 0,
        totalRequests: 0,
        bytesSaved: 0,
        activeConnections: 0,
        blockedPerSecond: 0,
        topBlockedDomains: [{ domain: 'ads.com', count: 10, bytesSaved: 500 }],
        perAppBreakdown: [],
      });
      const b = VpnStats.reconstitute({
        blockedCount: 0,
        totalRequests: 0,
        bytesSaved: 0,
        activeConnections: 0,
        blockedPerSecond: 0,
        topBlockedDomains: [{ domain: 'ads.com', count: 5, bytesSaved: 200 }],
        perAppBreakdown: [],
      });

      const merged = a.merge(b);
      expect(merged.topBlockedDomains).toHaveLength(1);
      expect(merged.topBlockedDomains[0]!.count).toBe(15);
      expect(merged.topBlockedDomains[0]!.bytesSaved).toBe(700);
    });
  });

  // ── formatBytes() ──────────────────────────────────────────────────

  describe('formatBytes()', () => {
    it('should format 0 bytes', () => {
      expect(VpnStats.formatBytes(0)).toBe('0 B');
    });

    it('should format bytes', () => {
      expect(VpnStats.formatBytes(500)).toBe('500 B');
    });

    it('should format KB', () => {
      expect(VpnStats.formatBytes(1500)).toBe('1.5 KB');
    });

    it('should format GB', () => {
      expect(VpnStats.formatBytes(1024 * 1024 * 1024)).toBe('1.0 GB');
    });
  });
});
