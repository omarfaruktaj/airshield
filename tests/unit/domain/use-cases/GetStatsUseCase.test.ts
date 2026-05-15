import { GetStatsUseCase } from '@/domain/use-cases/GetStatsUseCase';
import { VpnStats } from '@/domain/entities/VpnStats';
import { ok, err, StorageError } from '@/domain/types/Result';
import { MockVpnRepository } from '../repositories/mocks/MockVpnRepository';
import { IStatsRepository } from '@/domain/repositories/IStatsRepository';
import { DomainStat, AppStat } from '@/domain/entities/VpnStats';
import { Result } from '@/domain/types/Result';

/**
 * Mock implementation of IStatsRepository for GetStatsUseCase tests.
 */
class MockStatsRepository implements IStatsRepository {
  private _stats: VpnStats | null = null;
  private _topDomains: DomainStat[] = [];
  private _perAppStats: AppStat[] = [];
  private _shouldFail = false;

  setStats(stats: VpnStats): void {
    this._stats = stats;
  }

  setTopDomains(domains: DomainStat[]): void {
    this._topDomains = domains;
  }

  setPerAppStats(stats: AppStat[]): void {
    this._perAppStats = stats;
  }

  setShouldFail(value: boolean): void {
    this._shouldFail = value;
  }

  async getStats(): Promise<Result<VpnStats>> {
    if (this._shouldFail) return err(new StorageError('Stats error'));
    if (this._stats) return ok(this._stats);
    return ok(VpnStats.empty);
  }

  async getStatsByRange(start: Date, end: Date): Promise<Result<VpnStats>> {
    if (this._shouldFail) return err(new StorageError('Stats error'));
    return ok(VpnStats.empty);
  }

  async getTopBlockedDomains(limit?: number): Promise<Result<DomainStat[]>> {
    return ok(this._topDomains);
  }

  async getTopBlockedDomainsByRange(
    start: Date,
    end: Date,
    limit?: number,
  ): Promise<Result<DomainStat[]>> {
    return ok(this._topDomains);
  }

  async getPerAppStats(): Promise<Result<AppStat[]>> {
    return ok(this._perAppStats);
  }

  async getPerAppStatsByRange(start: Date, end: Date): Promise<Result<AppStat[]>> {
    return ok(this._perAppStats);
  }

  async clearStats(): Promise<Result<void>> {
    this._stats = null;
    return ok(undefined);
  }

  async recordBlockedRequest(props: {
    domain: string;
    appBundleId: string;
    ruleId: string;
    bytesSaved?: number;
  }): Promise<Result<void>> {
    return ok(undefined);
  }

  async getDailyStats(start: Date, end: Date): Promise<Result<VpnStats[]>> {
    return ok([]);
  }

  async getTotalBytesSaved(): Promise<Result<number>> {
    return ok(0);
  }

  async getTotalBlockedCount(): Promise<Result<number>> {
    return ok(0);
  }
}

describe('GetStatsUseCase', () => {
  let useCase: GetStatsUseCase;
  let mockStatsRepo: MockStatsRepository;
  let mockVpnRepo: MockVpnRepository;

  beforeEach(() => {
    mockStatsRepo = new MockStatsRepository();
    mockVpnRepo = new MockVpnRepository();
    useCase = new GetStatsUseCase(mockStatsRepo as any, mockVpnRepo);
  });

  // ── VPN Active ───────────────────────────────────────────────────────

  describe('when VPN is active', () => {
    it('should return enriched stats from VPN repository', async () => {
      mockVpnRepo.setActive(true);
      mockStatsRepo.setTopDomains([{ domain: 'ads.com', count: 10, bytesSaved: 5000 }]);
      mockStatsRepo.setPerAppStats([
        { bundleId: 'com.app', appName: 'App', blockedCount: 5, bytesSaved: 2500 },
      ]);

      const result = await useCase.execute();

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value.blockedCount).toBe(42); // MockVpnRepo returns 42
        expect(result.value.topBlockedDomains).toHaveLength(1);
        expect(result.value.perAppBreakdown).toHaveLength(1);
      }
    });

    it('should fall back to persisted stats when VPN stats fail', async () => {
      mockVpnRepo.setActive(true);
      // Override getStats to fail
      mockVpnRepo.getStats = async () => err(new StorageError('VPN stats error'));

      const persistedStatsResult = VpnStats.create({
        blockedCount: 100,
        totalRequests: 500,
        bytesSaved: 10000,
        activeConnections: 0,
      });
      if (persistedStatsResult.ok) {
        mockStatsRepo.setStats(persistedStatsResult.value);
      }

      const result = await useCase.execute();

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value.blockedCount).toBe(100);
      }
    });
  });

  // ── VPN Inactive ─────────────────────────────────────────────────────

  describe('when VPN is inactive', () => {
    it('should return persisted stats', async () => {
      mockVpnRepo.setActive(false);
      const statsResult = VpnStats.create({
        blockedCount: 200,
        totalRequests: 1000,
        bytesSaved: 20000,
        activeConnections: 0,
      });
      if (statsResult.ok) {
        mockStatsRepo.setStats(statsResult.value);
      }

      const result = await useCase.execute();

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value.blockedCount).toBe(200);
      }
    });

    it('should return empty stats when no persisted stats exist', async () => {
      mockVpnRepo.setActive(false);

      const result = await useCase.execute();

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value.blockedCount).toBe(0);
      }
    });

    it('should return empty stats when persisted stats fail', async () => {
      mockVpnRepo.setActive(false);
      mockStatsRepo.setShouldFail(true);

      const result = await useCase.execute();

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value.blockedCount).toBe(0);
      }
    });
  });
});
