import { VpnConfig } from '@/domain/entities/VpnConfig';
import { DnsEncryption } from '@/domain/types/enums';

describe('VpnConfig Entity', () => {
  // ── Factory: create() ────────────────────────────────────────────────

  describe('create()', () => {
    it('should create a VpnConfig with default values', () => {
      const result = VpnConfig.create({});

      expect(result.ok).toBe(true);
      if (result.ok) {
        const config = result.value;
        expect(config.dnsServers).toEqual(VpnConfig.DEFAULT_DNS_SERVERS);
        expect(config.allowedApps).toEqual([]);
        expect(config.disallowedApps).toEqual([]);
        expect(config.blocklistRules).toEqual([]);
        expect(config.encryption).toBe(DnsEncryption.None);
        expect(config.isAutoStart).toBe(false);
      }
    });

    it('should create a VpnConfig with custom DNS servers', () => {
      const result = VpnConfig.create({
        dnsServers: ['1.1.1.1', '8.8.8.8'],
      });

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value.dnsServers).toEqual(['1.1.1.1', '8.8.8.8']);
      }
    });

    it('should create a VpnConfig with DoH enabled', () => {
      const result = VpnConfig.create({ encryption: DnsEncryption.Doh });

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value.encryption).toBe(DnsEncryption.Doh);
        expect(result.value.dnsEncryption).toBe(DnsEncryption.Doh);
      }
    });

    it('should create a VpnConfig with auto-start enabled', () => {
      const result = VpnConfig.create({ isAutoStart: true });

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value.isAutoStart).toBe(true);
      }
    });

    it('should create a VpnConfig with allowed apps', () => {
      const result = VpnConfig.create({
        allowedApps: ['com.app1', 'com.app2'],
      });

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value.allowedApps).toEqual(['com.app1', 'com.app2']);
        expect(result.value.hasAppFilter).toBe(true);
      }
    });

    it('should create a VpnConfig with blocklist rules', () => {
      const result = VpnConfig.create({
        blocklistRules: ['ads.com', 'tracker.com'],
      });

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value.blocklistRules).toEqual(['ads.com', 'tracker.com']);
      }
    });

    it('should fail with invalid DNS server IP', () => {
      const result = VpnConfig.create({
        dnsServers: ['!!!invalid!!!'],
      });

      expect(result.ok).toBe(false);
    });

    it('should fail with invalid DNS server domain', () => {
      const result = VpnConfig.create({
        dnsServers: ['!!invalid!!'],
      });

      expect(result.ok).toBe(false);
    });

    it('should accept valid domain as DNS server', () => {
      const result = VpnConfig.create({
        dnsServers: ['dns.example.com'],
      });

      expect(result.ok).toBe(true);
    });
  });

  // ── Factory: reconstitute() ─────────────────────────────────────────

  describe('reconstitute()', () => {
    it('should restore VpnConfig from persistence data', () => {
      const config = VpnConfig.reconstitute({
        dnsServers: ['1.1.1.1'],
        allowedApps: ['com.app1'],
        disallowedApps: [],
        blocklistRules: ['ads.com'],
        encryption: DnsEncryption.Doh,
        isAutoStart: true,
      });

      expect(config.dnsServers).toEqual(['1.1.1.1']);
      expect(config.allowedApps).toEqual(['com.app1']);
      expect(config.encryption).toBe(DnsEncryption.Doh);
      expect(config.isAutoStart).toBe(true);
    });

    it('should restore without validation', () => {
      // reconstitute allows empty dns servers (no validation)
      const config = VpnConfig.reconstitute({
        dnsServers: [],
        allowedApps: [],
        disallowedApps: [],
        blocklistRules: [],
        encryption: DnsEncryption.None,
        isAutoStart: false,
      });

      expect(config.dnsServers).toEqual([]);
    });
  });

  // ── Immutability ────────────────────────────────────────────────────

  describe('immutability', () => {
    it('should be frozen after creation', () => {
      const result = VpnConfig.create({});

      if (result.ok) {
        expect(Object.isFrozen(result.value)).toBe(true);
      }
    });
  });

  // ── Computed Getters ────────────────────────────────────────────────

  describe('computed getters', () => {
    it('usesCustomDns should return false for default DNS', () => {
      const result = VpnConfig.create({});

      if (result.ok) {
        expect(result.value.usesCustomDns).toBe(false);
      }
    });

    it('usesCustomDns should return true for non-default DNS', () => {
      const result = VpnConfig.create({ dnsServers: ['1.1.1.1'] });

      if (result.ok) {
        expect(result.value.usesCustomDns).toBe(true);
      }
    });

    it('hasAppFilter should return false when no app filters', () => {
      const result = VpnConfig.create({});

      if (result.ok) {
        expect(result.value.hasAppFilter).toBe(false);
      }
    });

    it('hasAppFilter should return true when allowedApps set', () => {
      const result = VpnConfig.create({ allowedApps: ['com.app1'] });

      if (result.ok) {
        expect(result.value.hasAppFilter).toBe(true);
      }
    });

    it('dnsEncryption should return Doh when encryption is Doh', () => {
      const result = VpnConfig.create({ encryption: DnsEncryption.Doh });

      if (result.ok) {
        expect(result.value.dnsEncryption).toBe(DnsEncryption.Doh);
      }
    });

    it('dnsEncryption should return None when encryption is None', () => {
      const result = VpnConfig.create({ encryption: DnsEncryption.None });

      if (result.ok) {
        expect(result.value.dnsEncryption).toBe(DnsEncryption.None);
      }
    });
  });

  // ── withXxx() Methods ──────────────────────────────────────────────

  describe('withDnsEncryption()', () => {
    it('should return a new config with updated encryption setting', () => {
      const result = VpnConfig.create({ encryption: DnsEncryption.None });

      if (result.ok) {
        const updated = result.value.withDnsEncryption(DnsEncryption.Doh);

        expect(result.value.encryption).toBe(DnsEncryption.None);
        expect(updated.encryption).toBe(DnsEncryption.Doh);
      }
    });
  });

  describe('withAutoStart()', () => {
    it('should return a new config with updated auto-start', () => {
      const result = VpnConfig.create({ isAutoStart: false });

      if (result.ok) {
        const updated = result.value.withAutoStart(true);

        expect(result.value.isAutoStart).toBe(false);
        expect(updated.isAutoStart).toBe(true);
      }
    });
  });

  describe('withBlocklistRules()', () => {
    it('should merge new rules and deduplicate', () => {
      const result = VpnConfig.create({ blocklistRules: ['ads.com'] });

      if (result.ok) {
        const updated = result.value.withBlocklistRules(['ads.com', 'tracker.com']);

        expect(updated.blocklistRules).toEqual(['ads.com', 'tracker.com']);
      }
    });
  });

  describe('withoutBlocklistRules()', () => {
    it('should remove specified rules', () => {
      const result = VpnConfig.create({ blocklistRules: ['ads.com', 'tracker.com'] });

      if (result.ok) {
        const updated = result.value.withoutBlocklistRules(['ads.com']);

        expect(updated.blocklistRules).toEqual(['tracker.com']);
      }
    });
  });

  describe('withAppFilter()', () => {
    it('should update both allowed and disallowed apps', () => {
      const result = VpnConfig.create({});

      if (result.ok) {
        const updated = result.value.withAppFilter(['com.app1'], []);

        expect(updated.allowedApps).toEqual(['com.app1']);
        expect(updated.disallowedApps).toEqual([]);
      }
    });
  });

  // ── Static Defaults ────────────────────────────────────────────────

  describe('static defaults', () => {
    it('should have correct default DNS servers', () => {
      expect(VpnConfig.DEFAULT_DNS_SERVERS).toEqual(['94.140.14.14', '94.140.15.15']);
    });

    it('should have a default static instance', () => {
      expect(VpnConfig.default.dnsServers).toEqual(VpnConfig.DEFAULT_DNS_SERVERS);
      expect(VpnConfig.default.encryption).toBe(DnsEncryption.None);
    });
  });
});
