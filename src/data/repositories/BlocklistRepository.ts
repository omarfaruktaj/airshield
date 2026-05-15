import { stringifyError } from '@/shared/helpers/ErrorUtils';
import { ok, err, Result, StorageError, NetworkError } from '@/domain/types/Result';
import { BlocklistFormat, BlocklistCategory } from '@/domain/types/enums';
import type { IBlocklistRepository } from '@/domain/repositories';
import { BlocklistSource } from '@/domain/entities';
import { BlocklistApi } from '@/data/remote/BlocklistApi';
import { BlocklistParser } from '@/data/remote/BlocklistParser';
import { BlocklistCache } from '@/data/local/BlocklistCache';
import { FilterRuleStorage } from '@/data/local/FilterRuleStorage';
import { MmkvStorage } from '@/data/local/MmkvStorage';
import { FilterRuleType } from '@/domain/types/enums';

import { PREDEFINED_BLOCKLISTS } from '@/shared/constants/AppConstants';

const SOURCES_KEY = 'blocklist_sources';

interface BlocklistSourceDto {
  id: string;
  name: string;
  url: string;
  format: string;
  lastUpdated: number | null;
  entryCount: number;
  isEnabled: boolean;
  category: string;
}

import { StorageIds } from '@/shared/constants/AppConstants';

/**
 * BlocklistRepository implementation using BlocklistApi + BlocklistCache + FilterRuleStorage.
 * Fetches, caches, and applies blocklist updates.
 */
export class BlocklistRepository implements IBlocklistRepository {
  private api: BlocklistApi;
  private cache: BlocklistCache;
  private ruleStorage: FilterRuleStorage;
  private metaStorage: MmkvStorage;
  private parser: BlocklistParser;

  constructor(api?: BlocklistApi, cache?: BlocklistCache, ruleStorage?: FilterRuleStorage) {
    this.api = api ?? new BlocklistApi();
    this.cache = cache ?? new BlocklistCache();
    this.ruleStorage = ruleStorage ?? new FilterRuleStorage();
    this.parser = new BlocklistParser();
    this.metaStorage = new MmkvStorage(StorageIds.BLOCKLISTS);
  }

  async fetchBlocklist(sourceId: string): Promise<Result<string[]>> {
    try {
      const sources = this.getSourcesSync();
      const source = sources.find((s) => s.id === sourceId);
      if (!source) {
        return err(new StorageError('Blocklist source not found'));
      }

      const cachedEtag = this.cache.getEtag(source.url);
      const result = await this.api.fetchWithCache(source.url, cachedEtag);

      if (!result) {
        // 304 Not Modified — return existing rules from this source
        const existingRules = this.ruleStorage.getRulesBySource(source.id);
        return ok(existingRules.map((r) => r.domain));
      }

      const domains = this.parser.parse(result.content, source.format as BlocklistFormat);
      return ok(domains);
    } catch (error) {
      return err(new NetworkError(`Failed to fetch blocklist: ${stringifyError(error)}`));
    }
  }

  async updateBlocklist(sourceId: string): Promise<Result<BlocklistSource>> {
    try {
      const sources = this.getSourcesSync();
      const source = sources.find((s) => s.id === sourceId);
      if (!source) {
        return err(new StorageError('Blocklist source not found'));
      }

      const cachedEtag = this.cache.getEtag(source.url);
      const result = await this.api.fetchWithCache(source.url, cachedEtag);

      if (!result) {
        // 304 Not Modified — no update needed
        return ok(source);
      }

      const domains = this.parser.parse(result.content, source.format as BlocklistFormat);

      // Remove old rules from this source, import new ones
      this.ruleStorage.removeRulesBySource(source.id);
      this.ruleStorage.importRules(source.id, domains, FilterRuleType.Block);

      // Update source metadata
      const updatedSource = source.withUpdate(domains.length);
      const idx = sources.findIndex((s) => s.id === sourceId);
      sources[idx] = updatedSource;
      this.saveSources(sources);

      return ok(updatedSource);
    } catch (error) {
      return err(new NetworkError(`Failed to update blocklist: ${stringifyError(error)}`));
    }
  }

  async getSources(): Promise<Result<BlocklistSource[]>> {
    try {
      return ok(this.getSourcesSync());
    } catch (error) {
      return err(
        new StorageError(`Failed to get blocklist sources: ${stringifyError(error)}`),
      );
    }
  }

  async getEnabledSources(): Promise<Result<BlocklistSource[]>> {
    try {
      return ok(this.getSourcesSync().filter((s) => s.isEnabled));
    } catch (error) {
      return err(new StorageError(`Failed to get enabled sources: ${stringifyError(error)}`));
    }
  }

  async addSource(props: {
    name: string;
    url: string;
    format?: BlocklistFormat;
    category?: BlocklistCategory;
  }): Promise<Result<BlocklistSource>> {
    try {
      const sources = this.getSourcesSync();
      const existing = sources.find((s) => s.url === props.url);
      if (existing) {
        return err(new StorageError('Blocklist source with this URL already exists'));
      }

      const sourceResult = BlocklistSource.create({
        id: `bl_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
        name: props.name,
        url: props.url,
        format: props.format,
        category: props.category,
      });

      if (!sourceResult.ok) {
        return err(new StorageError(`Failed to create blocklist source: ${sourceResult.error.message}`));
      }

      sources.push(sourceResult.value);
      this.saveSources(sources);
      return ok(sourceResult.value);
    } catch (error) {
      return err(new StorageError(`Failed to add blocklist source: ${stringifyError(error)}`));
    }
  }

  async removeSource(sourceId: string): Promise<Result<void>> {
    try {
      const sources = this.getSourcesSync();
      const source = sources.find((s) => s.id === sourceId);
      if (!source) {
        return err(new StorageError('Blocklist source not found'));
      }

      this.ruleStorage.removeRulesBySource(source.id);

      const remaining = sources.filter((s) => s.id !== sourceId);
      this.saveSources(remaining);
      return ok(undefined);
    } catch (error) {
      return err(
        new StorageError(`Failed to remove blocklist source: ${stringifyError(error)}`),
      );
    }
  }

  async toggleSource(sourceId: string): Promise<Result<BlocklistSource>> {
    try {
      const sources = this.getSourcesSync();
      const source = sources.find((s) => s.id === sourceId);
      if (!source) {
        return err(new StorageError('Blocklist source not found'));
      }

      const updated = source.withEnabled(!source.isEnabled);
      const idx = sources.findIndex((s) => s.id === sourceId);
      sources[idx] = updated;
      this.saveSources(sources);
      return ok(updated);
    } catch (error) {
      return err(
        new StorageError(`Failed to toggle blocklist source: ${stringifyError(error)}`),
      );
    }
  }

  async updateAllEnabled(): Promise<Result<BlocklistSource[]>> {
    try {
      const sources = this.getSourcesSync();
      const updatedSources: BlocklistSource[] = [];

      for (const source of sources) {
        if (!source.isEnabled) continue;
        const result = await this.updateBlocklist(source.id);
        if (result.ok) {
          updatedSources.push(result.value);
        }
      }

      return ok(updatedSources);
    } catch (error) {
      return err(
        new NetworkError(`Failed to update all blocklists: ${stringifyError(error)}`),
      );
    }
  }

  parseBlocklist(content: string, format: BlocklistFormat): string[] {
    return this.parser.parse(content, format);
  }

  // ── Helpers ────────────────────────────────────────────

  private getSourcesSync(): BlocklistSource[] {
    const dtos = this.metaStorage.getObject<BlocklistSourceDto[]>(SOURCES_KEY) ?? [];
    return dtos.map((dto) =>
      BlocklistSource.reconstitute({
        id: dto.id,
        name: dto.name,
        url: dto.url,
        format: dto.format as BlocklistFormat,
        lastUpdated: dto.lastUpdated ? new Date(dto.lastUpdated) : null,
        entryCount: dto.entryCount,
        isEnabled: dto.isEnabled,
        category: dto.category as BlocklistCategory,
      }),
    );
  }

  private saveSources(sources: BlocklistSource[]): void {
    const dtos: BlocklistSourceDto[] = sources.map((s) => ({
      id: s.id,
      name: s.name,
      url: s.url,
      format: s.format,
      lastUpdated: s.lastUpdated?.getTime() ?? null,
      entryCount: s.entryCount,
      isEnabled: s.isEnabled,
      category: s.category,
    }));
    this.metaStorage.setObject(SOURCES_KEY, dtos);
  }

  async initializeDefaultBlocklists(): Promise<Result<void>> {
    try {
      const existing = this.getSourcesSync();
      if (existing.length > 0) {
        return ok(undefined);
      }

      const defaultSources = PREDEFINED_BLOCKLISTS.map((s) =>
        BlocklistSource.reconstitute({
          id: s.id,
          name: s.name,
          url: s.url,
          format: s.format as BlocklistFormat,
          lastUpdated: null,
          entryCount: 0,
          isEnabled: s.recommended,
          category: s.category as BlocklistCategory,
        }),
      );

      this.saveSources(defaultSources);
      return ok(undefined);
    } catch (error) {
      return err(
        new StorageError(`Failed to initialize default blocklists: ${stringifyError(error)}`),
      );
    }
  }
}
