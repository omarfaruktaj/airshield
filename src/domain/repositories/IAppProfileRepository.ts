import { AppProfile } from '@/domain/entities';
import { FilterProfile } from '@/domain/types/enums';
import { Result } from '@/domain/types/Result';

/**
 * Repository interface for managing per-app VPN profiles.
 */
export interface IAppProfileRepository {
  /**
   * Get the list of installed applications on the device.
   * Returns app metadata without VPN-specific settings.
   */
  getInstalledApps(): Promise<Result<AppProfile[]>>;

  /**
   * Get the VPN profile for a specific app.
   */
  getAppProfile(bundleId: string): Promise<Result<AppProfile | null>>;

  /**
   * Get all configured app profiles.
   */
  getAllProfiles(): Promise<Result<AppProfile[]>>;

  /**
   * Update an app's VPN profile settings.
   * Creates a new profile if one doesn't exist.
   */
  updateAppProfile(
    bundleId: string,
    updates: {
      isWhitelisted?: boolean;
      filterProfile?: FilterProfile;
    },
  ): Promise<Result<AppProfile>>;

  /**
   * Set the whitelist status for an app.
   * Whitelisted apps bypass VPN filtering.
   */
  setWhitelist(bundleId: string, isWhitelisted: boolean): Promise<Result<AppProfile>>;

  /**
   * Remove an app's VPN profile, resetting it to default.
   */
  removeAppProfile(bundleId: string): Promise<Result<void>>;

  /**
   * Set the filter profile for multiple apps at once.
   */
  setBatchFilterProfile(
    bundleIds: readonly string[],
    filterProfile: FilterProfile,
  ): Promise<Result<number>>;

  /**
   * Get apps that are whitelisted (bypass VPN).
   */
  getWhitelistedApps(): Promise<Result<AppProfile[]>>;

  /**
   * Get apps that are using strict filtering.
   */
  getStrictApps(): Promise<Result<AppProfile[]>>;
}
