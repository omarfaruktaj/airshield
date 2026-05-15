import { IVpnRepository } from '@/domain/repositories/IVpnRepository';
import { VpnConfig } from '@/domain/entities/VpnConfig';
import { DnsEncryption } from '@/domain/types/enums';
import { Result, ok, err, ValidationError } from '@/domain/types/Result';

/**
 * Input parameters for ToggleDnsEncryptionUseCase.
 */
export interface ToggleDnsEncryptionParams {
  /** The DNS encryption protocol to use */
  encryption: DnsEncryption;
}

/**
 * Use case for toggling DNS-over-HTTPS (DoH) or DNS-over-QUIC (DoQ).
 * Updates the VPN configuration and applies changes to the active tunnel.
 */
export class ToggleDnsEncryptionUseCase {
  constructor(private readonly vpnRepository: IVpnRepository) {}

  async execute(params: ToggleDnsEncryptionParams): Promise<Result<VpnConfig>> {
    // Get current VPN state
    const isActive = await this.vpnRepository.isActive();



    // Update VPN config
    if (isActive) {
      // Create a new config with the DNS encryption setting
      const configResult = VpnConfig.create({
        encryption: params.encryption,
      });

      if (!configResult.ok) {
        return err(configResult.error);
      }

      const updatedConfig = configResult.value;

      const updateResult = await this.vpnRepository.updateConfig(updatedConfig);
      if (!updateResult.ok) {
        return err(updateResult.error);
      }

      // Some encryption changes may require a VPN restart
      if (updateResult.value.needsRestart) {
        // Stop and restart VPN
        const stopResult = await this.vpnRepository.stopVpn();
        if (!stopResult.ok) {
          return err(stopResult.error);
        }

        const startResult = await this.vpnRepository.startVpn(updatedConfig);
        if (!startResult.ok) {
          return err(startResult.error);
        }
      }

      return ok(updatedConfig);
    }

    // VPN not active — just prepare the config for next start
    const configResult = VpnConfig.create({
      encryption: params.encryption,
    });

    if (!configResult.ok) {
      return err(configResult.error);
    }

    return ok(configResult.value);
  }
}
