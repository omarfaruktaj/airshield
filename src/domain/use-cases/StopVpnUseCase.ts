import { IVpnRepository } from '@/domain/repositories/IVpnRepository';
import { Result, ok, err, ValidationError } from '@/domain/types/Result';
import { VpnState } from '@/domain/types/enums';

/**
 * Use case for stopping the VPN tunnel.
 */
export class StopVpnUseCase {
  constructor(private readonly vpnRepository: IVpnRepository) {}

  async execute(): Promise<Result<VpnState>> {
    // Check if VPN is actually running
    const isActive = await this.vpnRepository.isActive();
    if (!isActive) {
      return err(new ValidationError('VPN is not currently running'));
    }

    // Stop the VPN
    const stopResult = await this.vpnRepository.stopVpn();
    if (!stopResult.ok) {
      return err(stopResult.error);
    }

    // Return the new state
    const state = await this.vpnRepository.getState();
    return ok(state);
  }
}
