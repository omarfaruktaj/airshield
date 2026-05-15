/**
 * Integration test for the DNS encryption workflow:
 * Toggle DoH → verify config updated → verify VPN notified
 *
 * Tests the full flow from use case through VPN repository.
 */

import { ToggleDnsEncryptionUseCase } from '@/domain/use-cases/ToggleDnsEncryptionUseCase';
import { VpnConfig } from '@/domain/entities/VpnConfig';
import { DnsEncryption, VpnState } from '@/domain/types/enums';
import { ok, err, Result, DomainError } from '@/domain/types/Result';
import { VpnStats } from '@/domain/entities/VpnStats';
import {
  IVpnRepository,
  VpnStateListener,
  VpnStatsListener,
} from '@/domain/repositories/IVpnRepository';

/**
 * Tracked VPN repository for integration testing.
 * Records all calls and allows simulating VPN state.
 */
class TrackedVpnRepository implements IVpnRepository {
  private _isActive = false;
  private _vpnState: VpnState = VpnState.Disconnected;

  // Call tracking
  public startVpnCalls: VpnConfig[] = [];
  public stopVpnCalls = 0;
  public updateConfigCalls: VpnConfig[] = [];
  public needsRestartOnUpdate = false;

  // Configuration
  public setStartVpnShouldFail = false;

  setActive(value: boolean): void {
    this._isActive = value;
    this._vpnState = value ? VpnState.Connected : VpnState.Disconnected;
  }

  async startVpn(config: VpnConfig): Promise<Result<void>> {
    this.startVpnCalls.push(config);
    if (this.setStartVpnShouldFail) {
      return err(new DomainError('VPN start failed', 'VPN_START_ERROR'));
    }
    this._isActive = true;
    this._vpnState = VpnState.Connected;
    return ok(undefined);
  }

  async stopVpn(): Promise<Result<void>> {
    this.stopVpnCalls++;
    this._isActive = false;
    this._vpnState = VpnState.Disconnected;
    return ok(undefined);
  }

  async getStats(): Promise<Result<VpnStats>> {
    const statsResult = VpnStats.create({
      blockedCount: 42,
      totalRequests: 100,
      bytesSaved: 1024000,
      activeConnections: 5,
    });
    return statsResult.ok ? ok(statsResult.value) : (statsResult as any);
  }

  async isActive(): Promise<boolean> {
    return this._isActive;
  }

  async getState(): Promise<VpnState> {
    return this._vpnState;
  }

  addStateListener(listener: VpnStateListener): () => void {
    return () => {};
  }

  addStatsListener(listener: VpnStatsListener): () => void {
    return () => {};
  }

  addBlockedRequestListener(): () => void {
    return () => {};
  }

  async updateConfig(config: VpnConfig): Promise<Result<{ needsRestart: boolean }>> {
    this.updateConfigCalls.push(config);
    return ok({ needsRestart: this.needsRestartOnUpdate });
  }

  async requestPermission(): Promise<Result<boolean>> {
    return ok(true);
  }
}

describe('DNS Encryption Workflow Integration', () => {
  let useCase: ToggleDnsEncryptionUseCase;
  let vpnRepo: TrackedVpnRepository;

  beforeEach(() => {
    vpnRepo = new TrackedVpnRepository();
    useCase = new ToggleDnsEncryptionUseCase(vpnRepo);
  });

  // ── Toggle DoH When VPN Active ───────────────────────────────────────

  describe('toggle DoH when VPN is active', () => {
    beforeEach(() => {
      vpnRepo.setActive(true);
    });

    it('should update VPN config with DoH enabled', async () => {
      const result = await useCase.execute({ encryption: DnsEncryption.Doh });

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value.encryption).toBe(DnsEncryption.Doh);
      }
      expect(vpnRepo.updateConfigCalls).toHaveLength(1);
      expect(vpnRepo.updateConfigCalls[0]!.encryption).toBe(DnsEncryption.Doh);
    });

    it('should update VPN config with DoH disabled', async () => {
      const result = await useCase.execute({ encryption: DnsEncryption.None });

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value.encryption).toBe(DnsEncryption.None);
      }
      expect(vpnRepo.updateConfigCalls[0]!.encryption).toBe(DnsEncryption.None);
    });

    it('should restart VPN when config change requires it', async () => {
      vpnRepo.needsRestartOnUpdate = true;

      await useCase.execute({ encryption: DnsEncryption.Doh });

      // Should have stopped and restarted VPN
      expect(vpnRepo.stopVpnCalls).toBe(1);
      expect(vpnRepo.startVpnCalls).toHaveLength(1);
      expect(vpnRepo.startVpnCalls[0]!.encryption).toBe(DnsEncryption.Doh);
    });

    it('should not restart VPN when hot update is supported', async () => {
      vpnRepo.needsRestartOnUpdate = false;

      await useCase.execute({ encryption: DnsEncryption.Doh });

      expect(vpnRepo.stopVpnCalls).toBe(0);
      expect(vpnRepo.startVpnCalls).toHaveLength(0);
    });

    it('should pass DNS config with default servers', async () => {
      await useCase.execute({ encryption: DnsEncryption.Doh });

      const config = vpnRepo.updateConfigCalls[0]!;
      expect(config.dnsServers).toEqual(VpnConfig.DEFAULT_DNS_SERVERS);
    });
  });

  // ── Toggle DoH When VPN Inactive ─────────────────────────────────────

  describe('toggle DoH when VPN is inactive', () => {
    beforeEach(() => {
      vpnRepo.setActive(false);
    });

    it('should return config without updating VPN', async () => {
      const result = await useCase.execute({ encryption: DnsEncryption.Doh });

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value.encryption).toBe(DnsEncryption.Doh);
      }
      expect(vpnRepo.updateConfigCalls).toHaveLength(0);
    });

    it('should not attempt to stop or start VPN', async () => {
      await useCase.execute({ encryption: DnsEncryption.Doh });

      expect(vpnRepo.stopVpnCalls).toBe(0);
      expect(vpnRepo.startVpnCalls).toHaveLength(0);
    });

    it('should prepare config for next VPN start', async () => {
      const dohResult = await useCase.execute({ encryption: DnsEncryption.Doh });
      expect(dohResult.ok).toBe(true);
      if (dohResult.ok) {
        expect(dohResult.value.encryption).toBe(DnsEncryption.Doh);
        // Later when VPN starts, it would use this config
        // Verify the config structure is valid
        const config = dohResult.value;
        expect(config.dnsServers.length).toBeGreaterThan(0);
      }
    });
  });

  // ── DoQ Support ──────────────────────────────────────────────────────

  describe('DoQ encryption', () => {
    it('should support DoQ protocol', async () => {
      vpnRepo.setActive(true);

      const result = await useCase.execute({ encryption: DnsEncryption.Doq });

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value.encryption).toBe(DnsEncryption.Doq);
      }
    });
  });

  // ── Error Scenarios ──────────────────────────────────────────────────

  describe('error scenarios', () => {
    it('should handle VPN update config failure', async () => {
      vpnRepo.setActive(true);
      vpnRepo.updateConfig = async () =>
        err(new DomainError('Config update failed', 'CONFIG_ERROR'));

      const result = await useCase.execute({ encryption: DnsEncryption.Doh });

      expect(result.ok).toBe(false);
    });

    it('should handle VPN restart failure', async () => {
      vpnRepo.setActive(true);
      vpnRepo.needsRestartOnUpdate = true;
      vpnRepo.setStartVpnShouldFail = true;

      const result = await useCase.execute({ encryption: DnsEncryption.Doh });

      expect(result.ok).toBe(false);
    });

    it('should handle stop failure during restart', async () => {
      vpnRepo.setActive(true);
      vpnRepo.needsRestartOnUpdate = true;
      vpnRepo.stopVpn = async () => err(new DomainError('Stop failed', 'STOP_ERROR'));

      const result = await useCase.execute({ encryption: DnsEncryption.Doh });

      expect(result.ok).toBe(false);
    });
  });

  // ── Multiple Toggle Cycle ────────────────────────────────────────────

  describe('multiple toggle cycle', () => {
    it('should handle on-off-on cycle correctly', async () => {
      vpnRepo.setActive(true);

      // Toggle on
      const on1 = await useCase.execute({ encryption: DnsEncryption.Doh });
      expect(on1.ok).toBe(true);
      if (on1.ok) {
        expect(on1.value.encryption).toBe(DnsEncryption.Doh);
      }

      // Toggle off
      const off = await useCase.execute({ encryption: DnsEncryption.None });
      expect(off.ok).toBe(true);
      if (off.ok) {
        expect(off.value.encryption).toBe(DnsEncryption.None);
      }

      // Toggle on again
      const on2 = await useCase.execute({ encryption: DnsEncryption.Doh });
      expect(on2.ok).toBe(true);
      if (on2.ok) {
        expect(on2.value.encryption).toBe(DnsEncryption.Doh);
      }

      // Verify all config updates were made
      expect(vpnRepo.updateConfigCalls).toHaveLength(3);
    });
  });
});
