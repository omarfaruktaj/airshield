/**
 * expo-vpn-local — JavaScript API for the AirShield local VPN module.
 *
 * This module provides a complete local VPN solution that:
 * - Intercepts all DNS traffic on the device
 * - Filters domains against a configurable blocklist (Trie-based O(1) lookup)
 * - Supports DNS-over-HTTPS (DoH) for upstream queries
 * - Tracks real-time statistics (blocked count, total requests, bytes saved)
 * - Emits events for stats updates and VPN state changes
 *
 * @module expo-vpn-local
 */

import { requireNativeModule } from 'expo-modules-core';

// ---------------------------------------------------------------------------
// Type Definitions
// ---------------------------------------------------------------------------

/**
 * Configuration for starting the local VPN.
 *
 * @property dnsServers  - List of upstream DNS server IPs (e.g. ["1.1.1.1", "8.8.8.8"]).
 * @property allowedApps - Optional allow-list of app bundle IDs that bypass filtering.
 * @property disallowedApps - Optional deny-list of app bundle IDs that are filtered.
 * @property blocklistRules - Domain patterns to block (supports wildcards like *.adserver.com).
 * @property enableDoh - Whether to use DNS-over-HTTPS for upstream queries.
 */
export interface VpnConfig {
  dnsServers: string[];
  allowedApps?: string[];
  disallowedApps?: string[];
  blocklistRules: string[];
  enableDoh: boolean;
}

/**
 * Real-time VPN statistics.
 *
 * @property blockedCount    - Cumulative number of blocked DNS requests.
 * @property totalRequests   - Cumulative number of total DNS requests seen.
 * @property bytesSaved      - Estimated bytes saved by blocking (response bodies not downloaded).
 * @property activeConnections - Current number of active DNS connections being handled.
 * @property blockedPerSecond - Rate of blocked requests per second (rolling average).
 */
export interface VpnStats {
  blockedCount: number;
  totalRequests: number;
  bytesSaved: number;
  activeConnections: number;
  blockedPerSecond: number;
}

/**
 * Event payload emitted by the VPN module.
 *
 * - `statsUpdate`:  data is {@link VpnStats}
 * - `vpnStateChanged`: data is `{ state: string }` where state is "connected" | "disconnected" | "reconnecting"
 * - `error`: data is `{ error: string }` with a human-readable error message
 */
export type VpnEvent =
  | { type: 'statsUpdate'; data: VpnStats }
  | { type: 'vpnStateChanged'; data: { state: string } }
  | { type: 'error'; data: { error: string } };

/**
 * Represents an installed application on the device.
 *
 * @property bundleId - The unique bundle identifier (e.g. "com.google.chrome").
 * @property appName  - Human-readable application name.
 * @property icon     - Base64-encoded PNG icon, if available.
 */
export interface InstalledApp {
  bundleId: string;
  appName: string;
  icon?: string;
}

/**
 * Event listener subscription handle returned by {@link addEventListener}.
 */
export interface EventSubscription {
  remove: () => void;
}

// ---------------------------------------------------------------------------
// Native Module Bridge
// ---------------------------------------------------------------------------

/**
 * Reference to the native VpnLocal module.
 *
 * The native module is auto-registered via the Expo modules-core bridge
 * and must implement all methods defined below.
 */
const NativeVpnLocal = requireNativeModule('VpnLocal');

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

const VpnLocal = {
  /**
   * Start the local VPN with the given configuration.
   *
   * On Android, this prepares and establishes a VpnService connection.
   * On iOS, this loads and starts a NETunnelProviderManager tunnel.
   *
   * @param config - VPN configuration including DNS servers, blocklist rules, and DoH setting.
   * @returns Promise that resolves when the VPN is established, or rejects on error.
   *
   * @example
   * ```ts
   * await VpnLocal.startVpn({
   *   dnsServers: ['1.1.1.1', '1.0.0.1'],
   *   blocklistRules: ['*.adserver.com', 'tracker.io'],
   *   enableDoh: true,
   * });
   * ```
   */
  startVpn(config: VpnConfig): Promise<void> {
    return NativeVpnLocal.startVpn(config);
  },

  /**
   * Stop the currently running VPN.
   *
   * Tears down the VPN interface, stops the DNS proxy, and resets stats.
   *
   * @returns Promise that resolves when the VPN is fully stopped.
   */
  stopVpn(): Promise<void> {
    return NativeVpnLocal.stopVpn();
  },

  /**
   * Retrieve the current VPN statistics.
   *
   * @returns Promise resolving to the latest {@link VpnStats} snapshot.
   */
  getStats(): Promise<VpnStats> {
    return NativeVpnLocal.getStats();
  },

  /**
   * Subscribe to VPN events (stats updates, state changes, errors).
   *
   * @param event   - Event name: 'statsUpdate', 'vpnStateChanged', or 'error'.
   * @param handler - Callback invoked with the event payload.
   * @returns Subscription handle with a `remove()` method to unsubscribe.
   *
   * @example
   * ```ts
   * const sub = VpnLocal.addEventListener('statsUpdate', (event) => {
   *   console.log('Blocked:', event.data.blockedCount);
   * });
   * // Later:
   * sub.remove();
   * ```
   */
  addEventListener(event: string, handler: (event: VpnEvent) => void): EventSubscription {
    return NativeVpnLocal.addListener(event, handler) as EventSubscription;
  },

  /**
   * Check whether the VPN is currently active and running.
   *
   * @returns Promise resolving to `true` if the VPN tunnel is established.
   */
  isVpnActive(): Promise<boolean> {
    return NativeVpnLocal.isVpnActive();
  },

  /**
   * Retrieve the current VPN state as a string.
   *
   * @returns Promise resolving to "connected", "disconnected", "connecting", etc.
   */
  getState(): Promise<string> {
    return NativeVpnLocal.getState();
  },

  /**
   * Request VPN permission from the user.
   *
   * On Android, this launches the system VPN confirmation dialog.
   * On iOS, this requests the VPN configuration entitlement.
   *
   * @returns Promise resolving to `true` if permission was granted.
   */
  requestVpnPermission(): Promise<boolean> {
    return NativeVpnLocal.requestVpnPermission();
  },

  /**
   * Update the full VPN configuration while it is running.
   *
   * @param config - New configuration.
   */
  updateConfig(config: VpnConfig): Promise<void> {
    return NativeVpnLocal.updateConfig(config);
  },

  /**
   * Dynamically update the blocklist filter rules while the VPN is running.
   *
   * The new rules completely replace the existing blocklist.
   *
   * @param rules - Array of domain patterns (supports wildcards).
   * @returns Promise that resolves when the rules have been applied.
   */
  updateFilterRules(rules: string[]): Promise<void> {
    return NativeVpnLocal.updateFilterRules(rules);
  },

  /**
   * Get a list of installed applications on the device.
   *
   * Useful for building allow/deny lists in the UI.
   *
   * @returns Promise resolving to an array of {@link InstalledApp} objects.
   */
  getInstalledApps(): Promise<InstalledApp[]> {
    return NativeVpnLocal.getInstalledApps();
  },

  /**
   * Convenience method to subscribe to VPN state changes.
   */
  onStateChange(handler: (state: string) => void): EventSubscription {
    return NativeVpnLocal.addListener('vpnStateChanged', (event: any) => {
      handler(event.state);
    }) as EventSubscription;
  },

  /**
   * Convenience method to subscribe to statistics updates.
   */
  onStatsUpdate(handler: (stats: VpnStats) => void): EventSubscription {
    return NativeVpnLocal.addListener('statsUpdate', (event: any) => {
      handler(event);
    }) as EventSubscription;
  },

  /**
   * Convenience method to subscribe to blocked request events.
   */
  onBlockedRequest(handler: (domain: string, appBundleId: string) => void): EventSubscription {
    return NativeVpnLocal.addListener('blockedRequest', (event: any) => {
      handler(event.domain, event.appBundleId || 'unknown');
    }) as EventSubscription;
  },

  /**
   * Internal helper to identify the module source (real vs mock).
   */
  getModuleSource(): 'real' | 'mock' {
    return 'real';
  }
};

export default VpnLocal;
