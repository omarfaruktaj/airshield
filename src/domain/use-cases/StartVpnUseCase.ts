import { IVpnRepository } from '@/domain/repositories/IVpnRepository';
import { VpnConfig } from '@/domain/entities/VpnConfig';
import { Result, ok, err, PermissionError, ValidationError } from '@/domain/types/Result';
import { VpnState } from '@/domain/types/enums';

/**
 * Input parameters for StartVpnUseCase.
 */
export interface StartVpnParams {
  config: VpnConfig;
}

/**
 * Use case for starting the VPN tunnel.
 * Validates configuration, checks permissions, and starts the VPN.
 */
export class StartVpnUseCase {
  constructor(private readonly vpnRepository: IVpnRepository) {}

  async execute(params: StartVpnParams): Promise<Result<VpnState>> {
    // Validate configuration
    const configValidation = this.validateConfig(params.config);
    if (!configValidation.ok) {
      return configValidation;
    }

    // Check if VPN is already running
    const isActive = await this.vpnRepository.isActive();
    if (isActive) {
      return err(new ValidationError('VPN is already running'));
    }

    // Request VPN permission first
    const permissionResult = await this.vpnRepository.requestPermission();
    if (!permissionResult.ok) {
      return err(new PermissionError('VPN permission denied'));
    }

    if (!permissionResult.value) {
      return err(new PermissionError('VPN permission not granted by user'));
    }

    // Start the VPN
    const startResult = await this.vpnRepository.startVpn(params.config);
    if (!startResult.ok) {
      return err(startResult.error);
    }

    // Verify VPN is now active
    const state = await this.vpnRepository.getState();
    return ok(state);
  }

  /**
   * Validate VPN configuration before starting.
   */
  private validateConfig(config: VpnConfig): Result<true> {
    if (config.dnsServers.length === 0) {
      return err(new ValidationError('At least one DNS server is required'));
    }

    // Check for conflicting app filter settings
    if (config.allowedApps.length > 0 && config.disallowedApps.length > 0) {
      return err(
        new ValidationError('Cannot use both allowedApps and disallowedApps simultaneously'),
      );
    }

    return ok(true);
  }
}
