import { IStatsRepository } from '@/domain/repositories/IStatsRepository';
import { VpnStats, DomainStat, AppStat } from '@/domain/entities/VpnStats';
import { StatsTimeRange } from '@/domain/types/enums';
import { Result, ok, err, ValidationError } from '@/domain/types/Result';

/**
 * Input parameters for GetStatsHistoryUseCase.
 */
export interface GetStatsHistoryParams {
  timeRange: StatsTimeRange;
  customStart?: Date;
  customEnd?: Date;
}

/**
 * Aggregated stats history with daily breakdown.
 */
export interface StatsHistory {
  summary: VpnStats;
  dailyBreakdown: VpnStats[];
  timeRange: StatsTimeRange;
  start: Date;
  end: Date;
}

/**
 * Use case for getting statistics history over a time range.
 * Provides aggregation and daily breakdown for chart visualization.
 */
export class GetStatsHistoryUseCase {
  constructor(private readonly statsRepository: IStatsRepository) {}

  async execute(params: GetStatsHistoryParams): Promise<Result<StatsHistory>> {
    const { start, end } = this.resolveTimeRange(params);

    // Get aggregated stats for the range
    const statsResult = await this.statsRepository.getStatsByRange(start, end);
    if (!statsResult.ok) {
      return err(statsResult.error);
    }

    // Get daily breakdown
    const dailyResult = await this.statsRepository.getDailyStats(start, end);
    const dailyBreakdown = dailyResult.ok ? dailyResult.value : [];

    // Enrich summary with top domains and per-app stats for the range
    const topDomainsResult = await this.statsRepository.getTopBlockedDomainsByRange(start, end, 10);
    const perAppResult = await this.statsRepository.getPerAppStatsByRange(start, end);

    const summary = VpnStats.reconstitute({
      ...statsResult.value,
      topBlockedDomains: topDomainsResult.ok ? topDomainsResult.value : [],
      perAppBreakdown: perAppResult.ok ? perAppResult.value : [],
    });

    return ok({
      summary,
      dailyBreakdown,
      timeRange: params.timeRange,
      start,
      end,
    });
  }

  /**
   * Resolve the time range parameters to concrete start/end dates.
   */
  private resolveTimeRange(params: GetStatsHistoryParams): { start: Date; end: Date } {
    const now = new Date();
    let start: Date;
    let end = now;

    switch (params.timeRange) {
      case StatsTimeRange.LastHour:
        start = new Date(now.getTime() - 60 * 60 * 1000);
        break;
      case StatsTimeRange.Last24Hours:
        start = new Date(now.getTime() - 24 * 60 * 60 * 1000);
        break;
      case StatsTimeRange.Last7Days:
        start = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
        break;
      case StatsTimeRange.Last30Days:
        start = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
        break;
      case StatsTimeRange.AllTime:
        start = new Date(0); // Epoch
        break;
      default:
        if (params.customStart && params.customEnd) {
          start = params.customStart;
          end = params.customEnd;
        } else {
          start = new Date(now.getTime() - 24 * 60 * 60 * 1000);
        }
    }

    return { start, end };
  }
}
