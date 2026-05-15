/**
 * useAnalyticsStore - Zustand store for analytics data.
 *
 * Manages time range selection, chart data, domain stats,
 * and computed aggregation values.
 * Uses IStatsRepository from the domain layer via DI infrastructure.
 * NO direct imports from the data layer.
 */

import { create } from 'zustand';
import { VpnStats } from '@/domain/entities/VpnStats';
import { BlocklistCategory } from '@/domain/types/enums';
import { getServiceContainer } from '@/infrastructure/di/ServiceContainer';

// ── Types ────────────────────────────────────────────────────────────

export type AnalyticsTimeRange = 'day' | 'week' | 'month' | 'year';

export interface TrafficDataPoint {
  timestamp: number;
  blocked: number;
  allowed: number;
  bytesSaved: number;
}

export interface DomainStat {
  domain: string;
  count: number;
  bytesSaved: number;
}

export interface AppBreakdown {
  bundleId: string;
  appName: string;
  blockedCount: number;
  bytesSaved: number;
}

export interface ThreatCategoryStat {
  category: string;
  count: number;
  percentage: number;
}

export interface AnalyticsState {
  timeRange: AnalyticsTimeRange;
  chartData: TrafficDataPoint[];
  topDomains: DomainStat[];
  appBreakdown: AppBreakdown[];
  threatStats: ThreatCategoryStat[];
  bandwidthSaved: number;
  totalBlocked: number;
  totalAllowed: number;
  isLoading: boolean;
  error: string | null;
  lastRefreshed: number | null;
}

export interface AnalyticsActions {
  setTimeRange: (range: AnalyticsTimeRange) => void;
  fetchAnalytics: () => void;
  refreshData: () => void;
  clearError: () => void;
  /** Reset all analytics state to initial values */
  reset: () => void;

  // Computed
  getComputedTotalBlocked: () => number;
  getComputedTotalSaved: () => number;
  averageBlockedPerDay: () => number;
  blockingRate: () => number;
}

// ── Helpers ──────────────────────────────────────────────────────────

/** Safely get the stats repository, returns null if not available */
function safeGetStatsRepo() {
  try {
    return getServiceContainer().getStatsRepository();
  } catch {
    return null;
  }
}

/** Compute the date range start for a given AnalyticsTimeRange */
function getStartOfRange(range: AnalyticsTimeRange): Date {
  const now = new Date();
  switch (range) {
    case 'day':
      return new Date(now.getFullYear(), now.getMonth(), now.getDate());
    case 'week': {
      const dayOfWeek = now.getDay();
      const diff = dayOfWeek === 0 ? 6 : dayOfWeek - 1; // Monday start
      const start = new Date(now);
      start.setDate(now.getDate() - diff);
      start.setHours(0, 0, 0, 0);
      return start;
    }
    case 'month':
      return new Date(now.getFullYear(), now.getMonth(), 1);
    case 'year':
      return new Date(now.getFullYear(), 0, 1);
  }
}

/** Map BlocklistCategory enum to display category string. Returns '' for Custom (fall through to heuristic). */
function blocklistCategoryToDisplay(category: BlocklistCategory): string {
  switch (category) {
    case BlocklistCategory.Advertising:
      return 'Ads';
    case BlocklistCategory.Tracking:
      return 'Trackers';
    case BlocklistCategory.Malware:
      return 'Malware';
    case BlocklistCategory.Phishing:
      return 'Phishing';
    case BlocklistCategory.Social:
      return 'Social';
    case BlocklistCategory.Gambling:
    case BlocklistCategory.Adult:
      return 'Other';
    case BlocklistCategory.Custom:
      return ''; // Fall through to heuristic
  }
}

/** Known ad serving domains for precise heuristic matching */
const KNOWN_AD_DOMAINS = [
  'doubleclick.net',
  'adsrvr.org',
  'adnxs.com',
  'googlesyndication.com',
  'googleadservices.com',
  'adcolony.com',
  'admob.com',
  'mopub.com',
  'chartboost.com',
  'vungle.com',
  'ironsrc.com',
  'applovin.com',
  'unityads.unity3d.com',
  'advertising.com',
  'adbrite.com',
  'adbuff.com',
  'inmobi.com',
  'smaato.net',
  'rubiconproject.com',
  'openx.net',
  'pubmatic.com',
  'casalemedia.com',
  'criteo.com',
  'taboola.com',
  'outbrain.com',
  'adform.net',
  'smartadserver.com',
  'vidoomy.com',
  'sharethrough.com',
  'indexexchange.com',
  'bidswitch.net',
];

/** Known tracker/analytics domains for precise heuristic matching */
const KNOWN_TRACKER_DOMAINS = [
  'google-analytics.com',
  'hotjar.com',
  'mixpanel.com',
  'segment.io',
  'amplitude.com',
  'branch.io',
  'adjust.com',
  'appsflyer.com',
  'kochava.com',
  'sentry.io',
  'bugsnag.com',
  'newrelic.com',
  'fullstory.com',
  'heap.io',
  'crazyegg.com',
  'optimizely.com',
  'mouseflow.com',
  'clicktale.net',
  'quantserve.com',
  'scorecardresearch.com',
  'moatads.com',
  'chartbeat.com',
  'pingdom.net',
  'urbanairship.com',
];

/** Categorize a domain into a threat category.
 *
 * Resolution order:
 * 1. If a blocklist source category is available (non-Custom), use it directly.
 * 2. Match against known ad/tracker domain lists (exact or subdomain).
 * 3. Use more precise substring heuristics (avoid false positives like "download.com").
 * 4. Default to "Other".
 */
function categorizeDomain(domain: string, sourceCategory?: BlocklistCategory): string {
  // 1. Use blocklist source category if available and meaningful
  if (sourceCategory && sourceCategory !== BlocklistCategory.Custom) {
    const display = blocklistCategoryToDisplay(sourceCategory);
    if (display) return display;
  }

  const d = domain.toLowerCase();

  // 2. Match against known ad domains
  if (KNOWN_AD_DOMAINS.some((pattern) => d === pattern || d.endsWith('.' + pattern))) {
    return 'Ads';
  }

  // 3. Match against known tracker domains
  if (KNOWN_TRACKER_DOMAINS.some((pattern) => d === pattern || d.endsWith('.' + pattern))) {
    return 'Trackers';
  }

  // 4. Precise substring heuristics — avoid matching bare "ad" or "track" inside words
  //    e.g. "download.com" must NOT match as "Ads"
  if (
    d.startsWith('ads.') ||
    d.startsWith('ad.') ||
    /\.ads\./.test(d) ||
    /\.ad\./.test(d) ||
    d.includes('doubleclick') ||
    d.includes('adsrvr') ||
    d.includes('googlesyndication') ||
    d.includes('googleadservices') ||
    d.includes('adserver') ||
    d.includes('advertising') ||
    /[-.]ad[s]?[-.]/.test(d)
  ) {
    return 'Ads';
  }

  if (
    d.includes('tracker') ||
    d.includes('analytics') ||
    d.includes('pixel.') ||
    d.includes('telemetry') ||
    d.includes('tracking')
  ) {
    return 'Trackers';
  }

  if (d.includes('malware') || d.includes('malicious')) {
    return 'Malware';
  }

  if (d.includes('phishing') || d.includes('phish')) {
    return 'Phishing';
  }

  // 5. Default to "Other" for unrecognized domains
  return 'Other';
}

/** Build a mapping from domain → BlocklistCategory using filter rule sources and blocklist source metadata.
 *
 * This allows categorizeDomain to use the authoritative blocklist category instead of heuristics.
 */
async function buildDomainCategoryMap(): Promise<Map<string, BlocklistCategory>> {
  const domainCategoryMap = new Map<string, BlocklistCategory>();

  try {
    const container = getServiceContainer();
    const filterRuleRepo = container.getFilterRuleRepository();
    const blocklistRepo = container.getBlocklistRepository();

    // Get all blocklist sources → sourceId → category
    const sourcesResult = await blocklistRepo.getSources();
    if (!sourcesResult.ok) return domainCategoryMap;
    const sourceCategoryMap = new Map<string, BlocklistCategory>();
    for (const source of sourcesResult.value) {
      sourceCategoryMap.set(source.id, source.category);
    }

    // Get all filter rules → domain → sourceId → category
    const rulesResult = await filterRuleRepo.getRules();
    if (!rulesResult.ok) return domainCategoryMap;
    for (const rule of rulesResult.value) {
      const category = sourceCategoryMap.get(rule.source);
      if (category) {
        domainCategoryMap.set(rule.domain, category);
      }
    }
  } catch {
    // Silently fail — heuristic fallback will be used
  }

  return domainCategoryMap;
}

// ── Store ────────────────────────────────────────────────────────────

export const useAnalyticsStore = create<AnalyticsState & AnalyticsActions>((set, get) => ({
  timeRange: 'day',
  chartData: [],
  topDomains: [],
  appBreakdown: [],
  threatStats: [],
  bandwidthSaved: 0,
  totalBlocked: 0,
  totalAllowed: 0,
  isLoading: false,
  error: null,
  lastRefreshed: null,

  setTimeRange: (range) => {
    set({ timeRange: range });
    get().fetchAnalytics();
  },

  fetchAnalytics: async () => {
    set({ isLoading: true, error: null });

    try {
      const repo = safeGetStatsRepo();
      if (!repo) {
        // Data layer not initialized — show empty state
        set({
          topDomains: [],
          appBreakdown: [],
          chartData: [],
          threatStats: [],
          bandwidthSaved: 0,
          totalBlocked: 0,
          totalAllowed: 0,
          isLoading: false,
          lastRefreshed: Date.now(),
        });
        return;
      }

      const range = get().timeRange;

      // Fetch top domains
      const topDomainsResult = await repo.getTopBlockedDomains(10);
      const topDomains: DomainStat[] = topDomainsResult.ok
        ? topDomainsResult.value.map((d) => ({
            domain: d.domain,
            count: d.count,
            bytesSaved: d.bytesSaved,
          }))
        : [];

      // Fetch per-app stats
      const perAppResult = await repo.getPerAppStats();
      const appBreakdown: AppBreakdown[] = perAppResult.ok
        ? perAppResult.value.map((a) => ({
            bundleId: a.bundleId,
            appName: a.appName,
            blockedCount: a.blockedCount,
            bytesSaved: a.bytesSaved,
          }))
        : [];

      // Fetch total counts
      const totalBlockedResult = await repo.getTotalBlockedCount();
      const totalBlocked = totalBlockedResult.ok ? totalBlockedResult.value : 0;

      const bandwidthSavedResult = await repo.getTotalBytesSaved();
      const bandwidthSaved = bandwidthSavedResult.ok ? bandwidthSavedResult.value : 0;

      // Fetch daily stats for chart data
      const start = getStartOfRange(range);
      const end = new Date();
      const dailyResult = await repo.getDailyStats(start, end);

      const chartData: TrafficDataPoint[] = dailyResult.ok
        ? dailyResult.value.map((s, i) => {
            const dayDate = new Date(start);
            dayDate.setDate(start.getDate() + i);
            return {
              timestamp: dayDate.getTime(),
              blocked: s.blockedCount,
              allowed: s.totalRequests - s.blockedCount,
              bytesSaved: s.bytesSaved,
            };
          })
        : [];

      // Build domain → source category map for authoritative categorization
      const domainCategoryMap = await buildDomainCategoryMap();

      // Compute threat breakdown from top domains
      const categories: Record<string, number> = {
        Ads: 0,
        Trackers: 0,
        Malware: 0,
        Phishing: 0,
        Social: 0,
        Other: 0,
      };

      for (const domain of topDomains) {
        const sourceCategory = domainCategoryMap.get(domain.domain);
        const category = categorizeDomain(domain.domain, sourceCategory);
        categories[category] = (categories[category] || 0) + domain.count;
      }

      const total = Object.values(categories).reduce((sum, c) => sum + c, 0) || 1;
      const threatStats: ThreatCategoryStat[] = Object.entries(categories).map(
        ([category, count]) => ({
          category,
          count,
          percentage: Math.round((count / total) * 100),
        }),
      );

      const totalAllowed = chartData.reduce((sum, p) => sum + p.allowed, 0);

      set({
        topDomains,
        appBreakdown,
        bandwidthSaved,
        totalBlocked,
        totalAllowed,
        chartData,
        threatStats,
        isLoading: false,
        lastRefreshed: Date.now(),
      });
    } catch (e) {
      set({ error: e instanceof Error ? e.message : String(e), isLoading: false });
    }
  },

  refreshData: () => {
    get().fetchAnalytics();
  },

  clearError: () => {
    set({ error: null });
  },

  reset: () => {
    set({
      timeRange: 'day',
      chartData: [],
      topDomains: [],
      appBreakdown: [],
      threatStats: [],
      bandwidthSaved: 0,
      totalBlocked: 0,
      totalAllowed: 0,
      isLoading: false,
      error: null,
      lastRefreshed: null,
    });
  },

  // ── Computed ───────────────────────────────────────────────────────

  getComputedTotalBlocked: () => {
    return get().totalBlocked;
  },

  getComputedTotalSaved: () => {
    return get().bandwidthSaved;
  },

  averageBlockedPerDay: () => {
    const { timeRange, totalBlocked } = get();
    let days: number;
    switch (timeRange) {
      case 'day':
        days = 1;
        break;
      case 'week':
        days = 7;
        break;
      case 'month':
        days = 30;
        break;
      case 'year':
        days = 365;
        break;
    }
    return Math.round(totalBlocked / days);
  },

  blockingRate: () => {
    const { totalBlocked, totalAllowed } = get();
    const total = totalBlocked + totalAllowed;
    if (total === 0) return 0;
    return Math.round((totalBlocked / total) * 100);
  },
}));
