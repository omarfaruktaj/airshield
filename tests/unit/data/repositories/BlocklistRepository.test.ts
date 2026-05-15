import { BlocklistRepository } from '@/data/repositories/BlocklistRepository';
import { BlocklistApi } from '@/data/remote/BlocklistApi';
import { BlocklistCache } from '@/data/local/BlocklistCache';
import { FilterRuleStorage } from '@/data/local/FilterRuleStorage';
import { MmkvStorage } from '@/data/local/MmkvStorage';
import { BlocklistFormat, BlocklistCategory } from '@/domain/types/enums';

// Mock BlocklistApi
jest.mock('@/data/remote/BlocklistApi');

// Mock BlocklistParser
jest.mock('@/data/remote/BlocklistParser', () => ({
  BlocklistParser: jest.fn().mockImplementation(() => ({
    parse: jest.fn((content: string) => {
      return content
        .split('\n')
        .map((l: string) => l.trim())
        .filter((l: string) => l && !l.startsWith('#') && !l.startsWith('!'))
        .map((l: string) => l.toLowerCase());
    }),
  })),
}));

describe('BlocklistRepository', () => {
  let repository: BlocklistRepository;
  let mockApi: BlocklistApi;
  let cache: BlocklistCache;
  let ruleStorage: FilterRuleStorage;
  let metaMmkv: MmkvStorage;

  beforeEach(() => {
    jest.clearAllMocks();

    const cacheMmkv = new MmkvStorage('test_bl_cache');
    const ruleMmkv = new MmkvStorage('test_bl_rules');
    metaMmkv = new MmkvStorage('test_bl_sources');

    cache = new BlocklistCache(cacheMmkv);
    ruleStorage = new FilterRuleStorage(ruleMmkv);

    mockApi = new BlocklistApi();
    (mockApi.fetchWithCache as jest.Mock) = jest.fn();

    repository = new BlocklistRepository(mockApi, cache, ruleStorage);
    // Override the metaStorage with our test instance
    (repository as any).metaStorage = metaMmkv;
  });

  afterEach(() => {
    metaMmkv.clear();
  });

  // ── Add Source ───────────────────────────────────────────────────────

  describe('addSource()', () => {
    it('should add a new blocklist source', async () => {
      const result = await repository.addSource({
        name: 'EasyList',
        url: 'https://easylist.to/easylist/easylist.txt',
        format: BlocklistFormat.Domains,
        category: BlocklistCategory.Advertising,
      });

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value.name).toBe('EasyList');
        expect(result.value.url).toBe('https://easylist.to/easylist/easylist.txt');
        expect(result.value.isEnabled).toBe(true);
      }
    });

    it('should fail when adding duplicate URL', async () => {
      await repository.addSource({
        name: 'EasyList',
        url: 'https://easylist.to/easylist/easylist.txt',
      });

      const result = await repository.addSource({
        name: 'EasyList Copy',
        url: 'https://easylist.to/easylist/easylist.txt',
      });

      expect(result.ok).toBe(false);
    });
  });

  // ── Get Sources ──────────────────────────────────────────────────────

  describe('getSources()', () => {
    it('should return all sources', async () => {
      await repository.addSource({ name: 'List A', url: 'https://a.com/list.txt' });
      await repository.addSource({ name: 'List B', url: 'https://b.com/list.txt' });

      const result = await repository.getSources();

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value).toHaveLength(2);
      }
    });

    it('should return empty array when no sources', async () => {
      const result = await repository.getSources();

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value).toEqual([]);
      }
    });
  });

  // ── Get Enabled Sources ──────────────────────────────────────────────

  describe('getEnabledSources()', () => {
    it('should return only enabled sources', async () => {
      const src1 = await repository.addSource({ name: 'Enabled', url: 'https://a.com/list.txt' });
      const src2 = await repository.addSource({ name: 'Disabled', url: 'https://b.com/list.txt' });

      // Toggle the second one off
      if (src1.ok && src2.ok) {
        await repository.toggleSource(src2.value.id);
      }

      const result = await repository.getEnabledSources();

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value).toHaveLength(1);
        expect(result.value[0]!.name).toBe('Enabled');
      }
    });
  });

  // ── Toggle Source ────────────────────────────────────────────────────

  describe('toggleSource()', () => {
    it('should toggle source enabled state', async () => {
      const addResult = await repository.addSource({
        name: 'Test',
        url: 'https://test.com/list.txt',
      });
      
      if (addResult.ok) {
        const toggleResult = await repository.toggleSource(addResult.value.id);
        expect(toggleResult.ok).toBe(true);
        if (toggleResult.ok) {
          expect(toggleResult.value.isEnabled).toBe(false);
        }
      }
    });

    it('should return error for non-existent source', async () => {
      const result = await repository.toggleSource('nonexistent');

      expect(result.ok).toBe(false);
    });
  });

  // ── Remove Source ────────────────────────────────────────────────────

  describe('removeSource()', () => {
    it('should remove a source and its rules', async () => {
      const addResult = await repository.addSource({
        name: 'ToRemove',
        url: 'https://remove.com/list.txt',
      });
      
      if (addResult.ok) {
        const result = await repository.removeSource(addResult.value.id);
        expect(result.ok).toBe(true);
        const sources = await repository.getSources();
        if (sources.ok) {
          expect(sources.value).toHaveLength(0);
        }
      }
    });

    it('should return error for non-existent source', async () => {
      const result = await repository.removeSource('nonexistent');

      expect(result.ok).toBe(false);
    });
  });

  // ── Fetch Blocklist ──────────────────────────────────────────────────

  describe('fetchBlocklist()', () => {
    it('should fetch and parse blocklist content', async () => {
      const addResult = await repository.addSource({
        name: 'Test',
        url: 'https://test.com/list.txt',
        format: BlocklistFormat.Domains,
      });
      
      if (addResult.ok) {
        (mockApi.fetchWithCache as jest.Mock).mockResolvedValueOnce({
          content: 'ads.com\ntracker.com\nanalytics.com',
          etag: 'etag-v1',
        });

        const result = await repository.fetchBlocklist(addResult.value.id);

        expect(result.ok).toBe(true);
        if (result.ok) {
          expect(result.value.length).toBeGreaterThan(0);
        }
      }
    });

    it('should return error when source not found', async () => {
      const result = await repository.fetchBlocklist('nonexistent');

      expect(result.ok).toBe(false);
    });
  });

  // ── Update Blocklist ─────────────────────────────────────────────────

  describe('updateBlocklist()', () => {
    it('should update a source and import new rules', async () => {
      const addResult = await repository.addSource({
        name: 'Test',
        url: 'https://test.com/list.txt',
        format: BlocklistFormat.Domains,
      });
      
      if (addResult.ok) {
        (mockApi.fetchWithCache as jest.Mock).mockResolvedValueOnce({
          content: 'new-ads.com\nnew-tracker.com',
          etag: 'etag-v2',
        });

        const result = await repository.updateBlocklist(addResult.value.id);

        expect(result.ok).toBe(true);
        if (result.ok) {
          expect(result.value.entryCount).toBeGreaterThan(0);
          expect(result.value.lastUpdated).not.toBeNull();
        }
      }
    });
  });

  // ── Parse Blocklist ──────────────────────────────────────────────────

  describe('parseBlocklist()', () => {
    it('should parse content using the parser', () => {
      const result = repository.parseBlocklist('ads.com\ntracker.com', BlocklistFormat.Domains);

      expect(Array.isArray(result)).toBe(true);
    });
  });
});
