import { VpnStats, DomainStat, AppStat } from '@/domain/entities';
import { Result } from '@/domain/types/Result';

/**
 * Repository interface for querying VPN statistics history.
 * Handles persistence and aggregation of blocked request logs.
 */
export interface IStatsRepository {
  /**
   * Get the current statistics snapshot.
   */
  getStats(): Promise<Result<VpnStats>>;

  /**
   * Get statistics for a specific time range.
   * Aggregates all blocked request logs within the range.
   */
  getStatsByRange(start: Date, end: Date): Promise<Result<VpnStats>>;

  /**
   * Get the top N most blocked domains.
   */
  getTopBlockedDomains(limit?: number): Promise<Result<DomainStat[]>>;

  /**
   * Get the top N most blocked domains within a time range.
   */
  getTopBlockedDomainsByRange(
    start: Date,
    end: Date,
    limit?: number,
  ): Promise<Result<DomainStat[]>>;

  /**
   * Get per-app blocking statistics.
   */
  getPerAppStats(): Promise<Result<AppStat[]>>;

  /**
   * Get per-app blocking statistics within a time range.
   */
  getPerAppStatsByRange(start: Date, end: Date): Promise<Result<AppStat[]>>;

  /**
   * Clear all stored statistics.
   */
  clearStats(): Promise<Result<void>>;

  /**
   * Record a blocked request event.
   */
  recordBlockedRequest(props: {
    domain: string;
    appBundleId: string;
    ruleId: string;
    bytesSaved?: number;
  }): Promise<Result<void>>;

  /**
   * Get daily stats breakdown for a time range.
   * Returns one VpnStats per day.
   */
  getDailyStats(start: Date, end: Date): Promise<Result<VpnStats[]>>;

  /**
   * Get the total bytes saved across all time.
   */
  getTotalBytesSaved(): Promise<Result<number>>;

  /**
   * Get the total number of blocked requests.
   */
  getTotalBlockedCount(): Promise<Result<number>>;
}
