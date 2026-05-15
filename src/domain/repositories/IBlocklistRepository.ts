import { BlocklistSource } from '@/domain/entities';
import { BlocklistFormat, BlocklistCategory } from '@/domain/types/enums';
import { Result } from '@/domain/types/Result';

/**
 * Repository interface for managing external blocklist sources.
 */
export interface IBlocklistRepository {
  /**
   * Fetch and parse a remote blocklist.
   * Returns the parsed domain entries.
   */
  fetchBlocklist(sourceId: string): Promise<Result<string[]>>;

  /**
   * Update a blocklist source with freshly fetched data.
   * Saves the updated source metadata and returns the entry count.
   */
  updateBlocklist(sourceId: string): Promise<Result<BlocklistSource>>;

  /**
   * Get all configured blocklist sources.
   */
  getSources(): Promise<Result<BlocklistSource[]>>;

  /**
   * Get only enabled blocklist sources.
   */
  getEnabledSources(): Promise<Result<BlocklistSource[]>>;

  /**
   * Add a new blocklist source.
   */
  addSource(props: {
    name: string;
    url: string;
    format?: BlocklistFormat;
    category?: BlocklistCategory;
  }): Promise<Result<BlocklistSource>>;

  /**
   * Remove a blocklist source by ID.
   */
  removeSource(sourceId: string): Promise<Result<void>>;

  /**
   * Toggle a blocklist source's enabled state.
   */
  toggleSource(sourceId: string): Promise<Result<BlocklistSource>>;

  /**
   * Update all enabled blocklists.
   * Returns the list of updated sources.
   */
  updateAllEnabled(): Promise<Result<BlocklistSource[]>>;

  /**
   * Parse a raw blocklist content according to its format.
   * Extracts domain entries from various blocklist formats.
   */
  parseBlocklist(content: string, format: BlocklistFormat): string[];

  /**
   * Initialize the repository with default blocklist sources if empty.
   */
  initializeDefaultBlocklists(): Promise<Result<void>>;
}
