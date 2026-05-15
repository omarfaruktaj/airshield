import { UpdateBlocklistsUseCase } from '@/domain/use-cases/UpdateBlocklistsUseCase';
import { ok, err } from '@/domain/types/Result';
import { VpnConfig } from '@/domain/entities/VpnConfig';

describe('UpdateBlocklistsUseCase', () => {
  let useCase: UpdateBlocklistsUseCase;
  let mockBlocklistRepo: any;
  let mockVpnRepo: any;
  let mockBuildConfig: any;

  beforeEach(() => {
    mockBlocklistRepo = {
      updateAllEnabled: jest.fn().mockResolvedValue(ok([])),
    };
    mockVpnRepo = {
      isActive: jest.fn().mockResolvedValue(false),
      stopVpn: jest.fn().mockResolvedValue(ok(undefined)),
      startVpn: jest.fn().mockResolvedValue(ok(undefined)),
    };
    mockBuildConfig = {
      execute: jest.fn().mockResolvedValue(ok(VpnConfig.default)),
    };

    useCase = new UpdateBlocklistsUseCase(
      mockBlocklistRepo,
      mockVpnRepo,
      mockBuildConfig
    );
  });

  it('should update blocklists successfully', async () => {
    mockBlocklistRepo.updateAllEnabled.mockResolvedValue(ok(['bl1', 'bl2']));
    
    const result = await useCase.execute();
    
    expect(result.ok).toBe(true);
    expect(mockBlocklistRepo.updateAllEnabled).toHaveBeenCalled();
  });

  it('should restart VPN if active', async () => {
    mockVpnRepo.isActive.mockResolvedValue(true);
    
    await useCase.execute();
    
    expect(mockVpnRepo.stopVpn).toHaveBeenCalled();
    expect(mockVpnRepo.startVpn).toHaveBeenCalled();
  });

  it('should not restart VPN if inactive', async () => {
    mockVpnRepo.isActive.mockResolvedValue(false);
    
    await useCase.execute();
    
    expect(mockVpnRepo.stopVpn).not.toHaveBeenCalled();
    expect(mockVpnRepo.startVpn).not.toHaveBeenCalled();
  });

  it('should return error if blocklist update fails', async () => {
    mockBlocklistRepo.updateAllEnabled.mockResolvedValue(err(new Error('Update failed') as any));
    
    const result = await useCase.execute();
    
    expect(result.ok).toBe(false);
  });
});
