/**
 * Application-wide constants for AirShield.
 * Central location for all magic values and configuration defaults.
 */

// ── App Metadata ─────────────────────────────────────────────────────

export const APP_NAME = 'AirShield';
export const APP_VERSION = '1.0.0';
export const APP_BUILD_NUMBER = 1;

// ── VPN ──────────────────────────────────────────────────────────────

export const VPN_NOTIFICATION_CHANNEL = 'airshield_vpn';
export const VPN_NOTIFICATION_ID = 1;
export const VPN_NOTIFICATION_TITLE = 'AirShield is active';
export const VPN_NOTIFICATION_BODY = 'Your connection is protected';

/** Maximum number of concurrent VPN connections allowed by the OS */
export const VPN_MAX_CONNECTIONS = 1;

// ── DNS ──────────────────────────────────────────────────────────────

export const DEFAULT_DNS_SERVERS = [
  { name: 'Cloudflare', primary: '1.1.1.1', secondary: '1.0.0.1' },
  { name: 'Google', primary: '8.8.8.8', secondary: '8.8.4.4' },
  { name: 'Quad9', primary: '9.9.9.9', secondary: '149.112.112.112' },
  { name: 'AdGuard DNS', primary: '94.140.14.14', secondary: '94.140.15.15' },
  { name: 'NextDNS', primary: '45.90.28.0', secondary: '45.90.30.0' },
] as const;

// ── Predefined Blocklists ───────────────────────────────────────────

export interface BlocklistDefinition {
  id: string;
  name: string;
  description: string;
  url: string;
  category: 'ads' | 'trackers' | 'malware' | 'social' | 'gambling' | 'general';
  format: 'hosts' | 'domain' | 'adblock';
  estimatedEntries: number;
  recommended: boolean;
}

export const PREDEFINED_BLOCKLISTS: BlocklistDefinition[] = [
  {
    id: 'easylist',
    name: 'EasyList',
    description: 'Primary filter list for removing ads from web pages',
    url: 'https://easylist.to/easylist/easylist.txt',
    category: 'ads',
    format: 'adblock',
    estimatedEntries: 60000,
    recommended: true,
  },
  {
    id: 'easyprivacy',
    name: 'EasyPrivacy',
    description: 'Supplementary filter for tracking and analytics',
    url: 'https://easylist.to/easylist/easyprivacy.txt',
    category: 'trackers',
    format: 'adblock',
    estimatedEntries: 30000,
    recommended: true,
  },
  {
    id: 'adguard-base',
    name: 'AdGuard Base',
    description: 'AdGuard base filter for ad blocking',
    url: 'https://filters.adtidy.org/extension/chromium/filters/2.txt',
    category: 'ads',
    format: 'adblock',
    estimatedEntries: 50000,
    recommended: true,
  },
  {
    id: 'stevenblack-hosts',
    name: 'StevenBlack Hosts',
    description: 'Consolidated hosts file for ad, malware, and fakenews blocking',
    url: 'https://raw.githubusercontent.com/StevenBlack/hosts/master/hosts',
    category: 'general',
    format: 'hosts',
    estimatedEntries: 180000,
    recommended: true,
  },
  {
    id: 'oisd-full',
    name: 'OISD Full',
    description: 'Comprehensive blocklist covering ads, trackers, and malware',
    url: 'https://big.oisd.nl/unbound',
    category: 'general',
    format: 'domain',
    estimatedEntries: 400000,
    recommended: true,
  },
  {
    id: 'hagezi-multi',
    name: 'HaGeZi Multi PRO++',
    description: 'Multi-purpose blocklist with aggressive blocking',
    url: 'https://cdn.jsdelivr.net/gh/hagezi/dns-blocklists@latest/unbound/pro.plus.blacklist.conf',
    category: 'general',
    format: 'domain',
    estimatedEntries: 350000,
    recommended: false,
  },
  {
    id: 'adguard-tracking',
    name: 'AdGuard Tracking',
    description: 'Filter for various online counters and web analytics tools',
    url: 'https://filters.adtidy.org/extension/chromium/filters/3.txt',
    category: 'trackers',
    format: 'adblock',
    estimatedEntries: 15000,
    recommended: false,
  },
  {
    id: 'adguard-social',
    name: 'AdGuard Social Media',
    description: 'Remove social media widgets and buttons',
    url: 'https://filters.adtidy.org/extension/chromium/filters/4.txt',
    category: 'social',
    format: 'adblock',
    estimatedEntries: 8000,
    recommended: false,
  },
  {
    id: 'phishing-army',
    name: 'Phishing Army',
    description: 'Blocklist for phishing and malware domains',
    url: 'https://phishing.army/download/phishing_army_blocklist_extended.txt',
    category: 'malware',
    format: 'domain',
    estimatedEntries: 30000,
    recommended: false,
  },
  {
    id: 'gambling-blocklist',
    name: 'Gambling Blocklist',
    description: 'Block gambling and betting websites',
    url: 'https://raw.githubusercontent.com/StevenBlack/hosts/master/alternates/gambling/hosts',
    category: 'gambling',
    format: 'hosts',
    estimatedEntries: 50000,
    recommended: false,
  },
  {
    id: 'doh-force-fallback',
    name: 'DNS-over-HTTPS Fallback',
    description: 'Blocks common DoH endpoints to force apps to fall back to plain DNS for interception',
    url: 'https://raw.githubusercontent.com/skylot/doh-blocklist/master/doh-domains.txt',
    category: 'general',
    format: 'domain',
    estimatedEntries: 100,
    recommended: true,
  },
];

// ── Schedule Defaults ────────────────────────────────────────────────

export const SCHEDULE_DEFAULTS = {
  /** Default start hour for a new schedule (22:00 / 10 PM) */
  DEFAULT_START_HOUR: 22,
  /** Default end hour for a new schedule (07:00 / 7 AM) */
  DEFAULT_END_HOUR: 7,
  /** Default days of week (all) */
  DEFAULT_DAYS: [0, 1, 2, 3, 4, 5, 6] as number[],
  /** Maximum number of schedules allowed */
  MAX_SCHEDULES: 10,
} as const;

// ── Widget ───────────────────────────────────────────────────────────

export const WIDGET_UPDATE_INTERVAL = 15 * 60 * 1000; // 15 minutes in ms

// ── Filter Rules ─────────────────────────────────────────────────────

export const FILTER_RULE_DEFAULTS = {
  /** Maximum number of custom filter rules */
  MAX_CUSTOM_RULES: 5000,
  /** Maximum domain length */
  MAX_DOMAIN_LENGTH: 253,
  /** Maximum label length (part between dots) */
  MAX_LABEL_LENGTH: 63,
} as const;

// ── Logging ──────────────────────────────────────────────────────────

export const LOG_RETENTION_DAYS = 30;
export const LOG_MAX_ENTRIES = 10000;

// ── Network ──────────────────────────────────────────────────────────

export const BLOCKLIST_FETCH_TIMEOUT = 30_000; // 30 seconds
export const BLOCKLIST_UPDATE_INTERVAL = 24 * 60 * 60 * 1000; // 24 hours

// ── Analytics ────────────────────────────────────────────────────────

export const ANALYTICS_MAX_EVENTS = 1000;
export const ANALYTICS_RETENTION_DAYS = 90;

// ── MMKV Storage IDs ─────────────────────────────────────────────────

export const StorageIds = {
  DEFAULT: 'airshield_default',
  STATS: 'airshield_stats',
  BLOCKLISTS: 'airshield_blocklists',
  FILTER_RULES: 'airshield_filter_rules',
  SCHEDULES: 'airshield_schedules',
  APP_PROFILES: 'airshield_app_profiles',
  SETTINGS: 'airshield_settings',
} as const;

// ── Sentry DSN ───────────────────────────────────────────────────────

export const SENTRY_DSN = process.env.EXPO_PUBLIC_SENTRY_DSN ?? '';

// ── MMKV Storage Keys ────────────────────────────────────────────────

export const StorageKeys = {
  // VPN
  VPN_ENABLED: 'vpn_enabled',
  VPN_START_TIME: 'vpn_start_time',

  // DNS
  SELECTED_DNS: 'selected_dns',

  // Theme
  THEME_PREFERENCE: 'theme_preference',

  // Onboarding
  ONBOARDING_COMPLETED: 'onboarding_completed',

  // Blocklists
  BLOCKLIST_LAST_UPDATE: 'blocklist_last_update',
  BLOCKLIST_UPDATE_ENABLED: 'blocklist_update_enabled',

  // Schedule
  SCHEDULE_ENABLED: 'schedule_enabled',

  // Stats
  TOTAL_BYTES_BLOCKED: 'total_bytes_blocked',
  TOTAL_REQUESTS_BLOCKED: 'total_requests_blocked',
  TOTAL_REQUESTS: 'total_requests',

  // Analytics
  ANALYTICS_EVENTS: 'analytics_events',

  // Filter
  FILTER_MODE: 'filter_mode',
} as const;
