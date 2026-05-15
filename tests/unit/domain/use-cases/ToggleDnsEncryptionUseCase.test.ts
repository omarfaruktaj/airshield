import { ToggleDnsEncryptionUseCase } from '@/domain/use-cases/ToggleDnsEncryptionUseCase';
import { DnsEncryption } from '@/domain/types/enums';
import { ok, err, StorageError } from '@/domain/types/Result';
import { MockVpnRepository } from '../repositories/mocks/MockVpnRepository';
import { VpnConfig } from '@/domain/entities/VpnConfig';

describe('ToggleDnsEncryptionUseCase', () => {
  let useCase: ToggleDnsEncryptionUseCase;
  let mockVpnRepo: MockVpnRepository;

  beforeEach(() => {
    mockVpnRepo = new MockVpnRepository();
    useCase = new ToggleDnsEncryptionUseCase(mockVpnRepo);
  });

  // ── VPN Active ───────────────────────────────────────────────────────

  describe('when VPN is active', () => {
    beforeEach(() => {
      mockVpnRepo.setActive(true);
    });

    it('should enable DoH and update VPN config', async () => {
      const result = await useCase.execute({ encryption: DnsEncryption.Doh });

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value.encryption).toBe(DnsEncryption.Doh);
      }
      expect(mockVpnRepo.updateConfigCalls).toHaveLength(1);
    });

    it('should disable DoH and update VPN config', async () => {
      const result = await useCase.execute({ encryption: DnsEncryption.None });

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value.encryption).toBe(DnsEncryption.None);
      }
      expect(mockVpnRepo.updateConfigCalls).toHaveLength(1);
    });

    it('should enable DoQ as DoH equivalent', async () => {
      const result = await useCase.execute({ encryption: DnsEncryption.Doq });

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value.encryption).toBe(DnsEncryption.Doq);
      }
    });

    it('should restart VPN when needsRestart is true', async () => {
      // Override updateConfig to return needsRestart: true
      mockVpnRepo.updateConfig = async (config: VpnConfig) => {
        mockVpnRepo.updateConfigCalls.push(config);
        return ok({ needsRestart: true });
      };

      await useCase.execute({ encryption: DnsEncryption.Doh });

      expect(mockVpnRepo.stopVpnCalls).toBe(1);
      expect(mockVpnRepo.startVpnCalls).toHaveLength(1);
    });

    it('should not restart VPN when needsRestart is false', async () => {
      mockVpnRepo.updateConfig = async (config: VpnConfig) => {
        mockVpnRepo.updateConfigCalls.push(config);
        return ok({ needsRestart: false });
      };

      await useCase.execute({ encryption: DnsEncryption.Doh });

      expect(mockVpnRepo.stopVpnCalls).toBe(0);
      expect(mockVpnRepo.startVpnCalls).toHaveLength(0);
    });

    it('should return error when updateConfig fails', async () => {
      mockVpnRepo.updateConfig = async (config: VpnConfig) => {
        return err(new StorageError('Config update failed'));
      };

      const result = await useCase.execute({ encryption: DnsEncryption.Doh });

      expect(result.ok).toBe(false);
    });

    it('should return error when restart fails', async () => {
      mockVpnRepo.updateConfig = async (config: VpnConfig) => {
        mockVpnRepo.updateConfigCalls.push(config);
        return ok({ needsRestart: true });
      };
      mockVpnRepo.setStartVpnShouldFail(true);

      const result = await useCase.execute({ encryption: DnsEncryption.Doh });

      expect(result.ok).toBe(false);
    });
  });

  // ── VPN Inactive ─────────────────────────────────────────────────────

  describe('when VPN is inactive', () => {
    beforeEach(() => {
      mockVpnRepo.setActive(false);
    });

    it('should return config with DoH enabled without updating VPN', async () => {
      const result = await useCase.execute({ encryption: DnsEncryption.Doh });

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value.encryption).toBe(DnsEncryption.Doh);
      }
      expect(mockVpnRepo.updateConfigCalls).toHaveLength(0);
    });

    it('should return config with DoH disabled without updating VPN', async () => {
      const result = await useCase.execute({ encryption: DnsEncryption.None });

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value.encryption).toBe(DnsEncryption.None);
      }
      expect(mockVpnRepo.updateConfigCalls).toHaveLength(0);
    });
  });
});
