import { StopVpnUseCase } from '@/domain/use-cases/StopVpnUseCase';
import { VpnState } from '@/domain/types/enums';
import { MockVpnRepository } from '../repositories/mocks/MockVpnRepository';
import { err } from '@/domain/types/Result';

describe('StopVpnUseCase', () => {
  let useCase: StopVpnUseCase;
  let mockRepo: MockVpnRepository;

  beforeEach(() => {
    mockRepo = new MockVpnRepository();
    useCase = new StopVpnUseCase(mockRepo);
  });

  // ── Happy Path ───────────────────────────────────────────────────────

  describe('successful VPN stop', () => {
    it('should stop VPN and return Disconnected state', async () => {
      mockRepo.setActive(true);

      const result = await useCase.execute();

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value).toBe(VpnState.Disconnected);
      }
    });

    it('should call stopVpn on the repository', async () => {
      mockRepo.setActive(true);

      await useCase.execute();

      expect(mockRepo.stopVpnCalls).toBe(1);
    });
  });

  // ── VPN Not Running ──────────────────────────────────────────────────

  describe('VPN not running', () => {
    it('should fail when VPN is not currently active', async () => {
      mockRepo.setActive(false);

      const result = await useCase.execute();

      expect(result.ok).toBe(false);
    });

    it('should not call stopVpn when VPN is not active', async () => {
      mockRepo.setActive(false);

      await useCase.execute();

      expect(mockRepo.stopVpnCalls).toBe(0);
    });
  });

  // ── Stop Failure ─────────────────────────────────────────────────────

  describe('stop failure', () => {
    it('should return error when stopVpn fails', async () => {
      mockRepo.setActive(true);
      // Override stopVpn to return error
      mockRepo.stopVpn = async () => {
        mockRepo.stopVpnCalls++;
        return err(new Error('Stop failed') as any);
      };

      const result = await useCase.execute();

      expect(result.ok).toBe(false);
    });
  });
});
