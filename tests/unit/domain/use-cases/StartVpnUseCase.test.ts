import { StartVpnUseCase } from '@/domain/use-cases/StartVpnUseCase';
import { VpnConfig } from '@/domain/entities/VpnConfig';
import { VpnState, DnsEncryption } from '@/domain/types/enums';
import { MockVpnRepository } from '../repositories/mocks/MockVpnRepository';

describe('StartVpnUseCase', () => {
  let useCase: StartVpnUseCase;
  let mockRepo: MockVpnRepository;

  beforeEach(() => {
    mockRepo = new MockVpnRepository();
    useCase = new StartVpnUseCase(mockRepo);
  });

  // ── Happy Path ───────────────────────────────────────────────────────

  describe('successful VPN start', () => {
    it('should start VPN and return Connected state', async () => {
      const configResult = VpnConfig.create({});
      if (configResult.ok) {
        const result = await useCase.execute({ config: configResult.value });

        expect(result.ok).toBe(true);
        if (result.ok) {
          expect(result.value).toBe(VpnState.Connected);
        }
      }
    });

    it('should call vpnRepository.startVpn with the config', async () => {
      const configResult = VpnConfig.create({ encryption: DnsEncryption.Doh });
      if (configResult.ok) {
        await useCase.execute({ config: configResult.value });

        expect(mockRepo.startVpnCalls).toHaveLength(1);
        expect(mockRepo.startVpnCalls[0]!.encryption).toBe(DnsEncryption.Doh);
      }
    });

    it('should request permission before starting', async () => {
      const configResult = VpnConfig.create({});
      if (configResult.ok) {
        await useCase.execute({ config: configResult.value });

        expect(mockRepo.requestPermissionCalls).toBe(1);
      }
    });

    it('should check if VPN is already running', async () => {
      const configResult = VpnConfig.create({});
      if (configResult.ok) {
        await useCase.execute({ config: configResult.value });

        // startVpn was called, meaning isActive returned false
        expect(mockRepo.startVpnCalls).toHaveLength(1);
      }
    });
  });

  // ── Validation Errors ────────────────────────────────────────────────

  describe('validation', () => {
    it('should fail when no DNS servers configured', async () => {
      // VpnConfig.create requires valid DNS servers, so we use reconstitute
      const config = VpnConfig.reconstitute({
        dnsServers: [],
        allowedApps: [],
        disallowedApps: [],
        blocklistRules: [],
        encryption: DnsEncryption.None,
        isAutoStart: false,
      });

      const result = await useCase.execute({ config });

      expect(result.ok).toBe(false);
    });

    it('should fail when both allowedApps and disallowedApps are set', async () => {
      const config = VpnConfig.reconstitute({
        dnsServers: ['1.1.1.1'],
        allowedApps: ['com.app1'],
        disallowedApps: ['com.app2'],
        blocklistRules: [],
        encryption: DnsEncryption.None,
        isAutoStart: false,
      });

      const result = await useCase.execute({ config });

      expect(result.ok).toBe(false);
    });
  });

  // ── Already Running ──────────────────────────────────────────────────

  describe('VPN already running', () => {
    it('should fail when VPN is already active', async () => {
      mockRepo.setActive(true);

      const configResult = VpnConfig.create({});
      if (configResult.ok) {
        const result = await useCase.execute({ config: configResult.value });

        expect(result.ok).toBe(false);
      }
    });

    it('should not call startVpn when already active', async () => {
      mockRepo.setActive(true);

      const configResult = VpnConfig.create({});
      if (configResult.ok) {
        await useCase.execute({ config: configResult.value });

        expect(mockRepo.startVpnCalls).toHaveLength(0);
      }
    });
  });

  // ── Permission Denied ────────────────────────────────────────────────

  describe('permission handling', () => {
    it('should fail when permission is not granted', async () => {
      mockRepo.setPermissionGranted(false);

      const configResult = VpnConfig.create({});
      if (configResult.ok) {
        const result = await useCase.execute({ config: configResult.value });

        expect(result.ok).toBe(false);
      }
    });

    it('should not start VPN when permission denied', async () => {
      mockRepo.setPermissionGranted(false);

      const configResult = VpnConfig.create({});
      if (configResult.ok) {
        await useCase.execute({ config: configResult.value });

        expect(mockRepo.startVpnCalls).toHaveLength(0);
      }
    });
  });

  // ── Start Failure ────────────────────────────────────────────────────

  describe('start failure', () => {
    it('should return error when startVpn fails', async () => {
      mockRepo.setStartVpnShouldFail(true);

      const configResult = VpnConfig.create({});
      if (configResult.ok) {
        const result = await useCase.execute({ config: configResult.value });

        expect(result.ok).toBe(false);
      }
    });
  });
});
