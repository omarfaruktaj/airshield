import { IBlocklistRepository } from '@/domain/repositories/IBlocklistRepository';
import { BlocklistSource } from '@/domain/entities/BlocklistSource';
import { BlocklistFormat, BlocklistCategory, FilterRuleType } from '@/domain/types/enums';
import { Result, ok, err, NetworkError, ValidationError, unwrap } from '@/domain/types/Result';

/**
 * Mock implementation of IBlocklistRepository for testing.
 * Stores sources in memory and allows configurable behavior.
 */
export class MockBlocklistRepository implements IBlocklistRepository {
  // ── Configurable State ──────────────────────────────────────────────

  private _sources: Map<string, BlocklistSource> = new Map();
  private _fetchResults: Map<string, string[]> = new Map();
  private _fetchShouldFail = false;
  private _updateShouldFail = false;
  private _filterRuleRepo: any = null; // Optional filter rule repository for integration

  // ── Call Tracking ───────────────────────────────────────────────────

  public fetchBlocklistCalls: string[] = [];
  public updateBlocklistCalls: string[] = [];
  public addSourceCalls: Array<{
    name: string;
    url: string;
    format?: BlocklistFormat;
    category?: BlocklistCategory;
  }> = [];
  public removeSourceCalls: string[] = [];
  public toggleSourceCalls: string[] = [];

  /**
   * Inject filter rule repository for integration testing.
   */
  setFilterRuleRepository(repo: any): void {
    this._filterRuleRepo = repo;
  }

  // ── Seed Helpers ────────────────────────────────────────────────────

  /** Pre-populate a source. */
  addMockSource(source: BlocklistSource): void {
    this._sources.set(source.id, source);
  }

  /** Set the domains that fetchBlocklist will return for a given sourceId. */
  setFetchResult(sourceId: string, domains: string[]): void {
    this._fetchResults.set(sourceId, domains);
  }

  /** Make fetch/update operations fail. */
  setShouldFail(fetch: boolean, update: boolean): void {
    this._fetchShouldFail = fetch;
    this._updateShouldFail = update;
  }

  /** Reset all state and call tracking. */
  reset(): void {
    this._sources.clear();
    this._fetchResults.clear();
    this._fetchShouldFail = false;
    this._updateShouldFail = false;
    this.fetchBlocklistCalls = [];
    this.updateBlocklistCalls = [];
    this.addSourceCalls = [];
    this.removeSourceCalls = [];
    this.toggleSourceCalls = [];
  }

  // ── IBlocklistRepository Implementation ─────────────────────────────

  async fetchBlocklist(sourceId: string): Promise<Result<string[]>> {
    this.fetchBlocklistCalls.push(sourceId);

    if (this._fetchShouldFail) {
      return err(new NetworkError('Failed to fetch blocklist'));
    }

    const domains = this._fetchResults.get(sourceId) ?? [];
    return ok(domains);
  }

  async updateBlocklist(sourceId: string): Promise<Result<BlocklistSource>> {
    this.updateBlocklistCalls.push(sourceId);

    if (this._updateShouldFail) {
      return err(new NetworkError('Failed to update blocklist'));
    }

    const source = this._sources.get(sourceId);
    if (!source) {
      return err(new ValidationError(`Source not found: ${sourceId}`));
    }

    const domains = this._fetchResults.get(sourceId) ?? [];
    
    // If filter rule repo is injected, update rules like the real implementation does
    if (this._filterRuleRepo) {
      await this._filterRuleRepo.removeRulesBySource(source.name);
      await this._filterRuleRepo.importRules(source.name, domains, FilterRuleType.Block);
    }

    const updated = source.withUpdate(domains.length);
    this._sources.set(sourceId, updated);
    return ok(updated);
  }

  async getSources(): Promise<Result<BlocklistSource[]>> {
    return ok(Array.from(this._sources.values()));
  }

  async getEnabledSources(): Promise<Result<BlocklistSource[]>> {
    return ok(Array.from(this._sources.values()).filter((s) => s.isEnabled));
  }

  async addSource(props: {
    name: string;
    url: string;
    format?: BlocklistFormat;
    category?: BlocklistCategory;
  }): Promise<Result<BlocklistSource>> {
    this.addSourceCalls.push(props);

    const source = unwrap(
      BlocklistSource.create({
        id: `mock_${Date.now()}`,
        name: props.name,
        url: props.url,
        format: props.format,
        category: props.category,
      }),
    );

    this._sources.set(source.id, source);
    return ok(source);
  }

  async removeSource(sourceId: string): Promise<Result<void>> {
    this.removeSourceCalls.push(sourceId);
    this._sources.delete(sourceId);
    return ok(undefined);
  }

  async toggleSource(sourceId: string): Promise<Result<BlocklistSource>> {
    this.toggleSourceCalls.push(sourceId);

    const source = this._sources.get(sourceId);
    if (!source) {
      return err(new ValidationError(`Source not found: ${sourceId}`));
    }

    const toggled = source.withEnabled(!source.isEnabled);
    this._sources.set(sourceId, toggled);
    return ok(toggled);
  }

  async updateAllEnabled(): Promise<Result<BlocklistSource[]>> {
    if (this._updateShouldFail) {
      return err(new NetworkError('Failed to update blocklists'));
    }

    const enabled = Array.from(this._sources.values()).filter((s) => s.isEnabled);
    const updated: BlocklistSource[] = [];

    for (const source of enabled) {
      const entryCount = this._fetchResults.get(source.id)?.length ?? 0;
      const updatedSource = source.withUpdate(entryCount);
      this._sources.set(source.id, updatedSource);
      updated.push(updatedSource);
    }

    return ok(updated);
  }

  async initializeDefaultBlocklists(): Promise<Result<void>> {
    return ok(undefined);
  }

  parseBlocklist(content: string, format: BlocklistFormat): string[] {
    // Simple mock parsing: return each non-empty, non-comment line
    return content
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l && !l.startsWith('#') && !l.startsWith('!'))
      .map((l) => l.toLowerCase());
  }
}
