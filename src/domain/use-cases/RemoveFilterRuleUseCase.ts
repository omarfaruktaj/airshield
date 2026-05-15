import { IFilterRuleRepository } from '@/domain/repositories/IFilterRuleRepository';
import { IVpnRepository } from '@/domain/repositories/IVpnRepository';
import { VpnConfig } from '@/domain/entities/VpnConfig';
import { Result, ok, err, ValidationError } from '@/domain/types/Result';

/**
 * Input parameters for RemoveFilterRuleUseCase.
 */
export interface RemoveFilterRuleParams {
  ruleId: string;
}

/**
 * Use case for removing an existing filter rule.
 * Removes the rule from storage and updates VPN if active.
 */
export class RemoveFilterRuleUseCase {
  constructor(
    private readonly filterRuleRepository: IFilterRuleRepository,
    private readonly vpnRepository: IVpnRepository,
  ) {}

  async execute(params: RemoveFilterRuleParams): Promise<Result<void>> {
    if (!params.ruleId.trim()) {
      return err(new ValidationError('Rule ID cannot be empty'));
    }

    // Remove the rule
    const removeResult = await this.filterRuleRepository.removeRule(params.ruleId);
    if (!removeResult.ok) {
      return err(removeResult.error);
    }

    // If VPN is active, notify it of the rule change
    try {
      const isActive = await this.vpnRepository.isActive();
      if (isActive) {
        const rulesResult = await this.filterRuleRepository.getRules();
        if (rulesResult.ok) {
          const activeBlockDomains = rulesResult.value
            .filter((r) => r.isActive && r.isBlockRule)
            .map((r) => r.domain);

          const configResult = VpnConfig.create({
            blocklistRules: activeBlockDomains,
          });

          if (configResult.ok) {
            await this.vpnRepository.updateConfig(configResult.value);
          }
        }
      }
    } catch {
      // Silently fail — rule removal is persisted regardless
    }

    return ok(undefined);
  }
}
