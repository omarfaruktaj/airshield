import { AppProfile } from '@/domain/entities/AppProfile';
import { FilterProfile } from '@/domain/types/enums';

describe('AppProfile Entity', () => {
  // ── Factory: create() ────────────────────────────────────────────────

  describe('create()', () => {
    it('should create a valid AppProfile with required fields', () => {
      const result = AppProfile.create({
        bundleId: 'com.example.app',
        appName: 'Example App',
      });

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value.bundleId).toBe('com.example.app');
        expect(result.value.appName).toBe('Example App');
        expect(result.value.icon).toBe('');
        expect(result.value.isWhitelisted).toBe(false);
        expect(result.value.filterProfile).toBe(FilterProfile.Default);
      }
    });

    it('should create an AppProfile with all optional fields', () => {
      const result = AppProfile.create({
        bundleId: 'com.example.app',
        appName: 'Example App',
        icon: '🛡️',
        isWhitelisted: true,
        filterProfile: FilterProfile.Strict,
      });

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value.icon).toBe('🛡️');
        expect(result.value.isWhitelisted).toBe(true);
        expect(result.value.filterProfile).toBe(FilterProfile.Strict);
      }
    });

    it('should trim bundleId whitespace', () => {
      const result = AppProfile.create({
        bundleId: '  com.example.app  ',
        appName: 'Test',
      });

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value.bundleId).toBe('com.example.app');
      }
    });

    it('should trim appName whitespace', () => {
      const result = AppProfile.create({
        bundleId: 'com.example.app',
        appName: '  Test App  ',
      });

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value.appName).toBe('Test App');
      }
    });

    it('should fail when bundleId is empty', () => {
      const result = AppProfile.create({
        bundleId: '',
        appName: 'Test',
      });

      expect(result.ok).toBe(false);
    });

    it('should fail when bundleId is whitespace only', () => {
      const result = AppProfile.create({
        bundleId: '   ',
        appName: 'Test',
      });

      expect(result.ok).toBe(false);
    });

    it('should fail when appName is empty', () => {
      const result = AppProfile.create({
        bundleId: 'com.example.app',
        appName: '',
      });

      expect(result.ok).toBe(false);
    });

    it('should fail when appName is whitespace only', () => {
      const result = AppProfile.create({
        bundleId: 'com.example.app',
        appName: '   ',
      });

      expect(result.ok).toBe(false);
    });
  });

  // ── Factory: reconstitute() ─────────────────────────────────────────

  describe('reconstitute()', () => {
    it('should restore from persistence data', () => {
      const profile = AppProfile.reconstitute({
        bundleId: 'com.test.app',
        appName: 'Test',
        icon: '📱',
        isWhitelisted: true,
        filterProfile: FilterProfile.None,
      });

      expect(profile.bundleId).toBe('com.test.app');
      expect(profile.icon).toBe('📱');
      expect(profile.filterProfile).toBe(FilterProfile.None);
    });
  });

  // ── Immutability ────────────────────────────────────────────────────

  describe('immutability', () => {
    it('should be frozen after creation', () => {
      const result = AppProfile.create({
        bundleId: 'com.example.app',
        appName: 'Test',
      });

      if (result.ok) {
        expect(Object.isFrozen(result.value)).toBe(true);
      }
    });
  });

  // ── withWhitelisted() ──────────────────────────────────────────────

  describe('withWhitelisted()', () => {
    it('should return a new profile with updated whitelist status', () => {
      const result = AppProfile.create({
        bundleId: 'com.example.app',
        appName: 'Test',
        isWhitelisted: false,
      });

      if (result.ok) {
        const updated = result.value.withWhitelisted(true);

        expect(result.value.isWhitelisted).toBe(false); // original unchanged
        expect(updated.isWhitelisted).toBe(true);
        expect(updated.bundleId).toBe(result.value.bundleId);
      }
    });
  });

  // ── withFilterProfile() ────────────────────────────────────────────

  describe('withFilterProfile()', () => {
    it('should return a new profile with updated filter profile', () => {
      const result = AppProfile.create({
        bundleId: 'com.example.app',
        appName: 'Test',
        filterProfile: FilterProfile.Default,
      });

      if (result.ok) {
        const updated = result.value.withFilterProfile(FilterProfile.Strict);

        expect(result.value.filterProfile).toBe(FilterProfile.Default);
        expect(updated.filterProfile).toBe(FilterProfile.Strict);
      }
    });
  });

  // ── Computed Getters ────────────────────────────────────────────────

  describe('computed getters', () => {
    it('bypassesVpn should be true when filterProfile is None', () => {
      const profile = AppProfile.reconstitute({
        bundleId: 'com.app',
        appName: 'App',
        icon: '',
        isWhitelisted: false,
        filterProfile: FilterProfile.None,
      });
      expect(profile.bypassesVpn).toBe(true);
    });

    it('bypassesVpn should be false when filterProfile is Default', () => {
      const profile = AppProfile.reconstitute({
        bundleId: 'com.app',
        appName: 'App',
        icon: '',
        isWhitelisted: false,
        filterProfile: FilterProfile.Default,
      });
      expect(profile.bypassesVpn).toBe(false);
    });

    it('usesStrictFiltering should be true when filterProfile is Strict', () => {
      const profile = AppProfile.reconstitute({
        bundleId: 'com.app',
        appName: 'App',
        icon: '',
        isWhitelisted: false,
        filterProfile: FilterProfile.Strict,
      });
      expect(profile.usesStrictFiltering).toBe(true);
    });

    it('usesStrictFiltering should be false for Default profile', () => {
      const profile = AppProfile.reconstitute({
        bundleId: 'com.app',
        appName: 'App',
        icon: '',
        isWhitelisted: false,
        filterProfile: FilterProfile.Default,
      });
      expect(profile.usesStrictFiltering).toBe(false);
    });
  });
});
