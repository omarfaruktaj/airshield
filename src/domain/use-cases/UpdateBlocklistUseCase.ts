import { IBlocklistRepository } from '@/domain/repositories/IBlocklistRepository';
import { IFilterRuleRepository } from '@/domain/repositories/IFilterRuleRepository';
import { IVpnRepository } from '@/domain/repositories/IVpnRepository';
import { BlocklistSource } from '@/domain/entities/BlocklistSource';
import { VpnConfig } from '@/domain/entities/VpnConfig';
import { FilterRuleType } from '@/domain/types/enums';
import { Result, ok, err, NetworkError, ValidationError } from '@/domain/types/Result';

/**
 * Input parameters for UpdateBlocklistUseCase.
 */
export interface UpdateBlocklistParams {
  sourceId?: string; // If provided, only update this source; otherwise update all enabled
}

/**
 * Use case for updating blocklist sources.
 * Fetches remote lists, parses them, and merges with local filter rules.
 */
export class UpdateBlocklistUseCase {
  constructor(
    private readonly blocklistRepository: IBlocklistRepository,
    private readonly filterRuleRepository: IFilterRuleRepository,
    private readonly vpnRepository: IVpnRepository,
  ) {}

  async execute(params: UpdateBlocklistParams = {}): Promise<Result<BlocklistSource[]>> {
    let updatedSources: BlocklistSource[];

    if (params.sourceId) {
      // Update a single source
      const sourceResult = await this.blocklistRepository.updateBlocklist(params.sourceId);
      if (!sourceResult.ok) {
        return err(sourceResult.error);
      }
      updatedSources = [sourceResult.value];
    } else {
      // Update all enabled sources
      const allResult = await this.blocklistRepository.updateAllEnabled();
      if (!allResult.ok) {
        return err(allResult.error);
      }
      updatedSources = allResult.value;
    }

    if (updatedSources.length === 0) {
      return ok([]);
    }

    // The repository already updated the filter rules in storage.
    // If VPN is active, update its configuration with new rules.
    const isActive = await this.vpnRepository.isActive();
    if (isActive) {
      const rulesResult = await this.filterRuleRepository.getRules();
      if (rulesResult.ok) {
        const activeBlockRules = rulesResult.value
          .filter((r) => r.isActive && r.isBlockRule)
          .map((r) => r.domain);

        const configResult = VpnConfig.create({
          blocklistRules: activeBlockRules,
        });

        if (configResult.ok) {
          await this.vpnRepository.updateConfig(configResult.value);
        }
      }
    }

    return ok(updatedSources);
  }
}
