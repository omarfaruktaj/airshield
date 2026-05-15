import { Result, ok, err, ValidationError } from '@/domain/types/Result';

/**
 * Entity representing a single blocked request log entry.
 * This is an immutable record of a network request that was blocked by the VPN.
 */
export class BlockedRequest {
  public readonly id: string;
  public readonly domain: string;
  public readonly appBundleId: string;
  public readonly timestamp: Date;
  public readonly ruleId: string;
  public readonly bytesSaved: number;

  private constructor(props: {
    id: string;
    domain: string;
    appBundleId: string;
    timestamp: Date;
    ruleId: string;
    bytesSaved: number;
  }) {
    this.id = props.id;
    this.domain = props.domain;
    this.appBundleId = props.appBundleId;
    this.timestamp = props.timestamp;
    this.ruleId = props.ruleId;
    this.bytesSaved = props.bytesSaved;
    Object.freeze(this);
  }

  /**
   * Factory method to create a new BlockedRequest.
   * Returns Result<T> so callers can handle validation errors without try/catch.
   */
  public static create(props: {
    id: string;
    domain: string;
    appBundleId: string;
    timestamp?: Date;
    ruleId: string;
    bytesSaved?: number;
  }): Result<BlockedRequest> {
    if (!props.domain.trim()) {
      return err(new ValidationError('BlockedRequest domain cannot be empty'));
    }

    return ok(
      new BlockedRequest({
        id: props.id,
        domain: props.domain.trim().toLowerCase(),
        appBundleId: props.appBundleId,
        timestamp: props.timestamp ?? new Date(),
        ruleId: props.ruleId,
        bytesSaved: props.bytesSaved ?? 0,
      }),
    );
  }

  /**
   * Reconstitute a BlockedRequest from persistence.
   */
  public static reconstitute(props: {
    id: string;
    domain: string;
    appBundleId: string;
    timestamp: Date;
    ruleId: string;
    bytesSaved: number;
  }): BlockedRequest {
    return new BlockedRequest(props);
  }

  /**
   * Estimated bytes saved per ad request (average banner ad size).
   */
  public static readonly AVERAGE_AD_SIZE_BYTES = 75_000;

  /**
   * Check if this blocked request was from a specific app.
   */
  public isFromApp(bundleId: string): boolean {
    return this.appBundleId === bundleId;
  }

  /**
   * Check if this blocked request occurred within a given time range.
   */
  public isInRange(start: Date, end: Date): boolean {
    return this.timestamp >= start && this.timestamp <= end;
  }
}
