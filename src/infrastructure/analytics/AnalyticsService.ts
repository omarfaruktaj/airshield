/**
 * AnalyticsService - Local-only analytics for AirShield.
 *
 * ⚠️  NO external tracking. All data stays on-device in MMKV.
 *
 * Records feature usage, tracks performance metrics, and provides
 * aggregated insights. Data is stored locally and never transmitted.
 */

import {
  ANALYTICS_MAX_EVENTS,
  ANALYTICS_RETENTION_DAYS,
  StorageKeys,
} from '@/shared/constants/AppConstants';
import { logger } from '@/infrastructure/monitoring/Logger';
import type { MmkvStorage } from '@/data/local/MmkvStorage';

// ── Types ────────────────────────────────────────────────────────────

export type AnalyticsEventCategory =
  | 'feature_usage'
  | 'performance'
  | 'vpn'
  | 'blocklist'
  | 'filter_rule'
  | 'dns'
  | 'navigation'
  | 'user_action'
  | 'error';

export interface AnalyticsEvent {
  id: string;
  name: string;
  category: AnalyticsEventCategory;
  timestamp: number;
  properties?: Record<string, string | number | boolean>;
}

export interface AnalyticsSummary {
  totalEvents: number;
  eventsByCategory: Record<AnalyticsEventCategory, number>;
  topEvents: { name: string; count: number }[];
  firstEventTime: number | null;
  lastEventTime: number | null;
}

export interface PerformanceMetric {
  name: string;
  value: number;
  unit: string;
  timestamp: number;
}

// ── Analytics Service ─────────────────────────────────────────────────

export class AnalyticsService {
  private readonly storage: MmkvStorage;
  private eventBuffer: AnalyticsEvent[] = [];
  private flushTimer: ReturnType<typeof setTimeout> | null = null;
  private readonly FLUSH_INTERVAL = 5_000; // 5 seconds
  private readonly FLUSH_THRESHOLD = 20; // events before auto-flush

  constructor(storage: MmkvStorage) {
    this.storage = storage;
  }

  // ── Event Tracking ───────────────────────────────────────────────

  /**
   * Track an analytics event.
   * Events are buffered and flushed periodically or when the buffer is full.
   */
  trackEvent(
    name: string,
    category: AnalyticsEventCategory,
    properties?: Record<string, string | number | boolean>,
  ): void {
    const event: AnalyticsEvent = {
      id: this.generateId(),
      name,
      category,
      timestamp: Date.now(),
      properties,
    };

    this.eventBuffer.push(event);

    // Auto-flush if threshold reached
    if (this.eventBuffer.length >= this.FLUSH_THRESHOLD) {
      this.flush();
    } else if (!this.flushTimer) {
      // Schedule a flush
      this.flushTimer = setTimeout(() => {
        this.flush();
        this.flushTimer = null;
      }, this.FLUSH_INTERVAL);
    }
  }

  /**
   * Track a performance metric.
   */
  trackPerformance(name: string, value: number, unit: string = 'ms'): void {
    this.trackEvent(`perf:${name}`, 'performance', { value, unit });
  }

  /**
   * Measure the execution time of an async function.
   */
  async measureAsync<T>(name: string, fn: () => Promise<T>): Promise<T> {
    const start = Date.now();
    try {
      const result = await fn();
      const duration = Date.now() - start;
      this.trackPerformance(name, duration, 'ms');
      return result;
    } catch (error) {
      const duration = Date.now() - start;
      this.trackPerformance(`${name}:error`, duration, 'ms');
      throw error;
    }
  }

  /**
   * Measure the execution time of a synchronous function.
   */
  measure<T>(name: string, fn: () => T): T {
    const start = Date.now();
    try {
      const result = fn();
      const duration = Date.now() - start;
      this.trackPerformance(name, duration, 'ms');
      return result;
    } catch (error) {
      const duration = Date.now() - start;
      this.trackPerformance(`${name}:error`, duration, 'ms');
      throw error;
    }
  }

  // ── Convenience Methods ──────────────────────────────────────────

  /** Track VPN state change */
  trackVpnEvent(
    action: 'start' | 'stop' | 'restart',
    properties?: Record<string, string | number | boolean>,
  ): void {
    this.trackEvent(`vpn:${action}`, 'vpn', properties);
  }

  /** Track blocklist operation */
  trackBlocklistEvent(
    action: 'add' | 'remove' | 'update' | 'refresh',
    listName?: string,
  ): void {
    const properties: Record<string, string | number | boolean> = {};
    if (listName !== undefined) {
      properties.listName = listName;
    }
    this.trackEvent(`blocklist:${action}`, 'blocklist', properties);
  }

  /** Track filter rule operation */
  trackFilterRuleEvent(
    action: 'add' | 'remove' | 'update',
    domain?: string,
  ): void {
    const properties: Record<string, string | number | boolean> = {};
    if (domain !== undefined) {
      properties.domain = domain;
    }
    this.trackEvent(`filter_rule:${action}`, 'filter_rule', properties);
  }

  /** Track screen navigation */
  trackScreenView(screenName: string): void {
    this.trackEvent('screen_view', 'navigation', { screen: screenName });
  }

  /** Track user action */
  trackUserAction(action: string, properties?: Record<string, string | number | boolean>): void {
    this.trackEvent(action, 'user_action', properties);
  }

  // ── Event History ────────────────────────────────────────────────

  /**
   * Get all stored events, optionally filtered.
   */
  getEventHistory(options?: {
    category?: AnalyticsEventCategory;
    since?: number;
    limit?: number;
  }): AnalyticsEvent[] {
    this.flush(); // Ensure buffer is written

    const allEvents = this.loadEvents();

    let filtered = allEvents;

    if (options?.category) {
      filtered = filtered.filter((e) => e.category === options.category);
    }

    if (options?.since) {
      filtered = filtered.filter((e) => e.timestamp >= options.since!);
    }

    // Sort by timestamp descending (newest first)
    filtered.sort((a, b) => b.timestamp - a.timestamp);

    if (options?.limit) {
      filtered = filtered.slice(0, options.limit);
    }

    return filtered;
  }

  /**
   * Get a summary of analytics data.
   */
  getSummary(): AnalyticsSummary {
    this.flush();

    const events = this.loadEvents();

    const eventsByCategory: Record<string, number> = {};
    const eventCounts: Record<string, number> = {};

    for (const event of events) {
      eventsByCategory[event.category] = (eventsByCategory[event.category] ?? 0) + 1;
      eventCounts[event.name] = (eventCounts[event.name] ?? 0) + 1;
    }

    const topEvents = Object.entries(eventCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([name, count]) => ({ name, count }));

    return {
      totalEvents: events.length,
      eventsByCategory: eventsByCategory as Record<AnalyticsEventCategory, number>,
      topEvents,
      firstEventTime: events.length > 0 ? events[0]!.timestamp : null,
      lastEventTime: events.length > 0 ? events[events.length - 1]!.timestamp : null,
    };
  }

  /**
   * Clear all analytics history.
   */
  clearHistory(): void {
    this.eventBuffer = [];
    if (this.flushTimer) {
      clearTimeout(this.flushTimer);
      this.flushTimer = null;
    }
    this.storage.delete(StorageKeys.ANALYTICS_EVENTS);
  }

  // ── Buffer Management ────────────────────────────────────────────

  /**
   * Flush the event buffer to persistent storage.
   */
  flush(): void {
    if (this.eventBuffer.length === 0) return;

    const existing = this.loadEvents();
    const merged = [...existing, ...this.eventBuffer];

    // Prune old events (retention)
    const cutoff = Date.now() - ANALYTICS_RETENTION_DAYS * 24 * 60 * 60 * 1000;
    const pruned = merged.filter((e) => e.timestamp >= cutoff);

    // Limit total events
    const trimmed =
      pruned.length > ANALYTICS_MAX_EVENTS
        ? pruned.slice(pruned.length - ANALYTICS_MAX_EVENTS)
        : pruned;

    this.saveEvents(trimmed);
    this.eventBuffer = [];
  }

  // ── Private Helpers ──────────────────────────────────────────────

  private generateId(): string {
    return `${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
  }

  private loadEvents(): AnalyticsEvent[] {
    try {
      const raw = this.storage.getString(StorageKeys.ANALYTICS_EVENTS);
      if (!raw) return [];
      return JSON.parse(raw) as AnalyticsEvent[];
    } catch {
      return [];
    }
  }

  private saveEvents(events: AnalyticsEvent[]): void {
    try {
      this.storage.set(StorageKeys.ANALYTICS_EVENTS, JSON.stringify(events));
    } catch (error) {
      // Silently fail - analytics should never crash the app
      logger.warn('AnalyticsService', 'Failed to save analytics events:', error);
    }
  }
}

// ── Singleton ────────────────────────────────────────────────────────

let analyticsInstance: AnalyticsService | null = null;

/**
 * Get or create the global AnalyticsService instance.
 */
export function getAnalyticsService(storage: MmkvStorage): AnalyticsService {
  if (!analyticsInstance) {
    analyticsInstance = new AnalyticsService(storage);
  }
  return analyticsInstance;
}

/**
 * Reset the global analytics instance. Primarily for testing.
 */
export function resetAnalyticsService(): void {
  if (analyticsInstance) {
    analyticsInstance.flush();
    analyticsInstance = null;
  }
}
