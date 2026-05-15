import { MmkvStorage } from './MmkvStorage';
import { BlockedRequest } from '@/domain/entities';

// ── Key prefixes ────────────────────────────────────────────
const BLOCKED_PREFIX = 'blocked_req_';
const INDEX_BY_HOUR = 'idx_hour_';
const INDEX_BY_DAY = 'idx_day_';
const INDEX_BY_MONTH = 'idx_month_';
const SUMMARY_DAY = 'sum_day_';
const SUMMARY_MONTH = 'sum_month_';
const DOMAIN_COUNTER = 'domain_cnt_';
const DOMAIN_BYTES_COUNTER = 'domain_bytes_cnt_';
const APP_COUNTER = 'app_cnt_';
const APP_BYTES_COUNTER = 'app_bytes_cnt_';
const APP_NAME_MAP = 'app_name_map_';
const TOTAL_BLOCKED_KEY = 'vpn_total_blocked_count';
const TOTAL_BYTES_SAVED_KEY = 'vpn_total_bytes_saved';

import { StorageIds } from '@/shared/constants/AppConstants';

/**
 * Serialized format for BlockedRequest storage.
 * Class instances can't be stored directly in MMKV.
 */
interface BlockedRequestDto {
  id: string;
  domain: string;
  appBundleId: string;
  timestamp: number; // stored as ms timestamp
  ruleId: string;
  bytesSaved: number;
}

/**
 * Stores blocked request history with time-series indexing for fast
 * hourly / daily / monthly aggregations.
 */
export class StatsStorage {
  private storage: MmkvStorage;

  constructor(storage?: MmkvStorage) {
    this.storage = storage ?? new MmkvStorage(StorageIds.STATS);
  }

  // ── Record ─────────────────────────────────────────────

  recordBlockedRequest(request: BlockedRequest): void {
    const dto: BlockedRequestDto = {
      id: request.id,
      domain: request.domain,
      appBundleId: request.appBundleId,
      timestamp: request.timestamp.getTime(),
      ruleId: request.ruleId,
      bytesSaved: request.bytesSaved,
    };
    this.storage.setObject(`${BLOCKED_PREFIX}${request.id}`, dto);

    const d = request.timestamp;
    this.appendToIndex(this.hourKey(d), request.id);
    this.appendToIndex(this.dayKey(d), request.id);
    this.appendToIndex(this.monthKey(d), request.id);

    // Update summaries for fast O(1) daily/monthly access
    this.updateSummary(this.daySummaryKey(d), request.bytesSaved);
    this.updateSummary(this.monthSummaryKey(d), request.bytesSaved);

    // Increment domain counters and add to domain index
    this.incrementCounter(DOMAIN_COUNTER + request.domain);
    this.incrementCounterBy(DOMAIN_BYTES_COUNTER + request.domain, request.bytesSaved);
    this.addToIndex('idx_domains', request.domain);

    // Increment per-app counters and add to app index
    this.incrementCounter(APP_COUNTER + request.appBundleId);
    this.incrementCounterBy(APP_BYTES_COUNTER + request.appBundleId, request.bytesSaved);
    this.addToIndex('idx_apps', request.appBundleId);

    // Increment global counters for O(1) total reads
    this.incrementCounter(TOTAL_BLOCKED_KEY);
    this.incrementCounterBy(TOTAL_BYTES_SAVED_KEY, request.bytesSaved);
  }

  /**
   * Store a mapping of bundleId → appName for per-app stats display.
   * Should be called whenever a blocked request is recorded with app name info,
   * or when the app profile is updated.
   */
  storeAppName(bundleId: string, appName: string): void {
    this.storage.setString(APP_NAME_MAP + bundleId, appName);
  }

  recordBlockedRequestFromProps(props: {
    domain: string;
    appBundleId: string;
    ruleId: string;
    bytesSaved?: number;
  }): void {
    const id = `br_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const result = BlockedRequest.create({
      id,
      domain: props.domain,
      appBundleId: props.appBundleId,
      ruleId: props.ruleId,
      bytesSaved: props.bytesSaved ?? BlockedRequest.AVERAGE_AD_SIZE_BYTES,
    });

    if (result.ok) {
      this.recordBlockedRequest(result.value);
    }
  }

  // ── Queries ────────────────────────────────────────────

  getBlockedRequestsByHour(date: Date): BlockedRequest[] {
    return this.getRequestsForIndex(this.hourKey(date));
  }

  getBlockedRequestsByDay(date: Date): BlockedRequest[] {
    return this.getRequestsForIndex(this.dayKey(date));
  }

  getBlockedRequestsByMonth(year: number, month: number): BlockedRequest[] {
    const d = new Date(year, month - 1, 1);
    return this.getRequestsForIndex(this.monthKey(d));
  }

  getDaySummary(date: Date): { blockedCount: number; bytesSaved: number } {
    return this.storage.getObject(this.daySummaryKey(date)) ?? { blockedCount: 0, bytesSaved: 0 };
  }

  getMonthSummary(year: number, month: number): { blockedCount: number; bytesSaved: number } {
    const d = new Date(year, month - 1, 1);
    return this.storage.getObject(this.monthSummaryKey(d)) ?? { blockedCount: 0, bytesSaved: 0 };
  }

  getTopDomains(limit: number): Array<{ domain: string; count: number; bytesSaved: number }> {
    const results: Array<{ domain: string; count: number; bytesSaved: number }> = [];
    const domains = this.storage.getObject<string[]>('idx_domains') ?? [];

    for (const domain of domains) {
      const count = this.storage.getNumber(DOMAIN_COUNTER + domain) ?? 0;
      if (count > 0) {
        const bytesSaved = this.storage.getNumber(DOMAIN_BYTES_COUNTER + domain) ?? 0;
        results.push({ domain, count, bytesSaved });
      }
    }

    results.sort((a, b) => b.count - a.count);
    return results.slice(0, limit);
  }

  getPerAppStats(
    limit: number,
  ): Array<{ bundleId: string; appName: string; blockedCount: number; bytesSaved: number }> {
    const results: Array<{
      bundleId: string;
      appName: string;
      blockedCount: number;
      bytesSaved: number;
    }> = [];
    const apps = this.storage.getObject<string[]>('idx_apps') ?? [];

    for (const bundleId of apps) {
      const blockedCount = this.storage.getNumber(APP_COUNTER + bundleId) ?? 0;
      if (blockedCount > 0) {
        const bytesSaved = this.storage.getNumber(APP_BYTES_COUNTER + bundleId) ?? 0;
        const appName = this.storage.getString(APP_NAME_MAP + bundleId) ?? bundleId;
        results.push({ bundleId, appName, blockedCount, bytesSaved });
      }
    }

    results.sort((a, b) => b.blockedCount - a.blockedCount);
    return results.slice(0, limit);
  }

  /**
   * Record an allowed (non-blocked) request count increment.
   * Used to compute totalRequests = blocked + allowed.
   */
  incrementAllowedCount(): void {
    const current = this.storage.getNumber('vpn_allowed_count') ?? 0;
    this.storage.setNumber('vpn_allowed_count', current + 1);
  }

  /**
   * Get the total number of allowed (non-blocked) requests.
   */
  getAllowedCount(): number {
    return this.storage.getNumber('vpn_allowed_count') ?? 0;
  }

  getTotalBlockedCount(): number {
    // O(1) read from dedicated counter
    return this.storage.getNumber(TOTAL_BLOCKED_KEY) ?? 0;
  }

  getTotalBytesSaved(): number {
    // O(1) read from dedicated counter
    return this.storage.getNumber(TOTAL_BYTES_SAVED_KEY) ?? 0;
  }

  /**
   * Prune history older than a certain number of days.
   * This helps keep the storage size manageable.
   */
  pruneHistory(daysToKeep: number): void {
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - daysToKeep);
    cutoff.setHours(0, 0, 0, 0);

    const allKeys = this.storage.getAllKeys();
    const blockedReqsToDelete: string[] = [];

    for (const key of allKeys) {
      if (key.startsWith(BLOCKED_PREFIX)) {
        const dto = this.storage.getObject<BlockedRequestDto>(key);
        if (dto && dto.timestamp < cutoff.getTime()) {
          blockedReqsToDelete.push(key);
        }
      }
    }

    // Delete in batches for performance
    for (const key of blockedReqsToDelete) {
      this.storage.delete(key);
    }

    // Note: In a real app, we might also want to prune indices,
    // but the appendToIndex method already limits growth to 1000 items.
  }

  clearHistory(): void {
    const allKeys = this.storage.getAllKeys();
    for (const key of allKeys) {
      if (
        key.startsWith(BLOCKED_PREFIX) ||
        key.startsWith(INDEX_BY_HOUR) ||
        key.startsWith(INDEX_BY_DAY) ||
        key.startsWith(INDEX_BY_MONTH) ||
        key.startsWith(SUMMARY_DAY) ||
        key.startsWith(SUMMARY_MONTH) ||
        key.startsWith(DOMAIN_COUNTER) ||
        key.startsWith(DOMAIN_BYTES_COUNTER) ||
        key.startsWith(APP_COUNTER) ||
        key.startsWith(APP_BYTES_COUNTER) ||
        key.startsWith(APP_NAME_MAP) ||
        key === TOTAL_BLOCKED_KEY ||
        key === TOTAL_BYTES_SAVED_KEY ||
        key === 'vpn_allowed_count' ||
        key === 'idx_domains' ||
        key === 'idx_apps'
      ) {
        this.storage.delete(key);
      }
    }
  }

  // ── Helpers ────────────────────────────────────────────

  private hourKey(d: Date): string {
    return `${INDEX_BY_HOUR}${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}`;
  }

  private dayKey(d: Date): string {
    return `${INDEX_BY_DAY}${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }

  private monthKey(d: Date): string {
    return `${INDEX_BY_MONTH}${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
  }
  
  private daySummaryKey(d: Date): string {
    return `${SUMMARY_DAY}${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }

  private monthSummaryKey(d: Date): string {
    return `${SUMMARY_MONTH}${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
  }

  private appendToIndex(indexKey: string, id: string): void {
    const existing: string[] = this.storage.getObject<string[]>(indexKey) ?? [];
    existing.push(id);
    
    // Prevent the array from growing indefinitely to avoid memory exhaustion
    if (existing.length > 1000) {
      existing.shift();
    }
    
    this.storage.setObject(indexKey, existing);
  }

  private addToIndex(indexKey: string, value: string): void {
    const existing: string[] = this.storage.getObject<string[]>(indexKey) ?? [];
    if (!existing.includes(value)) {
      existing.push(value);
      this.storage.setObject(indexKey, existing);
    }
  }

  private getRequestsForIndex(indexKey: string): BlockedRequest[] {
    const ids: string[] = this.storage.getObject<string[]>(indexKey) ?? [];
    const requests: BlockedRequest[] = [];

    for (const id of ids) {
      const dto = this.storage.getObject<BlockedRequestDto>(`${BLOCKED_PREFIX}${id}`);
      if (dto) {
        requests.push(
          BlockedRequest.reconstitute({
            id: dto.id,
            domain: dto.domain,
            appBundleId: dto.appBundleId,
            timestamp: new Date(dto.timestamp),
            ruleId: dto.ruleId,
            bytesSaved: dto.bytesSaved,
          }),
        );
      }
    }

    return requests;
  }

  private incrementCounter(key: string): void {
    const current = this.storage.getNumber(key) ?? 0;
    this.storage.setNumber(key, current + 1);
  }

  private incrementCounterBy(key: string, amount: number): void {
    const current = this.storage.getNumber(key) ?? 0;
    this.storage.setNumber(key, current + amount);
  }

  private updateSummary(key: string, bytesSaved: number): void {
    const summary: { blockedCount: number; bytesSaved: number } = this.storage.getObject(key) ?? {
      blockedCount: 0,
      bytesSaved: 0,
    };
    summary.blockedCount++;
    summary.bytesSaved += bytesSaved;
    this.storage.setObject(key, summary);
  }
}

function pad(n: number): string {
  return n.toString().padStart(2, '0');
}

/** Singleton */
export const statsStorage = new StatsStorage();
