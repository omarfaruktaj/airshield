import { UpdateAppProfileUseCase } from '@/domain/use-cases/UpdateAppProfileUseCase';
import { AppProfile } from '@/domain/entities/AppProfile';
import { FilterProfile, VpnState } from '@/domain/types/enums';
import { ok, err, ValidationError } from '@/domain/types/Result';
import { IAppProfileRepository } from '@/domain/repositories/IAppProfileRepository';
import { IFilterRuleRepository, ExportedRules } from '@/domain/repositories/IFilterRuleRepository';
import { IVpnRepository } from '@/domain/repositories/IVpnRepository';
import { Result } from '@/domain/types/Result';
import { FilterRule } from '@/domain/entities/FilterRule';
import { BuildVpnConfigUseCase } from '@/domain/use-cases/BuildVpnConfigUseCase';
import { VpnConfig } from '@/domain/entities/VpnConfig';

/**
 * Mock AppProfileRepository for UpdateAppProfileUseCase tests.
 */
class MockAppProfileRepo implements IAppProfileRepository {
  private _profiles: Map<string, AppProfile> = new Map();

  async getAppProfile(bundleId: string): Promise<Result<AppProfile | null>> {
    return ok(this._profiles.get(bundleId) ?? null);
  }

  async getAllProfiles(): Promise<Result<AppProfile[]>> {
    return ok(Array.from(this._profiles.values()));
  }

  async updateAppProfile(
    bundleId: string,
    updates: { isWhitelisted?: boolean; filterProfile?: FilterProfile },
  ): Promise<Result<AppProfile>> {
    const existing = this._profiles.get(bundleId) || AppProfile.reconstitute({
      bundleId,
      appName: 'App',
      icon: '',
      isWhitelisted: false,
      filterProfile: FilterProfile.Default,
    });

    const updated = AppProfile.reconstitute({
      bundleId: existing.bundleId,
      appName: existing.appName,
      icon: existing.icon,
      isWhitelisted: updates.isWhitelisted ?? existing.isWhitelisted,
      filterProfile: updates.filterProfile ?? existing.filterProfile,
    });

    this._profiles.set(bundleId, updated);
    return ok(updated);
  }

  async removeAppProfile(bundleId: string): Promise<Result<void>> {
    this._profiles.delete(bundleId);
    return ok(undefined);
  }

  async getInstalledApps(): Promise<Result<AppProfile[]>> {
    return ok([]);
  }

  async setWhitelist(bundleId: string, isWhitelisted: boolean): Promise<Result<AppProfile>> {
    return this.updateAppProfile(bundleId, { isWhitelisted });
  }

  async getWhitelistedApps(): Promise<Result<AppProfile[]>> {
    return ok(Array.from(this._profiles.values()).filter(p => p.isWhitelisted));
  }

  async getStrictApps(): Promise<Result<AppProfile[]>> {
    return ok(Array.from(this._profiles.values()).filter(p => p.filterProfile === FilterProfile.Strict));
  }

  async setBatchFilterProfile(bundleIds: readonly string[], profile: FilterProfile): Promise<Result<number>> {
    let count = 0;
    for (const id of bundleIds) {
      await this.updateAppProfile(id, { filterProfile: profile });
      count++;
    }
    return ok(count);
  }
}

/**
 * Mock BuildVpnConfigUseCase.
 */
class MockBuildConfigUseCase {
  async execute(): Promise<Result<VpnConfig>> {
    return ok(VpnConfig.default);
  }
}

describe('UpdateAppProfileUseCase', () => {
  let useCase: UpdateAppProfileUseCase;
  let mockAppProfileRepo: MockAppProfileRepo;
  let mockVpnRepo: {
    isActive: jest.Mock;
    stopVpn: jest.Mock;
    startVpn: jest.Mock;
  };
  let mockBuildConfig: MockBuildConfigUseCase;

  beforeEach(() => {
    mockAppProfileRepo = new MockAppProfileRepo();
    mockBuildConfig = new MockBuildConfigUseCase();
    mockVpnRepo = {
      isActive: jest.fn().mockResolvedValue(false),
      stopVpn: jest.fn().mockResolvedValue(ok(undefined)),
      startVpn: jest.fn().mockResolvedValue(ok(undefined)),
    };

    useCase = new UpdateAppProfileUseCase(
      mockAppProfileRepo as any,
      mockVpnRepo as any,
      mockBuildConfig as any
    );
  });

  it('should update app profile whitelist status', async () => {
    const result = await useCase.execute({
      bundleId: 'com.example.app',
      isWhitelisted: true,
    });

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.bundleId).toBe('com.example.app');
      expect(result.value.isWhitelisted).toBe(true);
    }
  });

  it('should update app filter profile', async () => {
    const result = await useCase.execute({
      bundleId: 'com.example.app',
      filterProfile: FilterProfile.Strict,
    });

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.filterProfile).toBe(FilterProfile.Strict);
    }
  });

  it('should fail when bundleId is empty', async () => {
    const result = await useCase.execute({
      bundleId: ' ',
      isWhitelisted: true,
    });
    expect(result.ok).toBe(false);
  });

  it('should fail when no updates provided', async () => {
    const result = await useCase.execute({
      bundleId: 'com.example.app',
    });
    expect(result.ok).toBe(false);
  });

  it('should restart VPN when active and whitelist changes', async () => {
    mockVpnRepo.isActive.mockResolvedValue(true);

    await useCase.execute({
      bundleId: 'com.example.app',
      isWhitelisted: true,
    });

    expect(mockVpnRepo.stopVpn).toHaveBeenCalled();
    expect(mockVpnRepo.startVpn).toHaveBeenCalled();
  });

  it('should not restart VPN when inactive', async () => {
    mockVpnRepo.isActive.mockResolvedValue(false);

    await useCase.execute({
      bundleId: 'com.example.app',
      isWhitelisted: true,
    });

    expect(mockVpnRepo.stopVpn).not.toHaveBeenCalled();
    expect(mockVpnRepo.startVpn).not.toHaveBeenCalled();
  });
});
