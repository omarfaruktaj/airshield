import { BlocklistCache } from '@/data/local/BlocklistCache';
import { MmkvStorage } from '@/data/local/MmkvStorage';

describe('BlocklistCache', () => {
  let cache: BlocklistCache;
  let mmkv: MmkvStorage;

  beforeEach(() => {
    mmkv = new MmkvStorage('test_blcache');
    cache = new BlocklistCache(mmkv);
  });

  // ── Cache Storage ────────────────────────────────────────────────────

  describe('cacheBlocklist() / getCachedBlocklist()', () => {
    it('should store and retrieve cached blocklist content', () => {
      const content = '0.0.0.0 ads.example.com\n0.0.0.0 tracker.example.com';

      cache.cacheBlocklist('https://example.com/list.txt', content, 'etag-v1');

      const cached = cache.getCachedBlocklist('https://example.com/list.txt');
      expect(cached).toBe(content);
    });

    it('should return null for uncached URL', () => {
      const cached = cache.getCachedBlocklist('https://unknown.com/list.txt');
      expect(cached).toBeNull();
    });

    it('should overwrite existing cache', () => {
      cache.cacheBlocklist('https://example.com/list.txt', 'old content', null);
      cache.cacheBlocklist('https://example.com/list.txt', 'new content', 'etag-v2');

      const cached = cache.getCachedBlocklist('https://example.com/list.txt');
      expect(cached).toBe('new content');
    });

    it('should handle content without etag', () => {
      cache.cacheBlocklist('https://example.com/list.txt', 'content', null);

      const cached = cache.getCachedBlocklist('https://example.com/list.txt');
      expect(cached).toBe('content');
    });
  });

  // ── Cache Meta ───────────────────────────────────────────────────────

  describe('getCacheMeta()', () => {
    it('should store and retrieve cache metadata', () => {
      cache.cacheBlocklist('https://example.com/list.txt', 'content', 'etag-123');

      const meta = cache.getCacheMeta('https://example.com/list.txt');
      expect(meta).not.toBeNull();
      expect(meta!.url).toBe('https://example.com/list.txt');
      expect(meta!.etag).toBe('etag-123');
      expect(meta!.contentLength).toBe('content'.length);
      expect(meta!.cachedAt).toBeGreaterThan(0);
    });

    it('should include content hash in metadata', () => {
      cache.cacheBlocklist('https://example.com/list.txt', 'content', null);

      const meta = cache.getCacheMeta('https://example.com/list.txt');
      expect(meta!.contentHash).toBeDefined();
      expect(typeof meta!.contentHash).toBe('string');
    });

    it('should return null for uncached URL', () => {
      const meta = cache.getCacheMeta('https://unknown.com/list.txt');
      expect(meta).toBeNull();
    });
  });

  // ── ETag ─────────────────────────────────────────────────────────────

  describe('getEtag()', () => {
    it('should return the etag for a cached URL', () => {
      cache.cacheBlocklist('https://example.com/list.txt', 'content', 'etag-v1');

      expect(cache.getEtag('https://example.com/list.txt')).toBe('etag-v1');
    });

    it('should return null when no etag was stored', () => {
      cache.cacheBlocklist('https://example.com/list.txt', 'content', null);

      expect(cache.getEtag('https://example.com/list.txt')).toBeNull();
    });

    it('should return null for uncached URL', () => {
      expect(cache.getEtag('https://unknown.com/list.txt')).toBeNull();
    });
  });

  // ── Cache Validity ───────────────────────────────────────────────────

  describe('isCacheValid()', () => {
    it('should return false for uncached URL', () => {
      expect(cache.isCacheValid('https://unknown.com/list.txt')).toBe(false);
    });

    it('should return true for recently cached URL', () => {
      cache.cacheBlocklist('https://example.com/list.txt', 'content', null);

      expect(cache.isCacheValid('https://example.com/list.txt')).toBe(true);
    });

    it('should return true with custom maxAge', () => {
      cache.cacheBlocklist('https://example.com/list.txt', 'content', null);

      // Very large maxAge — should be valid
      expect(cache.isCacheValid('https://example.com/list.txt', 365 * 24 * 60 * 60 * 1000)).toBe(
        true,
      );
    });
  });

  // ── Clear Cache ──────────────────────────────────────────────────────

  describe('clearCache()', () => {
    it('should remove all cached blocklists', () => {
      cache.cacheBlocklist('https://a.com/list.txt', 'content a', 'etag-a');
      cache.cacheBlocklist('https://b.com/list.txt', 'content b', 'etag-b');

      cache.clearCache();

      expect(cache.getCachedBlocklist('https://a.com/list.txt')).toBeNull();
      expect(cache.getCachedBlocklist('https://b.com/list.txt')).toBeNull();
    });

    it('should remove all cache metadata', () => {
      cache.cacheBlocklist('https://example.com/list.txt', 'content', 'etag');

      cache.clearCache();

      expect(cache.getCacheMeta('https://example.com/list.txt')).toBeNull();
    });
  });

  // ── Hash Verification ────────────────────────────────────────────────

  describe('hash verification', () => {
    it('should produce consistent hash for same content', () => {
      cache.cacheBlocklist('https://a.com/list.txt', 'same content', null);
      cache.cacheBlocklist('https://b.com/list.txt', 'same content', null);

      const metaA = cache.getCacheMeta('https://a.com/list.txt');
      const metaB = cache.getCacheMeta('https://b.com/list.txt');

      expect(metaA!.contentHash).toBe(metaB!.contentHash);
    });

    it('should produce different hash for different content', () => {
      cache.cacheBlocklist('https://a.com/list.txt', 'content a', null);
      cache.cacheBlocklist('https://b.com/list.txt', 'content b', null);

      const metaA = cache.getCacheMeta('https://a.com/list.txt');
      const metaB = cache.getCacheMeta('https://b.com/list.txt');

      expect(metaA!.contentHash).not.toBe(metaB!.contentHash);
    });
  });
});
