/**
 * Domain enum types used across entities and use cases.
 * Pure TypeScript enums with no framework dependencies.
 */

/** Filter rule action type */
export enum FilterRuleType {
  Block = 'block',
  Allow = 'allow',
}

/** Blocklist source format */
export enum BlocklistFormat {
  Domains = 'domains',
  Hosts = 'hosts',
  AdGuard = 'adguard',
  Dnsmasq = 'dnsmasq',
}

/** Blocklist category */
export enum BlocklistCategory {
  Advertising = 'advertising',
  Tracking = 'tracking',
  Malware = 'malware',
  Phishing = 'phishing',
  Gambling = 'gambling',
  Social = 'social',
  Adult = 'adult',
  Custom = 'custom',
}

/** Per-app filter profile */
export enum FilterProfile {
  Default = 'default',
  Strict = 'strict',
  None = 'none',
}

/** Schedule action type */
export enum ScheduleAction {
  Start = 'start',
  Stop = 'stop',
}

/** Day of week for scheduling */
export enum DayOfWeek {
  Monday = 1,
  Tuesday = 2,
  Wednesday = 3,
  Thursday = 4,
  Friday = 5,
  Saturday = 6,
  Sunday = 0,
}

/** DNS encryption protocol */
export enum DnsEncryption {
  None = 'none',
  Doh = 'doh',
  Dot = 'dot',
  Doq = 'doq',
}

/** Time range for stats aggregation */
export enum StatsTimeRange {
  LastHour = 'last_hour',
  Last24Hours = 'last_24_hours',
  Last7Days = 'last_7_days',
  Last30Days = 'last_30_days',
  AllTime = 'all_time',
}

/** VPN connection state */
export enum VpnState {
  Connected = 'connected',
  Connecting = 'connecting',
  Disconnected = 'disconnected',
  Disconnecting = 'disconnecting',
  Error = 'error',
}
