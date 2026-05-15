import Foundation
import NetworkExtension
import ExpoModulesCore

/**
 * Expo Module that provides the JavaScript API for the local VPN on iOS.
 *
 * This module bridges the React Native / Expo JS layer to the native
 * iOS NetworkExtension framework. It manages a NETunnelProviderManager
 * that controls the PacketTunnelProvider extension.
 *
 * ## Events emitted to JavaScript
 * - `statsUpdate`     — Emitted periodically with DNS proxy statistics.
 * - `vpnStateChanged` — Emitted when the VPN connects or disconnects.
 * - `error`           — Emitted when an unrecoverable error occurs.
 *
 * ## Important Notes
 * - iOS requires the Network Extension entitlement (`com.apple.developer.networking.networkextension`)
 *   in the app's provisioning profile.
 * - The `PacketTunnelProvider` runs in a separate process; communication
 *   happens via `NETunnelProviderManager.sendProviderMessage(_:completionHandler:)`.
 * - VPN permission is requested by calling `loadFromPreferences` followed
 *   by `saveToPreferences` on the manager.
 *
 * ## Usage in JS
 * ```ts
 * import VpnLocal from 'expo-vpn-local';
 * await VpnLocal.startVpn({ dnsServers: ['1.1.1.1'], blocklistRules: ['*.ad.com'], enableDoh: true });
 * ```
 */
public class VpnLocalModule: Module {

    // -----------------------------------------------------------------------
    // Instance state
    // -----------------------------------------------------------------------

    /** The NETunnelProviderManager for the VPN profile. */
    private var vpnManager: NETunnelProviderManager?

    /** Timer for periodic stats polling. */
    private var statsTimer: Timer?

    /** Interval in seconds between stats updates. */
    private let statsUpdateInterval: TimeInterval = 1.0

    // -----------------------------------------------------------------------
    // Module definition
    // -----------------------------------------------------------------------

    /**
     * Defines the Expo module: name, events, and exported async functions.
     */
    public func definition() -> ModuleDefinition {

        // Module name — must match the name used in requireNativeModule('VpnLocal').
        Name("VpnLocal")

        // Events that can be emitted to JavaScript.
        Events("statsUpdate", "vpnStateChanged", "error", "blockedRequest")

        // -------------------------------------------------------------------
        // startVpn(config: VpnConfig): Promise<void>
        // -------------------------------------------------------------------
        AsyncFunction("startVpn") { (config: [String: Any], promise: Promise) in
            self.startVpn(config: config, promise: promise)
        }

        // -------------------------------------------------------------------
        // stopVpn(): Promise<void>
        // -------------------------------------------------------------------
        AsyncFunction("stopVpn") { (promise: Promise) in
            self.stopVpn(promise: promise)
        }

        // -------------------------------------------------------------------
        // getStats(): Promise<VpnStats>
        // -------------------------------------------------------------------
        AsyncFunction("getStats") { (promise: Promise) in
            self.getStats(promise: promise)
        }

        // -------------------------------------------------------------------
        // isVpnActive(): Promise<boolean>
        // -------------------------------------------------------------------
        AsyncFunction("isVpnActive") { (promise: Promise) in
            self.isVpnActive(promise: promise)
        }

        // -------------------------------------------------------------------
        // requestVpnPermission(): Promise<boolean>
        // -------------------------------------------------------------------
        AsyncFunction("requestVpnPermission") { (promise: Promise) in
            self.requestVpnPermission(promise: promise)
        }

        // -------------------------------------------------------------------
        // updateFilterRules(rules: string[]): Promise<void>
        // -------------------------------------------------------------------
        AsyncFunction("updateFilterRules") { (rules: [String], promise: Promise) in
            self.updateFilterRules(rules: rules, promise: promise)
        }

        // -------------------------------------------------------------------
        // updateConfig(config: VpnConfig): Promise<void>
        // -------------------------------------------------------------------
        AsyncFunction("updateConfig") { (config: [String: Any], promise: Promise) in
            self.updateConfig(config: config, promise: promise)
        }

        // -------------------------------------------------------------------
        // getInstalledApps(): Promise<InstalledApp[]>
        // -------------------------------------------------------------------
        AsyncFunction("getInstalledApps") { (promise: Promise) in
            self.getInstalledApps(promise: promise)
        }

        // -------------------------------------------------------------------
        // getState(): Promise<string>
        // -------------------------------------------------------------------
        AsyncFunction("getState") { (promise: Promise) in
            self.getState(promise: promise)
        }

        // -------------------------------------------------------------------
        // Clean up on module destruction
        // -------------------------------------------------------------------
        OnDestroy {
            self.stopStatsTimer()
        }
    }

    // -----------------------------------------------------------------------
    // VPN management
    // -----------------------------------------------------------------------

    /**
     * Start the VPN with the given configuration.
     *
     * This method:
     * 1. Loads or creates a NETunnelProviderManager.
     * 2. Configures it with the VPN settings and blocklist rules.
     * 3. Saves the configuration to preferences.
     * 4. Starts the tunnel.
     *
     * - Parameters:
     *   - config: Configuration dictionary from JavaScript.
     *   - promise: Promise to resolve/reject.
     */
    private func startVpn(config: [String: Any], promise: Promise) {
        // Ensure we're on the main thread for UI-related operations.
        DispatchQueue.main.async {
            self.loadOrCreateManager { [weak self] manager, error in
                guard let self = self else {
                    promise.reject("MODULE_DEALLOCATED", "Module was deallocated")
                    return
                }

                if let error = error {
                    self.emitError("Failed to load VPN manager: \(error.localizedDescription)")
                    promise.reject("VPN_MANAGER_ERROR", error.localizedDescription)
                    return
                }

                guard let manager = manager else {
                    promise.reject("VPN_MANAGER_ERROR", "VPN manager is nil")
                    return
                }

                // Configure the tunnel.
                self.configureManager(manager, with: config)

                // Save to preferences.
                manager.saveToPreferences { error in
                    if let error = error {
                        self.emitError("Failed to save VPN preferences: \(error.localizedDescription)")
                        promise.reject("VPN_SAVE_ERROR", error.localizedDescription)
                        return
                    }

                    // Load again to get the updated manager.
                    manager.loadFromPreferences { error in
                        if let error = error {
                            promise.reject("VPN_LOAD_ERROR", error.localizedDescription)
                            return
                        }

                        // Start the tunnel.
                        do {
                            let options = self.buildTunnelOptions(from: config)
                            try (manager.connection as? NETunnelProviderSession)?.startTunnel(options: options)

                            self.vpnManager = manager
                            self.startStatsTimer()
                            self.emitVpnStateChanged("connected")
                            promise.resolve(nil)
                        } catch {
                            self.emitError("Failed to start tunnel: \(error.localizedDescription)")
                            promise.reject("VPN_START_ERROR", error.localizedDescription)
                        }
                    }
                }
            }
        }
    }

    /**
     * Stop the currently running VPN.
     *
     * - Parameter promise: Promise to resolve/reject.
     */
    private func stopVpn(promise: Promise) {
        DispatchQueue.main.async { [weak self] in
            guard let self = self else {
                promise.reject("MODULE_DEALLOCATED", "Module was deallocated")
                return
            }

            guard let manager = self.vpnManager,
                  let session = manager.connection as? NETunnelProviderSession else {
                // No active VPN — resolve immediately.
                promise.resolve(nil)
                return
            }

            session.stopTunnel()
            self.stopStatsTimer()
            self.emitVpnStateChanged("disconnected")
            promise.resolve(nil)
        }
    }

    /**
     * Retrieve the current VPN statistics.
     *
     * Sends a message to the PacketTunnelProvider to get the latest stats.
     *
     * - Parameter promise: Promise to resolve/reject.
     */
    private func getStats(promise: Promise) {
        guard let manager = vpnManager,
              let session = manager.connection as? NETunnelProviderSession else {
            // Return zeroed stats when VPN is not running.
            promise.resolve(zeroStatsDict())
            return
        }

        let message: [String: Any] = ["action": "getStats"]
        guard let messageData = try? JSONSerialization.data(withJSONObject: message) else {
            promise.resolve(zeroStatsDict())
            return
        }

        do {
            try session.sendProviderMessage(messageData) { [weak self] responseData in
                guard let self = self else { return }

                if let responseData = responseData,
                   let dict = try? JSONSerialization.jsonObject(with: responseData) as? [String: Any] {
                    promise.resolve(dict)
                } else {
                    promise.resolve(self.zeroStatsDict())
                }
            }
        } catch {
            promise.resolve(zeroStatsDict())
        }
    }

    /**
     * Check if the VPN is currently active.
     *
     * - Parameter promise: Promise to resolve/reject.
     */
    private func isVpnActive(promise: Promise) {
        guard let manager = vpnManager else {
            promise.resolve(false)
            return
        }

        let isActive = manager.connection.status == .connected
        promise.resolve(isActive)
    }

    /**
     * Retrieve the current VPN state.
     *
     * - Parameter promise: Promise to resolve/reject.
     */
    private func getState(promise: Promise) {
        guard let manager = vpnManager else {
            promise.resolve("disconnected")
            return
        }

        switch manager.connection.status {
        case .connected: promise.resolve("connected")
        case .connecting: promise.resolve("connecting")
        case .disconnecting: promise.resolve("disconnecting")
        case .reasserting: promise.resolve("reconnecting")
        case .invalid: promise.resolve("disconnected")
        case .disconnected: promise.resolve("disconnected")
        @unknown default: promise.resolve("unknown")
        }
    }

    /**
     * Request VPN permission from the user.
     *
     * On iOS, this loads the VPN configuration and saves it to preferences,
     * which triggers the system permission dialog on first use.
     *
     * - Parameter promise: Promise to resolve/reject.
     */
    private func requestVpnPermission(promise: Promise) {
        DispatchQueue.main.async { [weak self] in
            guard let self = self else {
                promise.reject("MODULE_DEALLOCATED", "Module was deallocated")
                return
            }

            self.loadOrCreateManager { [weak self] manager, error in
                guard let self = self else { return }

                if let error = error {
                    promise.reject("VPN_PERMISSION_ERROR", error.localizedDescription)
                    return
                }

                guard let manager = manager else {
                    promise.reject("VPN_PERMISSION_ERROR", "Failed to create VPN manager")
                    return
                }

                // Configure with a default (empty) configuration.
                self.configureManager(manager, with: [:])

                manager.saveToPreferences { error in
                    if let error = error {
                        // Check if the error is a permission denial.
                        let nsError = error as NSError
                        if nsError.domain == "NEVPNConfigurationErrorDomain" ||
                           nsError.code == 5 { // NEVPNError.configurationReadWriteFailed
                            promise.resolve(false)
                        } else {
                            promise.reject("VPN_PERMISSION_ERROR", error.localizedDescription)
                        }
                        return
                    }

                    self.vpnManager = manager
                    promise.resolve(true)
                }
            }
        }
    }

    /**
     * Update the blocklist filter rules at runtime.
     *
     * Sends the new rules to the PacketTunnelProvider via IPC.
     *
     * - Parameters:
     *   - rules:   Array of domain patterns.
     *   - promise: Promise to resolve/reject.
     */
    private func updateFilterRules(rules: [String], promise: Promise) {
        guard let manager = vpnManager,
              let session = manager.connection as? NETunnelProviderSession else {
            promise.reject("VPN_NOT_RUNNING", "VPN is not running. Start it first.")
            return
        }

        let message: [String: Any] = ["action": "updateFilterRules", "rules": rules]
        guard let messageData = try? JSONSerialization.data(withJSONObject: message) else {
            promise.reject("VPN_MESSAGE_ERROR", "Failed to serialize update message")
            return
        }

        do {
            try session.sendProviderMessage(messageData) { _ in
                promise.resolve(nil)
            }
        } catch {
            promise.reject("VPN_UPDATE_RULES_ERROR", error.localizedDescription)
        }
    }

    /**
     * Update the full VPN configuration at runtime.
     *
     * - Parameters:
     *   - config:  Configuration dictionary from JavaScript.
     *   - promise: Promise to resolve/reject.
     */
    private func updateConfig(config: [String: Any], promise: Promise) {
        guard let manager = vpnManager,
              let session = manager.connection as? NETunnelProviderSession else {
            promise.reject("VPN_NOT_RUNNING", "VPN is not running. Start it first.")
            return
        }

        let message: [String: Any] = ["action": "updateConfig", "config": config]
        guard let messageData = try? JSONSerialization.data(withJSONObject: message) else {
            promise.reject("VPN_MESSAGE_ERROR", "Failed to serialize update message")
            return
        }

        do {
            try session.sendProviderMessage(messageData) { _ in
                promise.resolve(nil)
            }
        } catch {
            promise.reject("VPN_UPDATE_CONFIG_ERROR", error.localizedDescription)
        }
    }

    /**
     * Get a list of installed applications on the device.
     *
     * Note: On iOS, due to sandbox restrictions, the list of installed apps
     * is very limited. Only apps that register custom URL schemes can be
     * detected. This method returns what is available.
     *
     * - Parameter promise: Promise to resolve/reject.
     */
    private func getInstalledApps(promise: Promise) {
        // iOS does not allow enumerating installed apps due to sandbox restrictions.
        // We can check for specific URL schemes, but cannot list all apps.
        // Return an empty array and document this limitation.
        //
        // In a production app, you would:
        // 1. Maintain a curated list of known app URL schemes
        // 2. Check canOpenURL for each scheme
        // 3. Return those that are available

        var apps: [[String: String]] = []

        // Check common URL schemes.
        let knownApps: [(bundleId: String, appName: String, scheme: String)] = [
            ("com.apple.mobilesafari", "Safari", "https"),
            ("com.google.chrome.ios", "Chrome", "googlechrome"),
            ("com.microsoft.msedge", "Edge", "microsoft-edge"),
            ("com.mozilla.firefox", "Firefox", "firefox"),
            ("com.facebook.Facebook", "Facebook", "fb"),
            ("com.twitter.twitter", "X (Twitter)", "twitter"),
            ("com.instagram.instagram", "Instagram", "instagram"),
            ("com.whatsapp.WhatsApp", "WhatsApp", "whatsapp"),
            ("com.telegram.Telephone", "Telegram", "tg"),
            ("com.skype.skype", "Skype", "skype"),
        ]

        if let url = URL(string: "https://"), UIApplication.shared.canOpenURL(url) {
            // At least Safari is available (it always is on iOS).
            for app in knownApps {
                if let url = URL(string: "\(app.scheme)://"), UIApplication.shared.canOpenURL(url) {
                    apps.append([
                        "bundleId": app.bundleId,
                        "appName": app.appName
                    ])
                }
            }
        }

        promise.resolve(apps)
    }

    // -----------------------------------------------------------------------
    // Manager helpers
    // -----------------------------------------------------------------------

    /**
     * Load an existing NETunnelProviderManager or create a new one.
     *
     * - Parameter completion: Called with the manager (or nil) and an optional error.
     */
    private func loadOrCreateManager(completion: @escaping (NETunnelProviderManager?, Error?) -> Void) {
        NETunnelProviderManager.loadAllFromPreferences { managers, error in
            if let error = error {
                completion(nil, error)
                return
            }

            // Look for an existing manager with our bundle ID.
            let existingManager = managers?.first(where: { manager in
                (manager.protocolConfiguration as? NETunnelProviderProtocol)?
                    .providerBundleIdentifier == self.tunnelBundleId
            })

            if let existingManager = existingManager {
                completion(existingManager, nil)
            } else {
                // Create a new manager.
                let manager = NETunnelProviderManager()
                completion(manager, nil)
            }
        }
    }

    /**
     * Configure the NETunnelProviderManager with VPN settings.
     *
     * - Parameters:
     *   - manager: The manager to configure.
     *   - config:  Configuration dictionary from JavaScript.
     */
    private func configureManager(_ manager: NETunnelProviderManager, with config: [String: Any]) {
        let proto = NETunnelProviderProtocol()

        // Set the bundle identifier of the PacketTunnelProvider extension.
        proto.providerBundleIdentifier = tunnelBundleId

        // Pass configuration to the provider via providerConfiguration.
        proto.providerConfiguration = config

        // Server address — descriptive only.
        proto.serverAddress = "AirShield Local VPN"

        // Configure per-app rules if allowedApps are provided.
        if let allowedApps = config["allowedApps"] as? [String], !allowedApps.isEmpty {
            manager.appRules = allowedApps.map { NEAppRule(signingIdentifier: $0) }
        } else if let disallowedApps = config["disallowedApps"] as? [String], !disallowedApps.isEmpty {
            // Note: iOS NetworkExtension doesn't have a direct "disallowed" app rule in the same way as Android.
            // However, we can use appRules for all OTHER apps if needed, 
            // but the typical way is to use NEDNSSettings or routing.
            // For now, we only support explicit allowed list for strict protection.
        }

        // Enable the VPN.
        manager.isEnabled = true

        // Set localized description.
        manager.localizedDescription = "AirShield DNS Protection"

        // Set the protocol configuration.
        manager.protocolConfiguration = proto

        // Don't disconnect on sleep — keep protecting DNS.
        manager.isOnDemandEnabled = false
    }

    /**
     * Build the tunnel options dictionary that is passed to
     * `NETunnelProviderSession.startTunnel(options:)`.
     *
     * - Parameter config: Configuration dictionary from JavaScript.
     * - Returns: Options dictionary for the tunnel.
     */
    private func buildTunnelOptions(from config: [String: Any]) -> [String: NSObject] {
        var options: [String: NSObject] = [:]

        if let dnsServers = config["dnsServers"] as? [String] {
            options["dnsServers"] = dnsServers as NSObject
        }

        if let blocklistRules = config["blocklistRules"] as? [String] {
            options["blocklistRules"] = blocklistRules as NSObject
        }

        if let encryption = config["encryption"] as? String {
            options["encryption"] = encryption as NSObject
        }

        if let allowedApps = config["allowedApps"] as? [String] {
            options["allowedApps"] = allowedApps as NSObject
        }

        if let disallowedApps = config["disallowedApps"] as? [String] {
            options["disallowedApps"] = disallowedApps as NSObject
        }

        return options
    }

    /**
     * The bundle identifier for the PacketTunnelProvider extension target.
     *
     * This must match the bundle ID set in the Xcode project for the
     * Network Extension target. The convention is to append
     * `.PacketTunnel` to the host app's bundle ID.
     */
    private var tunnelBundleId: String {
        // Use a convention-based bundle ID.
        // In a real app, this would be configurable or derived from the app's bundle ID.
        return Bundle.main.bundleIdentifier.map { "\($0).PacketTunnel" } ?? "com.airshield.app.PacketTunnel"
    }

    // -----------------------------------------------------------------------
    // Stats timer
    // -----------------------------------------------------------------------

    /**
     * Start a timer that periodically fetches stats from the tunnel
     * and emits them as events to JavaScript.
     */
    private func startStatsTimer() {
        stopStatsTimer()

        DispatchQueue.main.async { [weak self] in
            guard let self = self else { return }

            self.statsTimer = Timer.scheduledTimer(
                withTimeInterval: self.statsUpdateInterval,
                repeats: true
            ) { [weak self] _ in
                self?.fetchAndEmitStats()
            }
        }
    }

    /**
     * Stop the stats timer.
     */
    private func stopStatsTimer() {
        DispatchQueue.main.async { [weak self] in
            self?.statsTimer?.invalidate()
            self?.statsTimer = nil
        }
    }

    /**
     * Fetch stats and recent logs from the PacketTunnelProvider and emit them as events.
     */
    private func fetchAndEmitStats() {
        guard let manager = vpnManager,
              let session = manager.connection as? NETunnelProviderSession else {
            return
        }

        // Fetch stats
        let statsMessage: [String: Any] = ["action": "getStats"]
        if let statsData = try? JSONSerialization.data(withJSONObject: statsMessage) {
            try? session.sendProviderMessage(statsData) { [weak self] responseData in
                guard let self = self else { return }
                if let responseData = responseData,
                   let dict = try? JSONSerialization.jsonObject(with: responseData) as? [String: Any] {
                    self.emit("statsUpdate", dict)
                }
            }
        }

        // Fetch recent logs
        let logsMessage: [String: Any] = ["action": "getRecentLogs"]
        if let logsData = try? JSONSerialization.data(withJSONObject: logsMessage) {
            try? session.sendProviderMessage(logsData) { [weak self] responseData in
                guard let self = self else { return }
                if let responseData = responseData,
                   let response = try? JSONSerialization.jsonObject(with: responseData) as? [String: Any],
                   let logs = response["logs"] as? [[String: String]] {
                    for log in logs {
                        self.emit("blockedRequest", log)
                    }
                }
            }
        }
    }

    // -----------------------------------------------------------------------
    // Event helpers
    // -----------------------------------------------------------------------

    /**
     * Emit a `vpnStateChanged` event to JavaScript.
     */
    private func emitVpnStateChanged(_ state: String) {
        emit("vpnStateChanged", ["state": state])
    }

    /**
     * Emit an `error` event to JavaScript.
     */
    private func emitError(_ message: String) {
        emit("error", ["error": message])
    }

    // -----------------------------------------------------------------------
    // Utility
    // -----------------------------------------------------------------------

    /**
     * Return a zeroed stats dictionary for when the VPN is not running.
     */
    private func zeroStatsDict() -> [String: Any] {
        return [
            "blockedCount": 0,
            "totalRequests": 0,
            "bytesSaved": 0,
            "activeConnections": 0,
            "blockedPerSecond": 0.0
        ]
    }
}

// -----------------------------------------------------------------------
// UIApplication import for canOpenURL
// -----------------------------------------------------------------------

import UIKit
