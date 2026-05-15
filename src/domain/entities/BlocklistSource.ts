import { BlocklistFormat, BlocklistCategory } from '@/domain/types/enums';
import { Result, ok, err, ValidationError } from '@/domain/types/Result';

/**
 * Entity representing an external blocklist source.
 * These are remote lists that can be fetched and imported into the filter rules.
 */
export class BlocklistSource {
  public readonly id: string;
  public readonly name: string;
  public readonly url: string;
  public readonly format: BlocklistFormat;
  public readonly lastUpdated: Date | null;
  public readonly entryCount: number;
  public readonly isEnabled: boolean;
  public readonly category: BlocklistCategory;

  private constructor(props: {
    id: string;
    name: string;
    url: string;
    format: BlocklistFormat;
    lastUpdated: Date | null;
    entryCount: number;
    isEnabled: boolean;
    category: BlocklistCategory;
  }) {
    this.id = props.id;
    this.name = props.name;
    this.url = props.url;
    this.format = props.format;
    this.lastUpdated = props.lastUpdated;
    this.entryCount = props.entryCount;
    this.isEnabled = props.isEnabled;
    this.category = props.category;
    Object.freeze(this);
  }

  /**
   * Factory method to create a new BlocklistSource.
   * Returns Result<T> so callers can handle validation errors without try/catch.
   */
  public static create(props: {
    id: string;
    name: string;
    url: string;
    format?: BlocklistFormat;
    lastUpdated?: Date | null;
    entryCount?: number;
    isEnabled?: boolean;
    category?: BlocklistCategory;
  }): Result<BlocklistSource> {
    if (!props.name.trim()) {
      return err(new ValidationError('BlocklistSource name cannot be empty'));
    }

    if (!BlocklistSource.isValidUrl(props.url)) {
      return err(new ValidationError(`Invalid URL: ${props.url}`));
    }

    return ok(
      new BlocklistSource({
        id: props.id,
        name: props.name.trim(),
        url: props.url.trim(),
        format: props.format ?? BlocklistFormat.Domains,
        lastUpdated: props.lastUpdated ?? null,
        entryCount: props.entryCount ?? 0,
        isEnabled: props.isEnabled ?? true,
        category: props.category ?? BlocklistCategory.Custom,
      }),
    );
  }

  /**
   * Reconstitute a BlocklistSource from persistence.
   */
  public static reconstitute(props: {
    id: string;
    name: string;
    url: string;
    format: BlocklistFormat;
    lastUpdated: Date | null;
    entryCount: number;
    isEnabled: boolean;
    category: BlocklistCategory;
  }): BlocklistSource {
    return new BlocklistSource(props);
  }

  /**
   * Create a new source with toggled enabled state.
   */
  public withEnabled(isEnabled: boolean): BlocklistSource {
    return new BlocklistSource({
      id: this.id,
      name: this.name,
      url: this.url,
      format: this.format,
      lastUpdated: this.lastUpdated,
      entryCount: this.entryCount,
      isEnabled,
      category: this.category,
    });
  }

  /**
   * Create a new source with updated metadata after a successful fetch.
   */
  public withUpdate(entryCount: number): BlocklistSource {
    return new BlocklistSource({
      id: this.id,
      name: this.name,
      url: this.url,
      format: this.format,
      lastUpdated: new Date(),
      entryCount,
      isEnabled: this.isEnabled,
      category: this.category,
    });
  }

  /**
   * Whether this source has been fetched at least once.
   */
  public get hasBeenFetched(): boolean {
    return this.lastUpdated !== null;
  }

  /**
   * Whether the source data is stale (older than 24 hours).
   */
  public get isStale(): boolean {
    if (!this.lastUpdated) return true;
    const staleThreshold = 24 * 60 * 60 * 1000; // 24 hours
    return Date.now() - this.lastUpdated.getTime() > staleThreshold;
  }

  /**
   * Basic URL validation.
   */
  private static isValidUrl(url: string): boolean {
    try {
      new URL(url);
      return true;
    } catch {
      return false;
    }
  }
}
