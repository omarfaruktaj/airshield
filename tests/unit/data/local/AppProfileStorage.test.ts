import { AppProfileStorage } from '@/data/local/AppProfileStorage';
import { MmkvStorage } from '@/data/local/MmkvStorage';
import { AppProfile } from '@/domain/entities/AppProfile';
import { FilterProfile } from '@/domain/types/enums';

describe('AppProfileStorage', () => {
  let storage: AppProfileStorage;
  let mmkv: MmkvStorage;

  beforeEach(() => {
    mmkv = new MmkvStorage('test_profiles');
    storage = new AppProfileStorage(mmkv);
  });

  // ── Save & Get ───────────────────────────────────────────────────────

  describe('saveProfile() / getProfile()', () => {
    it('should save and retrieve a profile by bundleId', () => {
      const profile = AppProfile.reconstitute({
        bundleId: 'com.example.app',
        appName: 'Example App',
        icon: '📱',
        isWhitelisted: false,
        filterProfile: FilterProfile.Default,
      });

      storage.saveProfile(profile);

      const retrieved = storage.getProfile('com.example.app');
      expect(retrieved).toBeDefined();
      expect(retrieved!.bundleId).toBe('com.example.app');
      expect(retrieved!.appName).toBe('Example App');
      expect(retrieved!.icon).toBe('📱');
      expect(retrieved!.filterProfile).toBe(FilterProfile.Default);
    });

    it('should return undefined for non-existent bundleId', () => {
      expect(storage.getProfile('com.nonexistent.app')).toBeUndefined();
    });

    it('should update existing profile with same bundleId', () => {
      const profile1 = AppProfile.reconstitute({
        bundleId: 'com.example.app',
        appName: 'App v1',
        icon: '',
        isWhitelisted: false,
        filterProfile: FilterProfile.Default,
      });
      const profile2 = AppProfile.reconstitute({
        bundleId: 'com.example.app',
        appName: 'App v2',
        icon: '🛡️',
        isWhitelisted: true,
        filterProfile: FilterProfile.Strict,
      });

      storage.saveProfile(profile1);
      storage.saveProfile(profile2);

      const retrieved = storage.getProfile('com.example.app');
      expect(retrieved!.appName).toBe('App v2');
      expect(retrieved!.isWhitelisted).toBe(true);
      expect(retrieved!.filterProfile).toBe(FilterProfile.Strict);
    });
  });

  // ── Get All Profiles ─────────────────────────────────────────────────

  describe('getAllProfiles()', () => {
    it('should return all stored profiles', () => {
      const p1 = AppProfile.reconstitute({
        bundleId: 'com.app1',
        appName: 'App 1',
        icon: '',
        isWhitelisted: false,
        filterProfile: FilterProfile.Default,
      });
      const p2 = AppProfile.reconstitute({
        bundleId: 'com.app2',
        appName: 'App 2',
        icon: '',
        isWhitelisted: true,
        filterProfile: FilterProfile.None,
      });

      storage.saveProfile(p1);
      storage.saveProfile(p2);

      const profiles = storage.getAllProfiles();
      expect(profiles).toHaveLength(2);
    });

    it('should return empty array when no profiles stored', () => {
      expect(storage.getAllProfiles()).toEqual([]);
    });
  });

  // ── Remove Profile ───────────────────────────────────────────────────

  describe('removeProfile()', () => {
    it('should remove a profile by bundleId', () => {
      const profile = AppProfile.reconstitute({
        bundleId: 'com.example.app',
        appName: 'Test',
        icon: '',
        isWhitelisted: false,
        filterProfile: FilterProfile.Default,
      });

      storage.saveProfile(profile);
      storage.removeProfile('com.example.app');

      expect(storage.getProfile('com.example.app')).toBeUndefined();
      expect(storage.getAllProfiles()).toHaveLength(0);
    });

    it('should not throw when removing non-existent profile', () => {
      expect(() => storage.removeProfile('com.nonexistent.app')).not.toThrow();
    });
  });

  // ── Filter Profile ───────────────────────────────────────────────────

  describe('filterProfile', () => {
    it('should store and retrieve Strict filter profile', () => {
      const profile = AppProfile.reconstitute({
        bundleId: 'com.strict.app',
        appName: 'Strict App',
        icon: '',
        isWhitelisted: false,
        filterProfile: FilterProfile.Strict,
      });

      storage.saveProfile(profile);

      const retrieved = storage.getProfile('com.strict.app');
      expect(retrieved!.filterProfile).toBe(FilterProfile.Strict);
      expect(retrieved!.usesStrictFiltering).toBe(true);
    });

    it('should store and retrieve None (bypass) filter profile', () => {
      const profile = AppProfile.reconstitute({
        bundleId: 'com.bypass.app',
        appName: 'Bypass App',
        icon: '',
        isWhitelisted: true,
        filterProfile: FilterProfile.None,
      });

      storage.saveProfile(profile);

      const retrieved = storage.getProfile('com.bypass.app');
      expect(retrieved!.filterProfile).toBe(FilterProfile.None);
      expect(retrieved!.bypassesVpn).toBe(true);
    });
  });

  // ── Clear All ────────────────────────────────────────────────────────

  describe('clearAll()', () => {
    it('should remove all profiles and individual keys', () => {
      const p1 = AppProfile.reconstitute({
        bundleId: 'com.app1',
        appName: 'App 1',
        icon: '',
        isWhitelisted: false,
        filterProfile: FilterProfile.Default,
      });
      const p2 = AppProfile.reconstitute({
        bundleId: 'com.app2',
        appName: 'App 2',
        icon: '',
        isWhitelisted: true,
        filterProfile: FilterProfile.Strict,
      });

      storage.saveProfile(p1);
      storage.saveProfile(p2);
      storage.clearAll();

      expect(storage.getAllProfiles()).toEqual([]);
      expect(storage.getProfile('com.app1')).toBeUndefined();
      expect(storage.getProfile('com.app2')).toBeUndefined();
    });
  });
});
