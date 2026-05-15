import { IBlocklistRepository } from '@/domain/repositories/IBlocklistRepository';
import { IVpnRepository } from '@/domain/repositories/IVpnRepository';
import { IFilterRuleRepository } from '@/domain/repositories/IFilterRuleRepository';
import { Result, ok, err } from '@/domain/types/Result';
import { BuildVpnConfigUseCase } from './BuildVpnConfigUseCase';
import { logger } from '@/infrastructure/monitoring/Logger';

/**
 * Use case to update all enabled blocklists.
 * Fetches the latest rules, updates storage, and restarts VPN if active.
 */
export class UpdateBlocklistsUseCase {
  constructor(
    private readonly blocklistRepository: IBlocklistRepository,
    private readonly vpnRepository: IVpnRepository,
    private readonly buildVpnConfigUseCase: BuildVpnConfigUseCase,
  ) {}

  async execute(): Promise<Result<void>> {
    try {
      logger.info('UpdateBlocklistsUseCase', 'Starting background blocklist update...');

      // 1. Update all enabled blocklists
      const updateResult = await this.blocklistRepository.updateAllEnabled();
      if (!updateResult.ok) {
        return err(updateResult.error);
      }

      logger.info('UpdateBlocklistsUseCase', `Updated ${updateResult.value.length} blocklists`);

      // 2. If VPN is active, restart it with the new rules
      const isActive = await this.vpnRepository.isActive();
      if (isActive) {
        logger.info('UpdateBlocklistsUseCase', 'VPN is active, restarting to apply new rules...');
        
        const configResult = await this.buildVpnConfigUseCase.execute();
        if (configResult.ok) {
          await this.vpnRepository.stopVpn();
          // Small delay for clean stop
          await new Promise(resolve => setTimeout(resolve, 500));
          await this.vpnRepository.startVpn(configResult.value);
        }
      }

      return ok(undefined);
    } catch (error) {
      logger.error('UpdateBlocklistsUseCase', 'Failed to update blocklists', error);
      return err(error as any);
    }
  }
}
