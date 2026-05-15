/**
 * expo-vpn-local — TypeScript wrapper for the AirShield local VPN native module.
 *
 * This module provides a typed, unified interface to the native VPN module.
 * It uses `requireNativeModule('VpnLocal')` from `expo-modules-core` as the
 * primary resolution mechanism, with a `NativeModules` fallback for dev/debug
 * environments.
 *
 * **Development Mock**: When the native module is unavailable (e.g. in a
 * simulator or during development without native code), a mock is provided
 * that simulates VPN behavior with incrementing stats. This mock is ONLY
 * active when `__DEV__` is true. Use `isNativeModuleAvailable()` to check
 * whether the real native module is loaded.
 *
 * Method names are unified with the Expo module definition at
 * `modules/expo-vpn-local/expo-vpn-local.ts` and the native implementations
 * in Kotlin (Android) and Swift (iOS).
 *
 * @module expo-vpn-local
 */

import { NativeModules, NativeEventEmitter, EmitterSubscription } from 'react-native';
import { requireNativeModule } from 'expo-modules-core';
import { VpnState } from '@/domain/types/enums';
import { VpnStats, BlockedRequest } from '@/domain/entities';

// ---------------------------------------------------------------------------
// VpnState validation (Issue #4 — safe string-to-enum cast)
// ---------------------------------------------------------------------------

/**
 * Type guard that validates whether a raw string value is a valid VpnState.
 *
 * The native module returns state as a plain string (e.g. "connected",
 * "disconnected"). Without validation, a raw `as VpnState` cast could
 * silently introduce an invalid enum value. This guard ensures only
 * legitimate values pass through.
 */
function isValidVpnState(value: string): value is VpnState {
  return Object.values(VpnState).includes(value as VpnState);
}

/**
 * Validate and convert a raw string to VpnState, falling back to
 * VpnState.Disconnected if the value is unrecognised.
 */
function toVpnState(raw: string): VpnState {
  if (isValidVpnState(raw)) {
    return raw;
  }
  if (__DEV__) {
    console.warn(
      `[expo-vpn-local] Unrecognised VpnState "${raw}", falling back to Disconnected. ` +
        `Valid values: ${Object.values(VpnState).join(', ')}`,
    );
  }
  return VpnState.Disconnected;
}

// ---------------------------------------------------------------------------
// Native module interface — matches the Expo module definition
// ---------------------------------------------------------------------------

/**
 * Interface that mirrors the Expo module definition at
 * `modules/expo-vpn-local/expo-vpn-local.ts` and the native implementations.
 *
 * Every method declared here must have a corresponding @ExpoMethod /
 * AsyncFunction implementation in both:
 * - android/…/VpnLocalModule.kt
 * - ios/VpnLocalModule.swift
 */
interface VpnNativeModule {
  /** Start the local VPN with the provided configuration. */
  startVpn(config: Record<string, unknown>): Promise<void>;

  /** Stop the currently running VPN. */
  stopVpn(): Promise<void>;

  /** Get current VPN statistics. */
  getStats(): Promise<Record<string, number>>;

  /** Check if VPN is currently active. */
  isVpnActive(): Promise<boolean>;

  /** Request VPN permission from the OS. */
  requestVpnPermission(): Promise<boolean>;

  /** Update the domain blocklist filter rules while the VPN is running. */
  updateFilterRules(rules: string[]): Promise<void>;

  /** Get a list of installed applications. */
  getInstalledApps(): Promise<Array<Record<string, string>>>;

  // Event emitter methods required by NativeEventEmitter
  addListener(eventName: string): void;
  removeListeners(count: number): void;
}

// ---------------------------------------------------------------------------
// Minimal interface for NativeEventEmitter compatibility
// ---------------------------------------------------------------------------

/**
 * Minimal interface that NativeEventEmitter requires from a native module.
 * NativeEventEmitter calls addListener/removeListeners on the native module
 * to manage event subscriptions. This interface describes just those methods
 * without requiring the full NativeModules type.
 */
interface NativeModuleWithListeners {
  addListener: (eventType: string) => void;
  removeListeners: (count: number) => void;
}

// ---------------------------------------------------------------------------
// Module resolution (Issue #2 — consistent resolution mechanism)
// ---------------------------------------------------------------------------

/**
 * Attempt to resolve the native module using the Expo modules-core bridge.
 *
 * `requireNativeModule('VpnLocal')` matches the module name declared in
 * `expo-module.config.json` and the `Name("VpnLocal")` definition in both
 * Kotlin and Swift. This is the primary and recommended resolution path.
 */
function resolveNativeModule(): {
  module: VpnNativeModule | null;
  source: 'requireNativeModule' | 'NativeModules' | 'mock';
} {
  try {
    const mod = requireNativeModule<VpnNativeModule>('VpnLocal');
    return { module: mod, source: 'requireNativeModule' };
  } catch {
    // requireNativeModule throws if the module is not available.
    // Fall back to NativeModules for dev/debug environments.
    const fallback = NativeModules.ExpoVpnLocal as VpnNativeModule | undefined;
    if (fallback) {
      return { module: fallback, source: 'NativeModules' };
    }
    return { module: null, source: 'mock' };
  }
}

const { module: nativeModule, source: moduleSource } = resolveNativeModule();


// ---------------------------------------------------------------------------
// Development mock (Issue #3 — useful dev mock with simulated behavior)
// ---------------------------------------------------------------------------

/**
 * Incrementing counter for the development mock. Allows simulated stats
 * that change over time, giving a more realistic development experience.
 */
let mockBlockedCount = 0;
let mockTotalRequests = 0;

/**
 * Development-only mock that simulates VPN behavior.
 *
 * **IMPORTANT**: This mock is only used when `__DEV__` is true AND the
 * native module is unavailable (e.g. in a simulator). It should NEVER
 * be active in production.
 *
 * The mock provides:
 * - `startVpn` / `stopVpn` that resolve after a short delay
 * - `isVpnActive` that tracks simulated connection state
 * - `requestVpnPermission` that always grants permission
 * - `updateFilterRules` / `getInstalledApps` stubs
 * - Incrementing stats via `getStats`
 */
const devMock: VpnNativeModule = {
  startVpn: async (_config: Record<string, unknown>) => {
    if (__DEV__) console.info('[expo-vpn-local:dev-mock] startVpn called — simulating connection');
    mockBlockedCount = 0;
    mockTotalRequests = 0;
    await new Promise((r) => setTimeout(r, 300));
  },
  stopVpn: async () => {
    if (__DEV__)
      console.info('[expo-vpn-local:dev-mock] stopVpn called — simulating disconnection');
    await new Promise((r) => setTimeout(r, 200));
  },
  getStats: async () => {
    // Simulate incrementing stats so the UI shows changing numbers
    mockBlockedCount += Math.floor(Math.random() * 3) + 1;
    mockTotalRequests += Math.floor(Math.random() * 8) + 5;
    return {
      blockedCount: mockBlockedCount,
      totalRequests: mockTotalRequests,
      bytesSaved: mockBlockedCount * 2048,
      activeConnections: Math.floor(Math.random() * 5) + 1,
      blockedPerSecond: Number((Math.random() * 2).toFixed(1)),
    };
  },
  isVpnActive: async () => {
    // In the mock, consider VPN active after startVpn was called
    return mockBlockedCount > 0;
  },
  requestVpnPermission: async () => {
    if (__DEV__)
      console.info('[expo-vpn-local:dev-mock] requestVpnPermission called — always granting');
    return true;
  },
  updateFilterRules: async (_rules: string[]) => {
    if (__DEV__) console.info('[expo-vpn-local:dev-mock] updateFilterRules called — no-op');
  },
  getInstalledApps: async () => {
    if (__DEV__)
      console.info('[expo-vpn-local:dev-mock] getInstalledApps called — returning empty array');
    return [];
  },
  addListener: () => {},
  removeListeners: () => {},
};

// ---------------------------------------------------------------------------
// Resolve the final module reference
// ---------------------------------------------------------------------------

/**
 * The resolved native module (or development mock).
 *
 * Resolution order:
 * 1. `requireNativeModule('VpnLocal')` — primary (Expo modules-core bridge)
 * 2. `NativeModules.ExpoVpnLocal` — fallback for dev/debug environments
 * 3. Development mock — only when `__DEV__` is true and no native module is available
 */
const resolvedModule: VpnNativeModule =
  nativeModule ?? (__DEV__ ? devMock : createUnavailableStub());

/**
 * Create a stub that throws for every method call. Used when the native
 * module is unavailable in production — calling any method will produce
 * a clear error message rather than a cryptic null reference error.
 */
function createUnavailableStub(): VpnNativeModule {
  const msg =
    '[expo-vpn-local] Native module is not available. ' +
    'Ensure the native module is properly linked and the app is rebuilt.';
  const throwFn = () => {
    throw new Error(msg);
  };
  return {
    startVpn: () => Promise.reject(new Error(msg)),
    stopVpn: () => Promise.reject(new Error(msg)),
    getStats: () => Promise.reject(new Error(msg)),
    isVpnActive: () => Promise.reject(new Error(msg)),
    requestVpnPermission: () => Promise.reject(new Error(msg)),
    updateFilterRules: () => Promise.reject(new Error(msg)),
    getInstalledApps: () => Promise.reject(new Error(msg)),
    addListener: throwFn,
    removeListeners: throwFn,
  };
}

// ---------------------------------------------------------------------------
// Typed wrapper class
// ---------------------------------------------------------------------------

/**
 * Typed wrapper around the native VPN module.
 *
 * Provides a strongly-typed, async interface that matches the Expo module
 * definition. All methods return Promises. Event subscriptions use
 * NativeEventEmitter for type-safe callbacks.
 */
class VpnModule {
  private emitter: NativeEventEmitter | null = null;

  /**
   * Check whether the real native module is loaded (vs. development mock).
   *
   * Use this to conditionally enable/disable UI features that depend on
   * the native module being present.
   *
   * @returns `true` if the real native module (via `requireNativeModule` or
   *          `NativeModules`) is loaded; `false` if using the dev mock.
   */
  isNativeModuleAvailable(): boolean {
    return moduleSource !== 'mock';
  }

  /**
   * Get the module resolution source for debugging.
   *
   * @returns 'requireNativeModule' | 'NativeModules' | 'mock'
   */
  getModuleSource(): 'requireNativeModule' | 'NativeModules' | 'mock' {
    return moduleSource;
  }

  /**
   * Check whether the development mock is currently active.
   *
   * Returns `true` when the VPN module is using the dev mock instead
   * of a real native module. This can be used to show a development
   * banner in the UI or to guard against mock usage in production.
   *
   * @returns `true` if the dev mock is the active module.
   */
  isDevelopmentMode(): boolean {
    return moduleSource === 'mock';
  }

  private getEmitter(): NativeEventEmitter {
    if (!this.emitter) {
      // Use the minimal NativeModuleWithListeners interface instead of
      // casting to NativeModules (which bypasses TypeScript's type checking).
      // The resolvedModule already implements addListener/removeListeners
      // via VpnNativeModule, so it satisfies NativeModuleWithListeners.
      this.emitter = new NativeEventEmitter(resolvedModule as unknown as NativeModuleWithListeners);
    }
    return this.emitter;
  }

  /**
   * Start the local VPN with the provided configuration.
   *
   * On Android, this prepares and establishes a VpnService connection.
   * On iOS, this loads and starts a NETunnelProviderManager tunnel.
   *
   * @param config - VPN configuration object (NOT a JSON string).
   * @returns Promise that resolves when the VPN is established.
   */
  startVpn(config: Record<string, unknown>): Promise<void> {
    return resolvedModule.startVpn(config);
  }

  /**
   * Stop the currently running VPN.
   *
   * @returns Promise that resolves when the VPN is fully stopped.
   */
  stopVpn(): Promise<void> {
    return resolvedModule.stopVpn();
  }

  /**
   * Check whether the VPN is currently active and running.
   *
   * @returns Promise resolving to `true` if the VPN tunnel is established.
   */
  isVpnActive(): Promise<boolean> {
    return resolvedModule.isVpnActive();
  }

  /**
   * Request VPN permission from the user.
   *
   * On Android, this launches the system VPN confirmation dialog.
   * On iOS, this requests the VPN configuration entitlement.
   *
   * @returns Promise resolving to `true` if permission was granted.
   */
  requestVpnPermission(): Promise<boolean> {
    return resolvedModule.requestVpnPermission();
  }

  /**
   * Dynamically update the blocklist filter rules while the VPN is running.
   *
   * The new rules completely replace the existing blocklist.
   *
   * @param rules - Array of domain patterns (supports wildcards).
   * @returns Promise that resolves when the rules have been applied.
   */
  updateFilterRules(rules: string[]): Promise<void> {
    return resolvedModule.updateFilterRules(rules);
  }

  /**
   * Get a list of installed applications on the device.
   *
   * On Android, returns all apps with a launch intent.
   * On iOS, returns a limited set of apps with detectable URL schemes.
   *
   * @returns Promise resolving to an array of { bundleId, appName } objects.
   */
  getInstalledApps(): Promise<Array<Record<string, string>>> {
    return resolvedModule.getInstalledApps();
  }

  /**
   * Get the current VPN state as a validated VpnState enum value.
   *
   * Unlike the raw native method (which returns a string), this method
   * validates the value against the VpnState enum and falls back to
   * `VpnState.Disconnected` if the value is unrecognised.
   *
   * @returns Promise resolving to a validated VpnState.
   */
  async getState(): Promise<VpnState> {
    // The native module may not have a dedicated getState method;
    // we derive state from isVpnActive() as a practical approach.
    // Alternatively, some native implementations emit state via events.
    try {
      const active = await resolvedModule.isVpnActive();
      return active ? VpnState.Connected : VpnState.Disconnected;
    } catch {
      return VpnState.Disconnected;
    }
  }

  /**
   * Get current VPN statistics from the native module.
   *
   * @returns Promise resolving to a stats map.
   */
  getStats(): Promise<Record<string, number>> {
    return resolvedModule.getStats();
  }

  // ── Event Subscriptions ──────────────────────────────────────────────

  /**
   * Subscribe to VPN state change events.
   *
   * The callback receives a validated VpnState enum value. Invalid states
   * from the native module are converted to VpnState.Disconnected with a
   * console warning.
   *
   * @param callback - Called with the new VpnState.
   * @returns EmitterSubscription handle with a `remove()` method.
   */
  onStateChange(callback: (state: VpnState) => void): EmitterSubscription {
    return this.getEmitter().addListener('vpnStateChanged', (payload: { state: string }) => {
      const validatedState = toVpnState(payload.state);
      callback(validatedState);
    });
  }

  /**
   * Subscribe to individual blocked request events.
   *
   * @param callback - Called with a BlockedRequest domain entity.
   * @returns EmitterSubscription handle with a `remove()` method.
   */
  onBlockedRequest(callback: (request: BlockedRequest) => void): EmitterSubscription {
    return this.getEmitter().addListener(
      'onBlockedRequest',
      (raw: {
        id: string;
        domain: string;
        appBundleId: string;
        timestamp: number;
        ruleId: string;
        bytesSaved: number;
      }) => {
        callback(
          BlockedRequest.reconstitute({
            id: raw.id ?? '',
            domain: raw.domain ?? '',
            appBundleId: raw.appBundleId ?? '',
            timestamp: new Date(raw.timestamp ?? Date.now()),
            ruleId: raw.ruleId ?? '',
            bytesSaved: raw.bytesSaved ?? 0,
          }),
        );
      },
    );
  }

  /**
   * Subscribe to aggregate VPN stats update events.
   *
   * @param callback - Called with a VpnStats domain entity.
   * @returns EmitterSubscription handle with a `remove()` method.
   */
  onStatsUpdate(callback: (stats: VpnStats) => void): EmitterSubscription {
    return this.getEmitter().addListener(
      'statsUpdate',
      (raw: {
        blockedCount: number;
        totalRequests: number;
        bytesSaved: number;
        activeConnections: number;
        blockedPerSecond: number;
        topBlockedDomains?: Array<{ domain: string; count: number; bytesSaved: number }>;
        perAppBreakdown?: Array<{
          bundleId: string;
          appName: string;
          blockedCount: number;
          bytesSaved: number;
        }>;
      }) => {
        callback(
          VpnStats.reconstitute({
            blockedCount: raw.blockedCount ?? 0,
            totalRequests: raw.totalRequests ?? 0,
            bytesSaved: raw.bytesSaved ?? 0,
            activeConnections: raw.activeConnections ?? 0,
            blockedPerSecond: raw.blockedPerSecond ?? 0,
            topBlockedDomains: raw.topBlockedDomains ?? [],
            perAppBreakdown: raw.perAppBreakdown ?? [],
          }),
        );
      },
    );
  }
}

// ---------------------------------------------------------------------------
// Singleton export
// ---------------------------------------------------------------------------

export default new VpnModule();

// Export the validation utility for use in other modules
export { isValidVpnState, toVpnState };
