import { DnsEncryption } from '@/domain/types/enums';
import { Result, ok, err, ValidationError } from '@/domain/types/Result';

/**
 * Entity representing VPN configuration settings.
 * Controls the behavior of the local VPN tunnel.
 */
export class VpnConfig {
  public readonly dnsServers: readonly string[];
  public readonly allowedApps: readonly string[];
  public readonly disallowedApps: readonly string[];
  public readonly blocklistRules: readonly string[];
  public readonly encryption: DnsEncryption;
  public readonly isAutoStart: boolean;

  private constructor(props: {
    dnsServers: readonly string[];
    allowedApps: readonly string[];
    disallowedApps: readonly string[];
    blocklistRules: readonly string[];
    encryption: DnsEncryption;
    isAutoStart: boolean;
  }) {
    this.dnsServers = Object.freeze([...props.dnsServers]);
    this.allowedApps = Object.freeze([...props.allowedApps]);
    this.disallowedApps = Object.freeze([...props.disallowedApps]);
    this.blocklistRules = Object.freeze([...props.blocklistRules]);
    this.encryption = props.encryption;
    this.isAutoStart = props.isAutoStart;
    Object.freeze(this);
  }

  /**
   * Default DNS servers (AdGuard DNS).
   */
  public static readonly DEFAULT_DNS_SERVERS = ['94.140.14.14', '94.140.15.15'];

  /**
   * Default VPN configuration.
   */
  public static readonly default = new VpnConfig({
    dnsServers: [...VpnConfig.DEFAULT_DNS_SERVERS],
    allowedApps: [],
    disallowedApps: [],
    blocklistRules: [],
    encryption: DnsEncryption.None,
    isAutoStart: false,
  });

  /**
   * Factory method to create a VpnConfig.
   * Returns Result<T> so callers can handle validation errors without try/catch.
   */
  public static create(props: {
    dnsServers?: readonly string[];
    allowedApps?: readonly string[];
    disallowedApps?: readonly string[];
    blocklistRules?: readonly string[];
    encryption?: DnsEncryption;
    isAutoStart?: boolean;
  }): Result<VpnConfig> {
    const dnsServers = props.dnsServers ?? [...VpnConfig.DEFAULT_DNS_SERVERS];

    // Validate DNS servers
    for (const server of dnsServers) {
      if (!VpnConfig.isValidIpAddress(server) && !VpnConfig.isValidDomain(server)) {
        return err(new ValidationError(`Invalid DNS server: ${server}`));
      }
    }

    return ok(
      new VpnConfig({
        dnsServers,
        allowedApps: props.allowedApps ?? [],
        disallowedApps: props.disallowedApps ?? [],
        blocklistRules: props.blocklistRules ?? [],
        encryption: props.encryption ?? DnsEncryption.None,
        isAutoStart: props.isAutoStart ?? false,
      }),
    );
  }

  /**
   * Reconstitute VpnConfig from persistence.
   */
  public static reconstitute(props: {
    dnsServers: readonly string[];
    allowedApps: readonly string[];
    disallowedApps: readonly string[];
    blocklistRules: readonly string[];
    encryption: DnsEncryption;
    isAutoStart: boolean;
  }): VpnConfig {
    return new VpnConfig(props);
  }

  /**
   * Create a new config with updated DNS encryption.
   */
  public withDnsEncryption(encryption: DnsEncryption): VpnConfig {
    return new VpnConfig({
      dnsServers: this.dnsServers,
      allowedApps: this.allowedApps,
      disallowedApps: this.disallowedApps,
      blocklistRules: this.blocklistRules,
      encryption,
      isAutoStart: this.isAutoStart,
    });
  }

  /**
   * Create a new config with updated auto-start.
   */
  public withAutoStart(isAutoStart: boolean): VpnConfig {
    return new VpnConfig({
      dnsServers: this.dnsServers,
      allowedApps: this.allowedApps,
      disallowedApps: this.disallowedApps,
      blocklistRules: this.blocklistRules,
      encryption: this.encryption,
      isAutoStart,
    });
  }

  /**
   * Create a new config with added blocklist rules.
   */
  public withBlocklistRules(rules: readonly string[]): VpnConfig {
    const merged = Array.from(new Set([...this.blocklistRules, ...rules]));
    return new VpnConfig({
      dnsServers: this.dnsServers,
      allowedApps: this.allowedApps,
      disallowedApps: this.disallowedApps,
      blocklistRules: merged,
      encryption: this.encryption,
      isAutoStart: this.isAutoStart,
    });
  }

  /**
   * Create a new config with removed blocklist rules.
   */
  public withoutBlocklistRules(ruleIds: readonly string[]): VpnConfig {
    const ruleSet = new Set(ruleIds);
    const filtered = this.blocklistRules.filter((id) => !ruleSet.has(id));
    return new VpnConfig({
      dnsServers: this.dnsServers,
      allowedApps: this.allowedApps,
      disallowedApps: this.disallowedApps,
      blocklistRules: filtered,
      encryption: this.encryption,
      isAutoStart: this.isAutoStart,
    });
  }

  /**
   * Create a new config with updated allowed/disallowed apps.
   */
  public withAppFilter(
    allowedApps: readonly string[],
    disallowedApps: readonly string[],
  ): VpnConfig {
    return new VpnConfig({
      dnsServers: this.dnsServers,
      allowedApps,
      disallowedApps,
      blocklistRules: this.blocklistRules,
      encryption: this.encryption,
      isAutoStart: this.isAutoStart,
    });
  }

  /**
   * Whether the VPN is using custom DNS servers.
   */
  public get usesCustomDns(): boolean {
    if (this.dnsServers.length !== VpnConfig.DEFAULT_DNS_SERVERS.length) return true;
    return !this.dnsServers.every((server, i) => server === VpnConfig.DEFAULT_DNS_SERVERS[i]);
  }

  /**
   * Whether per-app filtering is enabled.
   */
  public get hasAppFilter(): boolean {
    return this.allowedApps.length > 0 || this.disallowedApps.length > 0;
  }

  /**
   * Get the effective DNS encryption protocol.
   */
  public get dnsEncryption(): DnsEncryption {
    return this.encryption;
  }

  /**
   * Validate IP address format (IPv4).
   */
  private static isValidIpAddress(ip: string): boolean {
    const parts = ip.split('.');
    if (parts.length !== 4) return false;
    return parts.every((part) => {
      const num = parseInt(part, 10);
      return num >= 0 && num <= 255 && part === num.toString();
    });
  }

  /**
   * Basic domain validation.
   */
  private static isValidDomain(domain: string): boolean {
    const domainRegex =
      /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)*[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;
    return domainRegex.test(domain.toLowerCase());
  }
}
