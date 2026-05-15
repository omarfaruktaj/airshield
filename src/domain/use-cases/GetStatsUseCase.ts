import { IStatsRepository } from '@/domain/repositories/IStatsRepository';
import { IVpnRepository } from '@/domain/repositories/IVpnRepository';
import { VpnStats } from '@/domain/entities/VpnStats';
import { Result, ok } from '@/domain/types/Result';

/**
 * Use case for getting current VPN statistics.
 * Combines real-time VPN stats with persisted historical data.
 */
export class GetStatsUseCase {
  constructor(
    private readonly statsRepository: IStatsRepository,
    private readonly vpnRepository: IVpnRepository,
  ) {}

  async execute(): Promise<Result<VpnStats>> {
    // Check if VPN is active
    const isActive = await this.vpnRepository.isActive();

    if (!isActive) {
      // Return persisted stats when VPN is not running
      const statsResult = await this.statsRepository.getStats();
      if (statsResult.ok) {
        return ok(statsResult.value);
      }
      // If no persisted stats, return empty
      return ok(VpnStats.empty);
    }

    // Get real-time stats from VPN
    const vpnStatsResult = await this.vpnRepository.getStats();
    if (vpnStatsResult.ok) {
      // Enrich with top domains and per-app breakdown from persistence
      const topDomainsResult = await this.statsRepository.getTopBlockedDomains(10);
      const perAppResult = await this.statsRepository.getPerAppStats();

      const enrichedStats = VpnStats.reconstitute({
        ...vpnStatsResult.value,
        topBlockedDomains: topDomainsResult.ok ? topDomainsResult.value : [],
        perAppBreakdown: perAppResult.ok ? perAppResult.value : [],
      });

      return ok(enrichedStats);
    }

    // Fall back to persisted stats
    const statsResult = await this.statsRepository.getStats();
    if (statsResult.ok) {
      return ok(statsResult.value);
    }

    return ok(VpnStats.empty);
  }
}
