import { IAppProfileRepository } from '@/domain/repositories/IAppProfileRepository';
import { IFilterRuleRepository } from '@/domain/repositories/IFilterRuleRepository';
import { IVpnRepository } from '@/domain/repositories/IVpnRepository';
import { AppProfile } from '@/domain/entities/AppProfile';
import { VpnConfig } from '@/domain/entities/VpnConfig';
import { FilterProfile } from '@/domain/types/enums';
import { Result, ok, err, ValidationError } from '@/domain/types/Result';
import { BuildVpnConfigUseCase } from './BuildVpnConfigUseCase';

/**
 * Input parameters for UpdateAppProfileUseCase.
 */
export interface UpdateAppProfileParams {
  bundleId: string;
  isWhitelisted?: boolean;
  filterProfile?: FilterProfile;
}

/**
 * Use case for updating per-app VPN settings.
 * Updates the app profile and restarts VPN if necessary.
 */
export class UpdateAppProfileUseCase {
  constructor(
    private readonly appProfileRepository: IAppProfileRepository,
    private readonly vpnRepository: IVpnRepository,
    private readonly buildVpnConfigUseCase: BuildVpnConfigUseCase,
  ) {}

  async execute(params: UpdateAppProfileParams): Promise<Result<AppProfile>> {
    if (!params.bundleId.trim()) {
      return err(new ValidationError('Bundle ID cannot be empty'));
    }

    // Check that at least one update is provided
    if (params.isWhitelisted === undefined && params.filterProfile === undefined) {
      return err(new ValidationError('At least one update field is required'));
    }

    // Update the app profile
    const updateResult = await this.appProfileRepository.updateAppProfile(params.bundleId, {
      isWhitelisted: params.isWhitelisted,
      filterProfile: params.filterProfile,
    });

    if (!updateResult.ok) {
      return err(updateResult.error);
    }

    // If VPN is active, we may need to restart it for app filter changes to take effect
    const isActive = await this.vpnRepository.isActive();
    if (isActive && this.requiresVpnRestart(params)) {
      await this.restartVpn();
    }

    return ok(updateResult.value);
  }

  /**
   * Determine if the changes require a VPN restart.
   * Changes to whitelist or filter profile affect the VPN tunnel routing.
   */
  private requiresVpnRestart(params: UpdateAppProfileParams): boolean {
    return params.isWhitelisted !== undefined || params.filterProfile !== undefined;
  }

  /**
   * Restart the VPN to apply app filter changes.
   * Stops the VPN, waits briefly for clean shutdown, then restarts with updated config.
   */
  private async restartVpn(): Promise<void> {
    try {
      // Build updated config using the dedicated use case
      // This ensures DNS servers, encryption, and other settings are preserved
      const configResult = await this.buildVpnConfigUseCase.execute();

      if (!configResult.ok) {
        // Config creation failed — cannot restart VPN
        return;
      }

      const config = configResult.value;

      // Stop the VPN
      const stopResult = await this.vpnRepository.stopVpn();
      if (!stopResult.ok) {
        return;
      }

      // Wait briefly for clean shutdown
      await new Promise((resolve) => setTimeout(resolve, 500));

      // Start the VPN with the updated config
      await this.vpnRepository.startVpn(config);
    } catch {
      // If restart fails, the profile update is still persisted
      // The user can manually restart the VPN
    }
  }
}
