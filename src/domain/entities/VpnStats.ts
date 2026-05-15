import { Result, ok, err, ValidationError } from '@/domain/types/Result';

/**
 * Value object for domain-level statistics in the blocked request breakdown.
 */
export interface DomainStat {
  domain: string;
  count: number;
  bytesSaved: number;
}

/**
 * Value object for per-app statistics breakdown.
 */
export interface AppStat {
  bundleId: string;
  appName: string;
  blockedCount: number;
  bytesSaved: number;
}

/**
 * Entity representing VPN statistics snapshot.
 * Computed from BlockedRequest logs — not directly persisted as a single record.
 */
export class VpnStats {
  public readonly blockedCount: number;
  public readonly totalRequests: number;
  public readonly bytesSaved: number;
  public readonly activeConnections: number;
  public readonly blockedPerSecond: number;
  public readonly topBlockedDomains: readonly DomainStat[];
  public readonly perAppBreakdown: readonly AppStat[];

  private constructor(props: {
    blockedCount: number;
    totalRequests: number;
    bytesSaved: number;
    activeConnections: number;
    blockedPerSecond: number;
    topBlockedDomains: readonly DomainStat[];
    perAppBreakdown: readonly AppStat[];
  }) {
    this.blockedCount = props.blockedCount;
    this.totalRequests = props.totalRequests;
    this.bytesSaved = props.bytesSaved;
    this.activeConnections = props.activeConnections;
    this.blockedPerSecond = props.blockedPerSecond;
    this.topBlockedDomains = Object.freeze([...props.topBlockedDomains]);
    this.perAppBreakdown = Object.freeze([...props.perAppBreakdown]);
    Object.freeze(this);
  }

  /**
   * Factory method to create VpnStats.
   * Returns Result<T> so callers can handle validation errors without try/catch.
   */
  public static create(props: {
    blockedCount: number;
    totalRequests: number;
    bytesSaved: number;
    activeConnections: number;
    blockedPerSecond?: number;
    topBlockedDomains?: readonly DomainStat[];
    perAppBreakdown?: readonly AppStat[];
  }): Result<VpnStats> {
    if (props.blockedCount < 0) {
      return err(new ValidationError('blockedCount cannot be negative'));
    }
    if (props.totalRequests < 0) {
      return err(new ValidationError('totalRequests cannot be negative'));
    }
    if (props.bytesSaved < 0) {
      return err(new ValidationError('bytesSaved cannot be negative'));
    }

    return ok(
      new VpnStats({
        blockedCount: props.blockedCount,
        totalRequests: props.totalRequests,
        bytesSaved: props.bytesSaved,
        activeConnections: props.activeConnections,
        blockedPerSecond: props.blockedPerSecond ?? 0,
        topBlockedDomains: props.topBlockedDomains ?? [],
        perAppBreakdown: props.perAppBreakdown ?? [],
      }),
    );
  }

  /**
   * Reconstitute VpnStats from persistence or real-time data.
   */
  public static reconstitute(props: {
    blockedCount: number;
    totalRequests: number;
    bytesSaved: number;
    activeConnections: number;
    blockedPerSecond: number;
    topBlockedDomains: readonly DomainStat[];
    perAppBreakdown: readonly AppStat[];
  }): VpnStats {
    return new VpnStats(props);
  }

  /**
   * Empty stats snapshot (VPN disconnected state).
   */
  public static readonly empty = new VpnStats({
    blockedCount: 0,
    totalRequests: 0,
    bytesSaved: 0,
    activeConnections: 0,
    blockedPerSecond: 0,
    topBlockedDomains: [],
    perAppBreakdown: [],
  });

  /**
   * Block rate as a percentage (0-100).
   */
  public get blockRate(): number {
    if (this.totalRequests === 0) return 0;
    return Math.round((this.blockedCount / this.totalRequests) * 100 * 100) / 100;
  }

  /**
   * Bytes saved in human-readable format (KB, MB, GB).
   */
  public get bytesSavedFormatted(): string {
    return VpnStats.formatBytes(this.bytesSaved);
  }

  /**
   * Merge two stats snapshots (e.g., for aggregation).
   */
  public merge(other: VpnStats): VpnStats {
    const domainMap = new Map<string, DomainStat>();
    for (const d of [...this.topBlockedDomains, ...other.topBlockedDomains]) {
      const existing = domainMap.get(d.domain);
      if (existing) {
        domainMap.set(d.domain, {
          domain: d.domain,
          count: existing.count + d.count,
          bytesSaved: existing.bytesSaved + d.bytesSaved,
        });
      } else {
        domainMap.set(d.domain, { ...d });
      }
    }

    const appMap = new Map<string, AppStat>();
    for (const a of [...this.perAppBreakdown, ...other.perAppBreakdown]) {
      const existing = appMap.get(a.bundleId);
      if (existing) {
        appMap.set(a.bundleId, {
          bundleId: a.bundleId,
          appName: a.appName,
          blockedCount: existing.blockedCount + a.blockedCount,
          bytesSaved: existing.bytesSaved + a.bytesSaved,
        });
      } else {
        appMap.set(a.bundleId, { ...a });
      }
    }

    return new VpnStats({
      blockedCount: this.blockedCount + other.blockedCount,
      totalRequests: this.totalRequests + other.totalRequests,
      bytesSaved: this.bytesSaved + other.bytesSaved,
      activeConnections: Math.max(this.activeConnections, other.activeConnections),
      blockedPerSecond: this.blockedPerSecond + other.blockedPerSecond,
      topBlockedDomains: Array.from(domainMap.values()).sort((a, b) => b.count - a.count),
      perAppBreakdown: Array.from(appMap.values()).sort((a, b) => b.blockedCount - a.blockedCount),
    });
  }

  /**
   * Create a new stats snapshot with one more blocked request.
   */
  public withIncrementedBlocked(): VpnStats {
    return new VpnStats({
      ...this,
      blockedCount: this.blockedCount + 1,
      totalRequests: this.totalRequests + 1,
      bytesSaved: this.bytesSaved + 75_000, // Estimated average ad size
    });
  }

  /**
   * Format bytes to human-readable string.
   */
  public static formatBytes(bytes: number): string {
    if (bytes === 0) return '0 B';
    const units = ['B', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(1024));
    const value = bytes / Math.pow(1024, i);
    return `${value.toFixed(i === 0 ? 0 : 1)} ${units[i]}`;
  }
}
