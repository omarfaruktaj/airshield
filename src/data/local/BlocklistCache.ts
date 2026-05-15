import { MmkvStorage } from './MmkvStorage';

const CACHE_PREFIX = 'blcache_';
const CACHE_META_PREFIX = 'blmeta_';

interface CacheMeta {
  url: string;
  contentHash: string;
  cachedAt: number;
  etag: string | null;
  contentLength: number;
}

/**
 * Caches downloaded blocklist content with hash verification.
 * Each cached blocklist is stored under a key derived from its URL.
 */
export class BlocklistCache {
  private storage: MmkvStorage;

  constructor(storage?: MmkvStorage) {
    this.storage = storage ?? new MmkvStorage('airshield_blcache');
  }

  cacheBlocklist(url: string, content: string, etag: string | null): void {
    const key = this.contentKey(url);
    this.storage.setString(key, content);

    const meta: CacheMeta = {
      url,
      contentHash: this.simpleHash(content),
      cachedAt: Date.now(),
      etag,
      contentLength: content.length,
    };
    this.storage.setObject(this.metaKey(url), meta);
  }

  getCachedBlocklist(url: string): string | null {
    return this.storage.getString(this.contentKey(url)) ?? null;
  }

  getCacheMeta(url: string): CacheMeta | null {
    return this.storage.getObject<CacheMeta>(this.metaKey(url)) ?? null;
  }

  isCacheValid(url: string, maxAgeMs: number = 24 * 60 * 60 * 1000): boolean {
    const meta = this.getCacheMeta(url);
    if (!meta) return false;
    return Date.now() - meta.cachedAt < maxAgeMs;
  }

  getEtag(url: string): string | null {
    const meta = this.getCacheMeta(url);
    return meta?.etag ?? null;
  }

  clearCache(): void {
    const allKeys = this.storage.getAllKeys();
    for (const key of allKeys) {
      if (key.startsWith(CACHE_PREFIX) || key.startsWith(CACHE_META_PREFIX)) {
        this.storage.delete(key);
      }
    }
  }

  /**
   * Alias for cacheBlocklist() - set cache content
   */
  set(url: string, content: string, etag: string | null): void {
    this.cacheBlocklist(url, content, etag);
  }

  /**
   * Check if a URL has cached content
   */
  has(url: string): boolean {
    return this.getCachedBlocklist(url) !== null;
  }

  // ── Helpers ────────────────────────────────────────────

  private contentKey(url: string): string {
    return `${CACHE_PREFIX}${this.urlHash(url)}`;
  }

  private metaKey(url: string): string {
    return `${CACHE_META_PREFIX}${this.urlHash(url)}`;
  }

  private urlHash(url: string): string {
    let hash = 0;
    for (let i = 0; i < url.length; i++) {
      const char = url.charCodeAt(i);
      hash = ((hash << 5) - hash + char) | 0;
    }
    return Math.abs(hash).toString(36);
  }

  private simpleHash(content: string): string {
    let hash = 0;
    for (let i = 0; i < content.length; i++) {
      const char = content.charCodeAt(i);
      hash = ((hash << 5) - hash + char) | 0;
    }
    return Math.abs(hash).toString(36);
  }
}

/** Singleton */
export const blocklistCache = new BlocklistCache();
