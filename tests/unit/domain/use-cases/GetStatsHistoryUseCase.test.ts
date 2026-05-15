import {
  GetStatsHistoryUseCase,
} from '@/domain/use-cases/GetStatsHistoryUseCase';
import { VpnStats, DomainStat, AppStat } from '@/domain/entities/VpnStats';
import { StatsTimeRange } from '@/domain/types/enums';
import { ok, err, StorageError, Result } from '@/domain/types/Result';
import { IStatsRepository } from '@/domain/repositories/IStatsRepository';

/**
 * Mock implementation of IStatsRepository for GetStatsHistoryUseCase tests.
 */
class MockStatsRepository implements IStatsRepository {
  private _statsByRange: VpnStats = VpnStats.empty;
  private _dailyStats: VpnStats[] = [];
  private _topDomains: DomainStat[] = [];
  private _perAppStats: AppStat[] = [];
  private _shouldFail = false;

  setStatsByRange(stats: VpnStats): void {
    this._statsByRange = stats;
  }

  setDailyStats(stats: VpnStats[]): void {
    this._dailyStats = stats;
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
    return ok(VpnStats.empty);
  }

  async getStatsByRange(start: Date, end: Date): Promise<Result<VpnStats>> {
    if (this._shouldFail) return err(new StorageError('Stats range error'));
    return ok(this._statsByRange);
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
    if (this._shouldFail) return err(new StorageError('Daily stats error'));
    return ok(this._dailyStats);
  }

  async getTotalBytesSaved(): Promise<Result<number>> {
    return ok(0);
  }

  async getTotalBlockedCount(): Promise<Result<number>> {
    return ok(0);
  }
}

describe('GetStatsHistoryUseCase', () => {
  let useCase: GetStatsHistoryUseCase;
  let mockRepo: MockStatsRepository;

  beforeEach(() => {
    mockRepo = new MockStatsRepository();
    useCase = new GetStatsHistoryUseCase(mockRepo as any);
  });

  // ── Happy Path ───────────────────────────────────────────────────────

  describe('successful stats history', () => {
    it('should return stats history for last 24 hours', async () => {
      const statsResult = VpnStats.create({
        blockedCount: 100,
        totalRequests: 500,
        bytesSaved: 10000,
        activeConnections: 0,
      });
      if (statsResult.ok) {
        mockRepo.setStatsByRange(statsResult.value);
      }

      const result = await useCase.execute({
        timeRange: StatsTimeRange.Last24Hours,
      });

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value.summary.blockedCount).toBe(100);
        expect(result.value.timeRange).toBe(StatsTimeRange.Last24Hours);
        expect(result.value.start).toBeInstanceOf(Date);
        expect(result.value.end).toBeInstanceOf(Date);
      }
    });

    it('should return stats history for last 7 days', async () => {
      const statsResult = VpnStats.create({
        blockedCount: 500,
        totalRequests: 2000,
        bytesSaved: 50000,
        activeConnections: 0,
      });
      if (statsResult.ok) {
        mockRepo.setStatsByRange(statsResult.value);
      }

      const result = await useCase.execute({
        timeRange: StatsTimeRange.Last7Days,
      });

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value.summary.blockedCount).toBe(500);
      }
    });

    it('should include daily breakdown', async () => {
      const day1Result = VpnStats.create({
        blockedCount: 10,
        totalRequests: 50,
        bytesSaved: 1000,
        activeConnections: 0,
      });
      const day2Result = VpnStats.create({
        blockedCount: 20,
        totalRequests: 100,
        bytesSaved: 2000,
        activeConnections: 0,
      });
      if (day1Result.ok && day2Result.ok) {
        mockRepo.setDailyStats([day1Result.value, day2Result.value]);
      }

      const result = await useCase.execute({
        timeRange: StatsTimeRange.Last7Days,
      });

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value.dailyBreakdown).toHaveLength(2);
      }
    });

    it('should enrich summary with top domains and per-app stats', async () => {
      mockRepo.setTopDomains([{ domain: 'ads.com', count: 50, bytesSaved: 5000 }]);
      mockRepo.setPerAppStats([
        { bundleId: 'com.app', appName: 'App', blockedCount: 10, bytesSaved: 1000 },
      ]);

      const result = await useCase.execute({
        timeRange: StatsTimeRange.Last24Hours,
      });

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value.summary.topBlockedDomains).toHaveLength(1);
        expect(result.value.summary.perAppBreakdown).toHaveLength(1);
      }
    });

    it('should handle custom time range', async () => {
      const customStart = new Date('2024-01-01');
      const customEnd = new Date('2024-01-31');

      const result = await useCase.execute({
        timeRange: StatsTimeRange.AllTime,
        customStart,
        customEnd,
      });

      expect(result.ok).toBe(true);
    });

    it('should handle all time range', async () => {
      const result = await useCase.execute({
        timeRange: StatsTimeRange.AllTime,
      });

      expect(result.ok).toBe(true);
      if (result.ok) {
        // AllTime should start from epoch (roughly 0)
        expect(result.value.start.getTime()).toBeLessThan(86400000); 
      }
    });
  });

  // ── Error Cases ──────────────────────────────────────────────────────

  describe('error handling', () => {
    it('should return error when getStatsByRange fails', async () => {
      mockRepo.setShouldFail(true);

      const result = await useCase.execute({
        timeRange: StatsTimeRange.Last24Hours,
      });

      expect(result.ok).toBe(false);
    });

    it('should handle empty daily breakdown gracefully', async () => {
      const statsResult = VpnStats.create({
        blockedCount: 0,
        totalRequests: 0,
        bytesSaved: 0,
        activeConnections: 0,
      });
      if (statsResult.ok) {
        mockRepo.setStatsByRange(statsResult.value);
      }
      mockRepo.setDailyStats([]);

      const result = await useCase.execute({
        timeRange: StatsTimeRange.Last7Days,
      });

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value.dailyBreakdown).toEqual([]);
      }
    });
  });
});
