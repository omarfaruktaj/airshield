import { IBlocklistRepository } from '@/domain/repositories/IBlocklistRepository';
import { IFilterRuleRepository } from '@/domain/repositories/IFilterRuleRepository';
import { IAppProfileRepository } from '@/domain/repositories/IAppProfileRepository';
import { VpnConfig } from '@/domain/entities/VpnConfig';
import { AppProfile } from '@/domain/entities/AppProfile';
import { Result, ok, err, DomainError } from '@/domain/types/Result';
import { DnsEncryption } from '@/domain/types/enums';
import { mmkvStorage } from '@/data/local/MmkvStorage';

/**
 * Use case to build the complete VPN configuration from all data sources.
 * Aggregates custom rules, active blocklists, app profiles, and global settings.
 */
export class BuildVpnConfigUseCase {
  constructor(
    private readonly filterRuleRepository: IFilterRuleRepository,
    private readonly appProfileRepository: IAppProfileRepository,
  ) {}

  async execute(): Promise<Result<VpnConfig>> {
    try {
      // 1. Get all active block rules
      const rulesResult = await this.filterRuleRepository.getRules();
      const blocklistRules = rulesResult.ok
        ? rulesResult.value.filter((r) => r.isActive && r.isBlockRule).map((r) => r.domain)
        : [];

      // 2. Get app filtering profiles
      const appsResult = await this.appProfileRepository.getAllProfiles();
      const allowedApps = appsResult.ok
        ? appsResult.value.filter((p: AppProfile) => !p.bypassesVpn).map((p: AppProfile) => p.bundleId)
        : [];
      
      // Note: In our current implementation, we either use allowedApps (split-tunnel) 
      // or filter everything. We'll use allowedApps if any are marked as protected.
      
      // 3. Get global settings from MMKV (simplest way to share with background)
      const settingsRaw = mmkvStorage.getString('settings_state');
      const settings = settingsRaw ? JSON.parse(settingsRaw) : {};
      
      const dnsServers = settings.dnsServers ?? [...VpnConfig.DEFAULT_DNS_SERVERS];
      const encryption = this.mapEncryptionMode(settings.dnsEncryption);
      const isAutoStart = settings.autoStart ?? false;

      const configResult = VpnConfig.create({
        dnsServers,
        allowedApps,
        disallowedApps: [],
        blocklistRules,
        encryption,
        isAutoStart,
      });

      return configResult;
    } catch (error) {
      return err(new DomainError((error as Error).message, 'BUILD_CONFIG_ERROR'));
    }
  }

  private mapEncryptionMode(mode?: string): DnsEncryption {
    switch (mode) {
      case 'doh': return DnsEncryption.Doh;
      case 'dot': return DnsEncryption.Dot;
      case 'doq': return DnsEncryption.Doq;
      default: return DnsEncryption.None;
    }
  }
}
