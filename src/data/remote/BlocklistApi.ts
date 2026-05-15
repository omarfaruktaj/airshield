import axios, { AxiosInstance } from 'axios';
import { BlocklistCache } from '@/data/local/BlocklistCache';
import { StorageError } from '@/domain/types/Result';

const DEFAULT_TIMEOUT = 30_000;
const MAX_RETRIES = 3;
const RETRY_DELAY_MS = 1_000;

export interface BlocklistMetadata {
  url: string;
  etag: string | null;
  lastModified: string | null;
  contentLength: number;
  contentType: string | null;
}

/**
 * Axios-based API for fetching blocklist files from remote URLs.
 * Supports conditional fetching via ETag, retries, and timeout.
 */
export class BlocklistApi {
  private client: AxiosInstance;
  private cache: BlocklistCache;

  constructor(cache?: BlocklistCache) {
    this.cache = cache ?? new BlocklistCache();
    this.client = axios.create({
      timeout: DEFAULT_TIMEOUT,
      headers: {
        Accept: 'text/plain, */*',
        'User-Agent': 'AirShield/1.0',
      },
    });
  }

  /**
   * Fetch a blocklist from a URL. Returns raw text content.
   */
  async fetchBlocklist(url: string): Promise<string> {
    return this.withRetry(async () => {
      const response = await this.client.get(url, {
        responseType: 'text',
      });
      return response.data as string;
    });
  }

  /**
   * Fetch with HTTP cache support using ETag / If-None-Match.
   * Returns null when the server responds 304 (Not Modified).
   */
  async fetchWithCache(
    url: string,
    etag?: string | null,
  ): Promise<{ content: string; etag: string | null } | null> {
    return this.withRetry(async () => {
      const headers: Record<string, string> = {};
      if (etag) {
        headers['If-None-Match'] = etag;
      }

      try {
        const response = await this.client.get(url, {
          responseType: 'text',
          headers,
          validateStatus: (s) => s >= 200 && s < 400,
        });

        if (response.status === 304) {
          return null; // Not modified
        }

        const newEtag = response.headers['etag'] ?? null;
        const content = response.data as string;

        // Cache the result
        this.cache.cacheBlocklist(url, content, newEtag);

        return { content, etag: newEtag };
      } catch (error) {
        if (axios.isAxiosError(error) && error.response?.status === 304) {
          return null;
        }
        throw error;
      }
    });
  }

  /**
   * Get metadata about a blocklist without downloading the full content.
   */
  async getBlocklistMetadata(url: string): Promise<BlocklistMetadata> {
    return this.withRetry(async () => {
      const response = await this.client.head(url);
      return {
        url,
        etag: response.headers['etag'] ?? null,
        lastModified: response.headers['last-modified'] ?? null,
        contentLength: parseInt(String(response.headers['content-length'] ?? '0'), 10),
        contentType: (response.headers['content-type'] as string) ?? null,
      };
    });
  }

  // ── Retry logic with exponential backoff ───────────────

  /**
   * Execute a function with exponential backoff retry logic.
   * Uses exponential backoff with jitter to avoid thundering herd problem.
   */
  private async withRetry<T>(fn: () => Promise<T>, retries: number = MAX_RETRIES): Promise<T> {
    let lastError: unknown;
    for (let attempt = 0; attempt <= retries; attempt++) {
      try {
        return await fn();
      } catch (error) {
        lastError = error;
        if (attempt < retries) {
          // Exponential backoff: 1s, 2s, 4s, 8s... with 10% jitter
          const exponentialDelay = RETRY_DELAY_MS * Math.pow(2, attempt);
          const jitter = Math.random() * exponentialDelay * 0.1; // 10% jitter
          const totalDelay = exponentialDelay + jitter;
          await this.delay(totalDelay);
        }
      }
    }
    throw lastError;
  }

  private delay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}

/** Singleton */
export const blocklistApi = new BlocklistApi();
