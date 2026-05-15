import { IFilterRuleRepository } from '@/domain/repositories/IFilterRuleRepository';
import { IVpnRepository } from '@/domain/repositories/IVpnRepository';
import { FilterRule } from '@/domain/entities/FilterRule';
import { FilterRuleType } from '@/domain/types/enums';
import { VpnConfig } from '@/domain/entities/VpnConfig';
import { Result, ok, err, ValidationError } from '@/domain/types/Result';

/**
 * Input parameters for AddFilterRuleUseCase.
 */
export interface AddFilterRuleParams {
  domain: string;
  type: FilterRuleType;
  source?: string;
}

/**
 * Use case for adding a new ad/tracker filter rule.
 * Validates the domain, creates the rule, and updates VPN if active.
 */
export class AddFilterRuleUseCase {
  constructor(
    private readonly filterRuleRepository: IFilterRuleRepository,
    private readonly vpnRepository: IVpnRepository,
  ) {}

  async execute(params: AddFilterRuleParams): Promise<Result<FilterRule>> {
    // Validate domain
    const domain = params.domain.trim().toLowerCase();
    if (!domain) {
      return err(new ValidationError('Domain cannot be empty'));
    }

    // Check for duplicate rules
    const existingRules = await this.filterRuleRepository.getRules();
    if (existingRules.ok) {
      const duplicate = existingRules.value.find(
        (r) => r.domain === domain && r.type === params.type,
      );
      if (duplicate) {
        return err(new ValidationError(`Rule already exists for ${domain}`));
      }
    }

    // Add the rule via repository (which generates id and createdAt)
    const addResult = await this.filterRuleRepository.addRule({
      domain,
      type: params.type,
      source: params.source ?? 'custom',
      isActive: true,
    });

    if (!addResult.ok) {
      return err(addResult.error);
    }

    // If VPN is active, notify it of the rule change
    await this.notifyVpnIfActive();

    return ok(addResult.value);
  }

  /**
   * Notify the VPN of rule changes if it's currently active.
   * Refreshes the VPN configuration with updated filter rules.
   */
  private async notifyVpnIfActive(): Promise<void> {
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
      // Silently fail — rule is persisted regardless of VPN notification
    }
  }
}
