/**
 * Expo Module Definition for expo-vpn-local.
 *
 * This file registers the native VpnLocal module with the Expo modules-core
 * runtime. The actual method implementations live in the platform-specific
 * native code (Kotlin for Android, Swift for iOS).
 *
 * @module expo-vpn-local/definition
 */

import { requireNativeModule } from 'expo-modules-core';

/**
 * Type definition for the native VpnLocal module.
 *
 * Every method declared here must have a corresponding @ExpoMethod
 * implementation in both:
 * - android/…/VpnLocalModule.kt
 * - ios/VpnLocalModule.swift
 */
interface VpnLocalModuleType {
  /**
   * Start the local VPN with the provided configuration.
   */
  startVpn(config: Record<string, unknown>): Promise<void>;

  /**
   * Stop the currently running VPN.
   */
  stopVpn(): Promise<void>;

  /**
   * Get current VPN statistics.
   */
  getStats(): Promise<Record<string, number>>;

  /**
   * Check if VPN is currently active.
   */
  isVpnActive(): Promise<boolean>;

  /**
   * Request VPN permission from the OS.
   */
  requestVpnPermission(): Promise<boolean>;

  /**
   * Update the domain blocklist filter rules.
   */
  updateFilterRules(rules: string[]): Promise<void>;

  /**
   * Get a list of installed applications.
   */
  getInstalledApps(): Promise<Array<Record<string, string>>>;
}

/**
 * Require the native VpnLocal module.
 *
 * This call tells the Expo module system to load the platform-specific
 * native implementation. If the module is not found, an error is thrown
 * at runtime.
 */
const VpnLocalModule = requireNativeModule<VpnLocalModuleType>('VpnLocal');

export default VpnLocalModule;
