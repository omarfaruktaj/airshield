import { stringifyError } from '@/shared/helpers/ErrorUtils';
import { ok, err, Result, StorageError } from '@/domain/types/Result';
import type { IStatsRepository } from '@/domain/repositories';
import { VpnStats, BlockedRequest, DomainStat, AppStat } from '@/domain/entities';
import { StatsStorage } from '@/data/local/StatsStorage';

/**
 * StatsRepository implementation using StatsStorage.
 * Provides time-series queries, aggregations, and top domains.
 */
export class StatsRepository implements IStatsRepository {
  private storage: StatsStorage;

  constructor(storage?: StatsStorage) {
    this.storage = storage ?? new StatsStorage();
  }

  async getStats(): Promise<Result<VpnStats>> {
    try {
      const topDomains = this.storage.getTopDomains(10);
      const perAppStats = this.storage.getPerAppStats(10);
      const totalBlocked = this.storage.getTotalBlockedCount();
      const totalAllowed = this.storage.getAllowedCount();
      const totalBytesSaved = this.storage.getTotalBytesSaved();

      const statsResult = VpnStats.create({
        blockedCount: totalBlocked,
        totalRequests: totalBlocked + totalAllowed,
        bytesSaved: totalBytesSaved,
        activeConnections: 0,
        blockedPerSecond: 0,
        topBlockedDomains: topDomains,
        perAppBreakdown: perAppStats,
      });

      if (!statsResult.ok) {
        return err(new StorageError(`Failed to create VpnStats: ${statsResult.error.message}`));
      }

      return ok(statsResult.value);
    } catch (error) {
      return err(new StorageError(`Failed to get stats: ${stringifyError(error)}`));
    }
  }

  async getStatsByRange(start: Date, end: Date): Promise<Result<VpnStats>> {
    try {
      // Collect blocked requests in the range
      const requests = this.getBlockedRequestsInRange(start, end);
      const stats = this.aggregateRequests(requests);
      return ok(stats);
    } catch (error) {
      return err(new StorageError(`Failed to get stats by range: ${stringifyError(error)}`));
    }
  }

  async getTopBlockedDomains(limit: number = 10): Promise<Result<DomainStat[]>> {
    try {
      return ok(this.storage.getTopDomains(limit));
    } catch (error) {
      return err(new StorageError(`Failed to get top domains: ${stringifyError(error)}`));
    }
  }

  async getTopBlockedDomainsByRange(
    start: Date,
    end: Date,
    limit: number = 10,
  ): Promise<Result<DomainStat[]>> {
    try {
      const requests = this.getBlockedRequestsInRange(start, end);
      const domainMap = new Map<string, { count: number; bytesSaved: number }>();

      for (const req of requests) {
        const existing = domainMap.get(req.domain) ?? { count: 0, bytesSaved: 0 };
        existing.count++;
        existing.bytesSaved += req.bytesSaved;
        domainMap.set(req.domain, existing);
      }

      const domainStats: DomainStat[] = [...domainMap.entries()]
        .map(([domain, data]) => ({ domain, ...data }))
        .sort((a, b) => b.count - a.count)
        .slice(0, limit);

      return ok(domainStats);
    } catch (error) {
      return err(
        new StorageError(`Failed to get top domains by range: ${stringifyError(error)}`),
      );
    }
  }

  async getPerAppStats(): Promise<Result<AppStat[]>> {
    try {
      return ok(this.storage.getPerAppStats(10));
    } catch (error) {
      return err(new StorageError(`Failed to get per-app stats: ${stringifyError(error)}`));
    }
  }

  async getPerAppStatsByRange(start: Date, end: Date): Promise<Result<AppStat[]>> {
    try {
      const requests = this.getBlockedRequestsInRange(start, end);
      const appMap = new Map<string, AppStat>();

      for (const req of requests) {
        const existing = appMap.get(req.appBundleId);
        if (existing) {
          appMap.set(req.appBundleId, {
            ...existing,
            blockedCount: existing.blockedCount + 1,
            bytesSaved: existing.bytesSaved + req.bytesSaved,
          });
        } else {
          appMap.set(req.appBundleId, {
            bundleId: req.appBundleId,
            appName: req.appBundleId,
            blockedCount: 1,
            bytesSaved: req.bytesSaved,
          });
        }
      }

      const stats = [...appMap.values()].sort((a, b) => b.blockedCount - a.blockedCount);
      return ok(stats);
    } catch (error) {
      return err(
        new StorageError(`Failed to get per-app stats by range: ${stringifyError(error)}`),
      );
    }
  }

  async clearStats(): Promise<Result<void>> {
    try {
      this.storage.clearHistory();
      return ok(undefined);
    } catch (error) {
      return err(new StorageError(`Failed to clear stats: ${stringifyError(error)}`));
    }
  }

  async recordBlockedRequest(props: {
    domain: string;
    appBundleId: string;
    ruleId: string;
    bytesSaved?: number;
  }): Promise<Result<void>> {
    try {
      this.storage.recordBlockedRequestFromProps(props);
      return ok(undefined);
    } catch (error) {
      return err(
        new StorageError(`Failed to record blocked request: ${stringifyError(error)}`),
      );
    }
  }

  async getDailyStats(start: Date, end: Date): Promise<Result<VpnStats[]>> {
    try {
      const days: VpnStats[] = [];
      const current = new Date(start);
      current.setHours(0, 0, 0, 0);

      while (current <= end) {
        const summary = this.storage.getDaySummary(current);
        
        // Create a minimal VpnStats object from the summary
        const statsResult = VpnStats.create({
          blockedCount: summary.blockedCount,
          totalRequests: summary.blockedCount, // We only track blocked in summary
          bytesSaved: summary.bytesSaved,
          activeConnections: 0,
          blockedPerSecond: 0,
          topBlockedDomains: [],
          perAppBreakdown: [],
        });

        if (statsResult.ok) {
          days.push(statsResult.value);
        }
        
        current.setDate(current.getDate() + 1);
      }

      return ok(days);
    } catch (error) {
      return err(new StorageError(`Failed to get daily stats: ${stringifyError(error)}`));
    }
  }

  async getTotalBytesSaved(): Promise<Result<number>> {
    try {
      return ok(this.storage.getTotalBytesSaved());
    } catch (error) {
      return err(
        new StorageError(`Failed to get total bytes saved: ${stringifyError(error)}`),
      );
    }
  }

  async getTotalBlockedCount(): Promise<Result<number>> {
    try {
      return ok(this.storage.getTotalBlockedCount());
    } catch (error) {
      return err(
        new StorageError(`Failed to get total blocked count: ${stringifyError(error)}`),
      );
    }
  }

  // ── Helpers ────────────────────────────────────────────

  private getBlockedRequestsInRange(start: Date, end: Date): BlockedRequest[] {
    // Simple approach: iterate through days in range
    const allRequests: BlockedRequest[] = [];
    const current = new Date(start);
    current.setHours(0, 0, 0, 0);

    while (current <= end) {
      const dayRequests = this.storage.getBlockedRequestsByDay(current);
      for (const req of dayRequests) {
        if (req.isInRange(start, end)) {
          allRequests.push(req);
        }
      }
      current.setDate(current.getDate() + 1);
    }

    return allRequests;
  }

  private aggregateRequests(requests: BlockedRequest[]): VpnStats {
    const domainMap = new Map<string, DomainStat>();
    const appMap = new Map<string, AppStat>();
    let totalBytesSaved = 0;

    for (const req of requests) {
      totalBytesSaved += req.bytesSaved;

      const existingDomain = domainMap.get(req.domain);
      if (existingDomain) {
        domainMap.set(req.domain, {
          domain: req.domain,
          count: existingDomain.count + 1,
          bytesSaved: existingDomain.bytesSaved + req.bytesSaved,
        });
      } else {
        domainMap.set(req.domain, {
          domain: req.domain,
          count: 1,
          bytesSaved: req.bytesSaved,
        });
      }

      const existingApp = appMap.get(req.appBundleId);
      if (existingApp) {
        appMap.set(req.appBundleId, {
          ...existingApp,
          blockedCount: existingApp.blockedCount + 1,
          bytesSaved: existingApp.bytesSaved + req.bytesSaved,
        });
      } else {
        appMap.set(req.appBundleId, {
          bundleId: req.appBundleId,
          appName: req.appBundleId,
          blockedCount: 1,
          bytesSaved: req.bytesSaved,
        });
      }
    }

    const statsResult = VpnStats.create({
      blockedCount: requests.length,
      totalRequests: requests.length,
      bytesSaved: totalBytesSaved,
      activeConnections: 0,
      topBlockedDomains: [...domainMap.values()].sort((a, b) => b.count - a.count),
      perAppBreakdown: [...appMap.values()].sort((a, b) => b.blockedCount - a.blockedCount),
    });

    if (!statsResult.ok) {
      // Fallback to empty stats if creation fails
      return VpnStats.empty;
    }

    return statsResult.value;
  }

}
