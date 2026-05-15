import { stringifyError } from '@/shared/helpers/ErrorUtils';
import { ok, err, Result, StorageError } from '@/domain/types/Result';
import { FilterProfile } from '@/domain/types/enums';
import type { IAppProfileRepository } from '@/domain/repositories';
import { AppProfile } from '@/domain/entities';
import { AppProfileStorage } from '@/data/local/AppProfileStorage';
import VpnModule from '@/modules/expo-vpn-local';

/**
 * AppProfileRepository implementation using AppProfileStorage.
 * Integrates with the native VPN module for installed app discovery
 * and manages per-app VPN profiles.
 */
export class AppProfileRepository implements IAppProfileRepository {
  private storage: AppProfileStorage;

  constructor(storage?: AppProfileStorage) {
    this.storage = storage ?? new AppProfileStorage();
  }

  async getInstalledApps(): Promise<Result<AppProfile[]>> {
    try {
      // Use the typed getInstalledApps() method from the native VPN module.
      // On Android, this returns all apps with a launch intent.
      // On iOS, app listing is restricted by the OS; the native module will
      // return an empty array or a limited set of detectable apps.
      // If the native module is unavailable (e.g. in dev mock mode),
      // getInstalledApps() returns an empty array.
      if (VpnModule.isNativeModuleAvailable()) {
        const rawApps = await VpnModule.getInstalledApps();
        if (rawApps && rawApps.length > 0) {
          const profiles: AppProfile[] = [];
          for (const app of rawApps) {
            const bundleId = app['bundleId'];
            const appName = app['appName'];
            if (!bundleId) continue;

            const result = AppProfile.create({
              bundleId: bundleId,
              appName: appName || bundleId,
              isWhitelisted: false,
              filterProfile: FilterProfile.Default,
            });
            if (result.ok) {
              profiles.push(result.value);
            }
          }
          return ok(profiles);
        }
      }

      // Fallback: return profiles that are already stored (previously configured apps)
      const existingProfiles = this.storage.getAllProfiles();
      return ok(existingProfiles);
    } catch (error) {
      return err(new StorageError(`Failed to get installed apps: ${stringifyError(error)}`));
    }
  }

  async getAppProfile(bundleId: string): Promise<Result<AppProfile | null>> {
    try {
      const profile = this.storage.getProfile(bundleId) ?? null;
      return ok(profile);
    } catch (error) {
      return err(new StorageError(`Failed to get app profile: ${stringifyError(error)}`));
    }
  }

  async getAllProfiles(): Promise<Result<AppProfile[]>> {
    try {
      return ok(this.storage.getAllProfiles());
    } catch (error) {
      return err(new StorageError(`Failed to get all app profiles: ${stringifyError(error)}`));
    }
  }

  async updateAppProfile(
    bundleId: string,
    updates: { isWhitelisted?: boolean; filterProfile?: FilterProfile },
  ): Promise<Result<AppProfile>> {
    try {
      let profile = this.storage.getProfile(bundleId);

      if (!profile) {
        // Create a new profile
        // Create a new profile
        const createResult = AppProfile.create({
          bundleId,
          appName: bundleId, // Fallback; real name comes from system
          isWhitelisted: updates.isWhitelisted,
          filterProfile: updates.filterProfile,
        });
        if (!createResult.ok) {
          return err(new StorageError(`Failed to create app profile: ${createResult.error.message}`));
        }
        profile = createResult.value;
      } else {
        // Update existing
        if (updates.isWhitelisted !== undefined) {
          profile = profile.withWhitelisted(updates.isWhitelisted);
        }
        if (updates.filterProfile !== undefined) {
          profile = profile.withFilterProfile(updates.filterProfile);
        }
      }

      this.storage.saveProfile(profile);
      return ok(profile);
    } catch (error) {
      return err(new StorageError(`Failed to update app profile: ${stringifyError(error)}`));
    }
  }

  async setWhitelist(bundleId: string, isWhitelisted: boolean): Promise<Result<AppProfile>> {
    try {
      let profile = this.storage.getProfile(bundleId);

      if (!profile) {
        const createResult = AppProfile.create({ bundleId, appName: bundleId, isWhitelisted });
        if (!createResult.ok) {
          return err(new StorageError(`Failed to create app profile: ${createResult.error.message}`));
        }
        profile = createResult.value;
      } else {
        profile = profile.withWhitelisted(isWhitelisted);
      }

      this.storage.saveProfile(profile);
      return ok(profile);
    } catch (error) {
      return err(new StorageError(`Failed to set whitelist: ${stringifyError(error)}`));
    }
  }

  async removeAppProfile(bundleId: string): Promise<Result<void>> {
    try {
      this.storage.removeProfile(bundleId);
      return ok(undefined);
    } catch (error) {
      return err(new StorageError(`Failed to remove app profile: ${stringifyError(error)}`));
    }
  }

  async setBatchFilterProfile(
    bundleIds: string[],
    filterProfile: FilterProfile,
  ): Promise<Result<number>> {
    try {
      let count = 0;
      for (const bundleId of bundleIds) {
        const result = await this.updateAppProfile(bundleId, { filterProfile });
        if (result.ok) count++;
      }
      return ok(count);
    } catch (error) {
      return err(
        new StorageError(`Failed to set batch filter profile: ${stringifyError(error)}`),
      );
    }
  }

  async getWhitelistedApps(): Promise<Result<AppProfile[]>> {
    try {
      const all = this.storage.getAllProfiles().filter((p) => p.isWhitelisted);
      return ok(all);
    } catch (error) {
      return err(new StorageError(`Failed to get whitelisted apps: ${stringifyError(error)}`));
    }
  }

  async getStrictApps(): Promise<Result<AppProfile[]>> {
    try {
      const all = this.storage.getAllProfiles().filter((p) => p.usesStrictFiltering);
      return ok(all);
    } catch (error) {
      return err(new StorageError(`Failed to get strict apps: ${stringifyError(error)}`));
    }
  }

}
