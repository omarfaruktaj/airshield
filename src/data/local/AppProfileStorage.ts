import { MmkvStorage } from './MmkvStorage';
import { AppProfile } from '@/domain/entities';
import { FilterProfile } from '@/domain/types/enums';

const PROFILES_KEY = 'app_profiles';
const PROFILE_PREFIX = 'app_profile_';

/**
 * Validates that a value is a valid FilterProfile enum member.
 */
function isValidFilterProfile(value: string): value is FilterProfile {
  return Object.values(FilterProfile).includes(value as FilterProfile);
}

/**
 * Serialized format for AppProfile storage.
 */
interface AppProfileDto {
  bundleId: string;
  appName: string;
  icon: string;
  isWhitelisted: boolean;
  filterProfile: string;
}

import { StorageIds } from '@/shared/constants/AppConstants';

/**
 * Stores per-app VPN configuration in MMKV.
 * Allows fast lookup by bundleId.
 */
export class AppProfileStorage {
  private storage: MmkvStorage;

  constructor(storage?: MmkvStorage) {
    this.storage = storage ?? new MmkvStorage(StorageIds.APP_PROFILES);
  }

  saveProfile(profile: AppProfile): void {
    // Update individual key for fast lookup
    this.storage.setObject(PROFILE_PREFIX + profile.bundleId, serializeProfile(profile));

    // Update the full list
    const profiles = this.getAllProfiles();
    const idx = profiles.findIndex((p) => p.bundleId === profile.bundleId);
    if (idx >= 0) {
      profiles[idx] = profile;
    } else {
      profiles.push(profile);
    }
    this.storage.setObject(PROFILES_KEY, profiles.map(serializeProfile));
  }

  getProfile(bundleId: string): AppProfile | undefined {
    const dto = this.storage.getObject<AppProfileDto>(PROFILE_PREFIX + bundleId);
    return dto ? deserializeProfile(dto) : undefined;
  }

  getAllProfiles(): AppProfile[] {
    const dtos = this.storage.getObject<AppProfileDto[]>(PROFILES_KEY) ?? [];
    return dtos.map(deserializeProfile);
  }

  removeProfile(bundleId: string): void {
    this.storage.delete(PROFILE_PREFIX + bundleId);
    const profiles = this.getAllProfiles().filter((p) => p.bundleId !== bundleId);
    this.storage.setObject(PROFILES_KEY, profiles.map(serializeProfile));
  }

  clearAll(): void {
    const allKeys = this.storage.getAllKeys();
    for (const key of allKeys) {
      if (key.startsWith(PROFILE_PREFIX) || key === PROFILES_KEY) {
        this.storage.delete(key);
      }
    }
  }
}

// ── Serialization helpers ─────────────────────────────────

function serializeProfile(profile: AppProfile): AppProfileDto {
  return {
    bundleId: profile.bundleId,
    appName: profile.appName,
    icon: profile.icon,
    isWhitelisted: profile.isWhitelisted,
    filterProfile: profile.filterProfile,
  };
}

function deserializeProfile(dto: AppProfileDto): AppProfile {
  // Validate enum value before casting; default to Default profile if invalid
  const profile = isValidFilterProfile(dto.filterProfile)
    ? dto.filterProfile
    : FilterProfile.Default;
  return AppProfile.reconstitute({
    bundleId: dto.bundleId,
    appName: dto.appName,
    icon: dto.icon,
    isWhitelisted: dto.isWhitelisted,
    filterProfile: profile,
  });
}

/** Singleton */
export const appProfileStorage = new AppProfileStorage();
