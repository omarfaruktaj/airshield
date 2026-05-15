import Foundation
import NetworkExtension
import os.log

/**
 * NEPacketTunnelProvider implementation for iOS.
 *
 * This is the core of the iOS VPN functionality. It creates a local
 * VPN tunnel that intercepts all DNS traffic on the device, checks
 * each query against the blocklist, and either blocks or forwards it.
 *
 * ## Architecture
 * 1. When `startTunnel` is called, we set up a NEPacketTunnelNetworkSettings
 *    object that captures DNS traffic by routing it through a virtual interface.
 * 2. A packet reader loop reads raw IP packets from the tunnel.
 * 3. DNS queries (UDP port 53) are extracted and handed to the [DnsProxy].
 * 4. Responses are written back to the tunnel via `packetFlow`.
 *
 * ## Lifecycle
 * - `startTunnel(options:completionHandler:)` — Called by the system when
 *   the VPN is started via NETunnelProviderManager.
 * - `stopTunnel(with:completionHandler:)` — Called when the VPN is stopped.
 * - `handleAppMessage(_:completionHandler:)` — For IPC from the host app.
 *
 * ## Important Notes
 * - This class runs in a separate process (the Network Extension sandbox).
 * - Communication with the host app is via `handleAppMessage` and
 *   `handleProviderMessage` (synchronous variant).
 * - The tunnel must call the `completionHandler` to acknowledge start/stop.
 */
class PacketTunnelProvider: NEPacketTunnelProvider {

    // -----------------------------------------------------------------------
    // Instance state
    // -----------------------------------------------------------------------

    /** DNS proxy instance for handling DNS queries. */
    private var dnsProxy: DnsProxy!

    /** Domain blocklist shared with the DNS proxy. */
    private var blocklist: DomainBlocklist!

    /** Flag indicating whether the tunnel is currently running. */
    private var isRunning = false

    /** Dispatch queue for packet processing. */
    private let processingQueue = DispatchQueue(
        label: "expo.vpnlocal.tunnel",
        qos: .userInitiated
    )

    /** Timer for periodic stats reporting. */
    private var statsTimer: DispatchSourceTimer?

    /** Log handle. */
    private let log = OSLog(subsystem: "expo.modules.vpnlocal", category: "PacketTunnel")

    /** Recent blocked requests buffer for the live log stream. */
    private var recentBlockedRequests: [[String: String]] = []
    private let logsLock = NSLock()
    private let maxRecentLogs = 50

    // -----------------------------------------------------------------------
    // Tunnel lifecycle
    // -----------------------------------------------------------------------

    /**
     * Start the packet tunnel.
     *
     * This method:
     * 1. Parses the configuration from `protocolConfiguration`.
     * 2. Creates NEPacketTunnelNetworkSettings to capture DNS traffic.
     * 3. Sets up the DNS proxy and blocklist.
     * 4. Starts the packet reading loop.
     *
     * - Parameters:
     *   - options:           Start options dictionary (may contain config overrides).
     *   - completionHandler: Must be called on success or with an error on failure.
     */
    override func startTunnel(options: [String: NSObject]? = nil, completionHandler: @escaping (Error?) -> Void) {
        os_log("Starting packet tunnel", log: log, type: .info)

        // Parse configuration from the protocol configuration's providerConfiguration.
        let config = parseConfiguration()

        // Initialize the blocklist and DNS proxy.
        blocklist = DomainBlocklist()
        if !config.blocklistRules.isEmpty {
            blocklist.setRules(config.blocklistRules)
        }

        dnsProxy = DnsProxy(
            blocklist: blocklist,
            dnsServers: config.dnsServers,
            encryptionType: config.encryption
        )

        // Set up blocked request listener
        dnsProxy.onBlockedRequest = { [weak self] domain, appBundleId in
            guard let self = self else { return }
            self.logsLock.withCriticalScope {
                let logEntry: [String: String] = [
                    "domain": domain,
                    "appBundleId": appBundleId,
                    "timestamp": String(Int64(Date().timeIntervalSince1970 * 1000))
                ]
                self.recentBlockedRequests.append(logEntry)
                if self.recentBlockedRequests.count > self.maxRecentLogs {
                    self.recentBlockedRequests.removeFirst()
                }
            }
        }

        // Build the tunnel network settings.
        let settings = buildTunnelSettings(config: config)

        // Apply settings and start reading packets.
        setTunnelNetworkSettings(settings) { [weak self] error in
            guard let self = self else { return }

            if let error = error {
                os_log("Failed to set tunnel network settings: %{public}@",
                       log: self.log, type: .error, error.localizedDescription)
                completionHandler(error)
                return
            }

            os_log("Tunnel network settings applied successfully", log: self.log, type: .info)

            self.isRunning = true
            self.startPacketReading()
            self.startStatsTimer()

            completionHandler(nil)
        }
    }

    /**
     * Stop the packet tunnel.
     *
     * Cancels the packet reading loop and shuts down the DNS proxy.
     *
     * - Parameters:
     *   - reason:           The reason the tunnel is being stopped.
     *   - completionHandler: Must be called when the tunnel is fully stopped.
     */
    override func stopTunnel(with reason: NEProviderStopReason, completionHandler: @escaping () -> Void) {
        os_log("Stopping packet tunnel, reason: %{public}@", log: log, type: .info, String(describing: reason))

        isRunning = false
        statsTimer?.cancel()
        statsTimer = nil
        dnsProxy?.shutdown()

        cancelTunnelWithError(nil)
        completionHandler()
    }

    /**
     * Handle a message sent from the host app via
     * `NETunnelProviderManager.sendProviderMessage`.
     *
     * Used for:
     * - Updating blocklist rules at runtime.
     * - Retrieving current stats.
     * - Checking if the tunnel is active.
     *
     * - Parameters:
     *   - messageData:       Encoded message from the host app.
     *   - completionHandler: Called with the response data (or `nil` for no response).
     */
    override func handleAppMessage(_ messageData: Data, completionHandler: ((Data?) -> Void)? = nil) {
        guard let message = try? JSONSerialization.jsonObject(with: messageData) as? [String: Any] else {
            completionHandler?(nil)
            return
        }

        let action = message["action"] as? String ?? ""

        switch action {
        case "getStats":
            let stats = dnsProxy?.getStats()
            let response = statsToDictionary(stats)
            let data = try? JSONSerialization.data(withJSONObject: response)
            completionHandler?(data)

        case "getRecentLogs":
            let logs = logsLock.withCriticalScope {
                let currentLogs = recentBlockedRequests
                recentBlockedRequests.removeAll() // Clear after fetching
                return currentLogs
            }
            let response = ["logs": logs]
            let data = try? JSONSerialization.data(withJSONObject: response)
            completionHandler?(data)

        case "updateFilterRules":
            if let rules = message["rules"] as? [String] {
                blocklist.setRules(rules)
                os_log("Updated filter rules: %{public}d rules", log: log, type: .info, rules.count)
            }
            completionHandler?(nil)

        case "isVpnActive":
            let response = ["active": isRunning]
            let data = try? JSONSerialization.data(withJSONObject: response)
            completionHandler?(data)

        case "updateDnsServers":
            if let servers = message["dnsServers"] as? [String] {
                dnsProxy?.updateDnsServers(servers)
            }
            completionHandler?(nil)

        case "setEncryptionType":
            if let type = message["encryption"] as? String {
                dnsProxy?.setEncryptionType(type)
            }
            completionHandler?(nil)

        case "updateConfig":
            if let configData = message["config"] as? [String: Any] {
                if let servers = configData["dnsServers"] as? [String] {
                    dnsProxy?.updateDnsServers(servers)
                }
                if let rules = configData["blocklistRules"] as? [String] {
                    blocklist.setRules(rules)
                }
                if let encryption = configData["encryption"] as? String {
                    dnsProxy?.setEncryptionType(encryption)
                }
                os_log("VPN configuration hot-reloaded", log: log, type: .info)
            }
            completionHandler?(nil)

        default:
            os_log("Unknown app message action: %{public}@", log: log, type: .warning, action)
            completionHandler?(nil)
        }
    }

    // -----------------------------------------------------------------------
    // Tunnel settings
    // -----------------------------------------------------------------------

    /**
     * Parsed tunnel configuration.
     */
    private struct TunnelConfig {
        var dnsServers: [String] = ["1.1.1.1", "1.0.0.1"]
        var allowedApps: [String] = []
        var disallowedApps: [String] = []
        var blocklistRules: [String] = []
        var encryption: String = "none"
    }

    /**
     * Build the NEPacketTunnelNetworkSettings to capture DNS traffic.
     *
     * The settings configure a virtual interface that:
     * - Uses a local address (10.0.0.2/32)
     * - Routes all traffic through the tunnel
     * - Sets the DNS server to a virtual address that we intercept
     *
     * - Parameter config: Parsed tunnel configuration.
     * - Returns: Configured NEPacketTunnelNetworkSettings.
     */
    private func buildTunnelSettings(config: TunnelConfig) -> NEPacketTunnelNetworkSettings {
        let settings = NEPacketTunnelNetworkSettings(tunnelRemoteAddress: "10.0.0.1")

        // IPv4 settings.
        let ipv4Settings = NEIPv4Settings(
            addresses: ["10.0.0.2"],
            subnetMasks: ["255.255.255.255"]
        )

        // Route ONLY the virtual DNS address.
        ipv4Settings.includedRoutes = [NEIPv4Route(destinationAddress: "10.0.0.1", subnetMask: "255.255.255.255")]
        ipv4Settings.excludedRoutes = []

        settings.ipv4Settings = ipv4Settings

        // IPv6 settings.
        let ipv6Settings = NEIPv6Settings(
            addresses: ["fd00:a:b:c::2"],
            networkPrefixLengths: [128]
        )
        
        // Route ONLY the virtual IPv6 DNS address.
        ipv6Settings.includedRoutes = [NEIPv6Route(destinationAddress: "fd00:a:b:c::1", networkPrefixLength: 128)]
        ipv6Settings.excludedRoutes = []
        
        settings.ipv6Settings = ipv6Settings

        // DNS settings — set the virtual DNS address (both v4 and v6).
        // The system will route DNS queries through the tunnel.
        let dnsSettings = NEDNSSettings(servers: ["10.0.0.1", "fd00:a:b:c::1"])
        dnsSettings.matchDomains = [""]  // Match all domains
        dnsSettings.matchDomainsNoSearch = true

        settings.dnsSettings = dnsSettings

        // Proxy settings — none needed, we handle DNS at the packet level.
        settings.proxySettings = nil

        // MTU.
        settings.mtu = 1500

        // Per-app rules (iOS 15+ / NetworkExtension)
        // Note: For consumer apps, this requires the app to be part of an MDM profile 
        // or using NEFilterProvider for granular control.
        // In a standard PacketTunnelProvider, we can use appRules if the tunnel 
        // was configured with them.
        
        return settings
    }

    /**
     * Parse the tunnel configuration from the providerConfiguration dictionary.
     */
    private func parseConfiguration() -> TunnelConfig {
        var config = TunnelConfig()

        guard let providerConfig = protocolConfiguration.providerConfiguration as? [String: Any] else {
            return config
        }

        if let servers = providerConfig["dnsServers"] as? [String] {
            config.dnsServers = servers
        }

        if let rules = providerConfig["blocklistRules"] as? [String] {
            config.blocklistRules = rules
        }

        if let encryption = providerConfig["encryption"] as? String {
            config.encryption = encryption
        }

        if let allowed = providerConfig["allowedApps"] as? [String] {
            config.allowedApps = allowed
        }

        if let disallowed = providerConfig["disallowedApps"] as? [String] {
            config.disallowedApps = disallowed
        }

        return config
    }

    // -----------------------------------------------------------------------
    // Packet reading
    // -----------------------------------------------------------------------

    /**
     * Start the packet reading loop.
     *
     * Reads IP packets from the packet flow, extracts DNS queries,
     * resolves them through the DNS proxy, and writes the responses back.
     */
    private func startPacketReading() {
        processingQueue.async { [weak self] in
            self?.readPacketObjects()
        }
    }

    /**
     * Read packets from the packet flow in a loop using readPacketObjects
     * to access metadata (like sourceAppIdentifier).
     */
    private func readPacketObjects() {
        guard isRunning else { return }

        packetFlow.readPacketObjects { [weak self] packets in
            guard let self = self, self.isRunning else { return }

            for packet in packets {
                let data = packet.data
                let protocolFamily = packet.protocolFamily
                let appBundleId = packet.metadata?.sourceAppIdentifier ?? "system"

                // We handle IPv4 and IPv6 UDP/TCP packets.
                guard protocolFamily == AF_INET || protocolFamily == AF_INET6 else { continue }

                self.processPacket(data, protocolFamily: protocolFamily, appBundleId: appBundleId)
            }

            // Continue reading.
            self.readPacketObjects()
        }
    }

    /**
     * Process a single IP packet.
     *
     * Extracts DNS queries from UDP packets and resolves them.
     *
     * - Parameter packet: Raw IP packet data.
     */
    private func processPacket(_ packet: Data, protocolFamily: Int32, appBundleId: String) {
        if protocolFamily == AF_INET {
            // Parse the IP header.
            guard packet.count >= 20 else { return }

            let version = (packet[0] >> 4) & 0x0F
            guard version == 4 else { return }

            let ihl = Int(packet[0] & 0x0F) * 4
            guard ihl >= 20, packet.count >= ihl else { return }

            let protocolType = packet[9]
            
            // Handle UDP (17) or TCP (6)
            if protocolType == 17 {
                // UDP Header
                let udpOffset = ihl
                guard packet.count >= udpOffset + 8 else { return }

                let dstPort = Int(packet[udpOffset + 2]) << 8 | Int(packet[udpOffset + 3])
                guard dstPort == 53 else { return }

                let srcPort = Int(packet[udpOffset]) << 8 | Int(packet[udpOffset + 1])
                let udpLength = Int(packet[udpOffset + 4]) << 8 | Int(packet[udpOffset + 5])

                let payloadOffset = udpOffset + 8
                let payloadLength = udpLength - 8
                guard payloadLength > 0, packet.count >= payloadOffset + payloadLength else { return }

                let dnsQuery = packet.subdata(in: payloadOffset..<(payloadOffset + payloadLength))
                let srcAddress = packet[12..<16]
                let dstAddress = packet[16..<20]

                dnsProxy.resolveAsyncWithCompletion(dnsQuery, appBundleId: appBundleId) { [weak self] response in
                    guard let self = self, self.isRunning else { return }
                    let responsePacket = self.buildResponseIpPacket(
                        srcAddress: Data(dstAddress),
                        dstAddress: Data(srcAddress),
                        srcPort: UInt16(dstPort),
                        dstPort: UInt16(srcPort),
                        dnsResponse: response
                    )
                    self.packetFlow.writePackets([responsePacket], withProtocols: [AF_INET as NSNumber])
                }
            } else if protocolType == 6 {
                // TCP DNS attempt detected
                let tcpOffset = ihl
                guard packet.count >= tcpOffset + 4 else { return }
                
                let dstPort = Int(packet[tcpOffset + 2]) << 8 | Int(packet[tcpOffset + 3])
                guard dstPort == 53 else { return }
                
                os_log("TCP DNS attempt detected from %{public}@ to port 53. Sending RST.", log: log, type: .debug, appBundleId)
                
                let srcPort = Int(packet[tcpOffset]) << 8 | Int(packet[tcpOffset + 1])
                let rstPacket = buildTcpRstPacket(
                    srcAddress: Data(packet[16..<20]),
                    dstAddress: Data(packet[12..<16]),
                    srcPort: UInt16(dstPort),
                    dstPort: UInt16(srcPort)
                )
                packetFlow.writePackets([rstPacket], withProtocols: [AF_INET as NSNumber])
            }
        } else if protocolFamily == AF_INET6 {
            guard packet.count >= 40 else { return }
            let version = (packet[0] >> 4) & 0x0F
            guard version == 6 else { return }

            let nextHeader = packet[6]
            if nextHeader == 17 {
                // ... UDP v6 handling ...
                let udpOffset = 40
                guard packet.count >= udpOffset + 8 else { return }

                let dstPort = Int(packet[udpOffset + 2]) << 8 | Int(packet[udpOffset + 3])
                guard dstPort == 53 else { return }

                let srcPort = Int(packet[udpOffset]) << 8 | Int(packet[udpOffset + 1])
                let udpLength = Int(packet[udpOffset + 4]) << 8 | Int(packet[udpOffset + 5])

                let payloadOffset = udpOffset + 8
                let payloadLength = udpLength - 8
                guard payloadLength > 0, packet.count >= payloadOffset + payloadLength else { return }

                let dnsQuery = packet.subdata(in: payloadOffset..<(payloadOffset + payloadLength))
                let srcAddress = packet[8..<24]
                let dstAddress = packet[24..<40]

                dnsProxy.resolveAsyncWithCompletion(dnsQuery, appBundleId: appBundleId) { [weak self] response in
                    guard let self = self, self.isRunning else { return }
                    let responsePacket = self.buildResponseIp6Packet(
                        srcAddress: Data(dstAddress),
                        dstAddress: Data(srcAddress),
                        srcPort: UInt16(dstPort),
                        dstPort: UInt16(srcPort),
                        dnsResponse: response
                    )
                    self.packetFlow.writePackets([responsePacket], withProtocols: [AF_INET6 as NSNumber])
                }
            } else if nextHeader == 6 {
                // TCP v6 DNS attempt detected
                let tcpOffset = 40
                guard packet.count >= tcpOffset + 4 else { return }
                
                let dstPort = Int(packet[tcpOffset + 2]) << 8 | Int(packet[tcpOffset + 3])
                guard dstPort == 53 else { return }
                
                os_log("TCP v6 DNS attempt detected from %{public}@ to port 53. Sending RST.", log: log, type: .debug, appBundleId)
                
                let srcPort = Int(packet[tcpOffset]) << 8 | Int(packet[tcpOffset + 1])
                let rstPacket = buildTcp6RstPacket(
                    srcAddress: Data(packet[24..<40]),
                    dstAddress: Data(packet[8..<24]),
                    srcPort: UInt16(dstPort),
                    dstPort: UInt16(srcPort)
                )
                packetFlow.writePackets([rstPacket], withProtocols: [AF_INET6 as NSNumber])
            }
        }
    }

    /**
     * Build a TCP RST packet for IPv4.
     */
    private func buildTcpRstPacket(
        srcAddress: Data,
        dstAddress: Data,
        srcPort: UInt16,
        dstPort: UInt16
    ) -> Data {
        let ipTotalLength = 20 + 20
        var packet = Data(capacity: ipTotalLength)
        
        // IP Header
        packet.append(0x45)
        packet.append(0x00)
        packet.append(UInt8(ipTotalLength >> 8))
        packet.append(UInt8(ipTotalLength & 0xFF))
        packet.append(contentsOf: [0x00, 0x00, 0x40, 0x00]) // ID, Flags: DF
        packet.append(64) // TTL
        packet.append(6) // Protocol: TCP
        packet.append(contentsOf: [0x00, 0x00]) // Checksum placeholder
        packet.append(srcAddress)
        packet.append(dstAddress)
        
        // TCP Header
        packet.append(UInt8(srcPort >> 8))
        packet.append(UInt8(srcPort & 0xFF))
        packet.append(UInt8(dstPort >> 8))
        packet.append(UInt8(dstPort & 0xFF))
        packet.append(contentsOf: [0x00, 0x00, 0x00, 0x00]) // Seq
        packet.append(contentsOf: [0x00, 0x00, 0x00, 0x00]) // Ack
        packet.append(0x50) // Offset=5
        packet.append(0x14) // Flags=RST, ACK
        packet.append(contentsOf: [0x00, 0x00]) // Window
        packet.append(contentsOf: [0x00, 0x00]) // Checksum
        packet.append(contentsOf: [0x00, 0x00]) // Urgent
        
        return packet
    }

    /**
     * Build a TCP RST packet for IPv6.
     */
    private func buildTcp6RstPacket(
        srcAddress: Data,
        dstAddress: Data,
        srcPort: UInt16,
        dstPort: UInt16
    ) -> Data {
        let tcpLength = 20
        let ipTotalLength = 40 + tcpLength
        var packet = Data(capacity: ipTotalLength)
        
        // IPv6 Header
        packet.append(0x60)
        packet.append(contentsOf: [0x00, 0x00, 0x00])
        packet.append(UInt8(tcpLength >> 8))
        packet.append(UInt8(tcpLength & 0xFF))
        packet.append(6) // Next Header: TCP
        packet.append(64) // Hop Limit
        packet.append(srcAddress)
        packet.append(dstAddress)
        
        // TCP Header
        packet.append(UInt8(srcPort >> 8))
        packet.append(UInt8(srcPort & 0xFF))
        packet.append(UInt8(dstPort >> 8))
        packet.append(UInt8(dstPort & 0xFF))
        packet.append(contentsOf: [0x00, 0x00, 0x00, 0x00]) // Seq
        packet.append(contentsOf: [0x00, 0x00, 0x00, 0x00]) // Ack
        packet.append(0x50) // Offset=5
        packet.append(0x14) // Flags=RST, ACK
        packet.append(contentsOf: [0x00, 0x00]) // Window
        packet.append(contentsOf: [0x00, 0x00]) // Checksum
        packet.append(contentsOf: [0x00, 0x00]) // Urgent
        
        return packet
    }

    /**
     * Build a response IPv6/UDP packet wrapping the DNS response.
     */
    private func buildResponseIp6Packet(
        srcAddress: Data,
        dstAddress: Data,
        srcPort: UInt16,
        dstPort: UInt16,
        dnsResponse: Data
    ) -> Data {
        let udpLength = 8 + dnsResponse.count
        let ipTotalLength = 40 + udpLength

        var packet = Data(capacity: ipTotalLength)

        // --- IPv6 Header (40 bytes) ---
        packet.append(0x60)          // Version=6, TC=0 (hi)
        packet.append(0x00)          // TC=0 (lo), Flow Label (hi)
        packet.append(0x00)          // Flow Label
        packet.append(0x00)
        packet.append(UInt8(udpLength >> 8))   // Payload length (hi)
        packet.append(UInt8(udpLength & 0xFF)) // Payload length (lo)
        packet.append(17)            // Next Header: UDP
        packet.append(64)            // Hop Limit
        packet.append(srcAddress)    // Source IP
        packet.append(dstAddress)    // Destination IP

        // --- UDP Header (8 bytes) ---
        packet.append(UInt8(srcPort >> 8))
        packet.append(UInt8(srcPort & 0xFF))
        packet.append(UInt8(dstPort >> 8))
        packet.append(UInt8(dstPort & 0xFF))
        packet.append(UInt8(udpLength >> 8))
        packet.append(UInt8(udpLength & 0xFF))
        packet.append(0x00)          // Checksum disabled
        packet.append(0x00)

        // --- DNS Payload ---
        packet.append(dnsResponse)

        return packet
    }

    /**
     * Build a response IP/UDP packet wrapping the DNS response.
     *
     * - Parameters:
     *   - srcAddress:  Source IP address (4 bytes).
     *   - dstAddress:  Destination IP address (4 bytes).
     *   - srcPort:     Source UDP port.
     *   - dstPort:     Destination UDP port.
     *   - dnsResponse: DNS response payload.
     * - Returns: Complete IP/UDP packet ready to write to the packet flow.
     */
    private func buildResponseIpPacket(
        srcAddress: Data,
        dstAddress: Data,
        srcPort: UInt16,
        dstPort: UInt16,
        dnsResponse: Data
    ) -> Data {
        let udpLength = 8 + dnsResponse.count
        let ipTotalLength = 20 + udpLength

        var packet = Data(capacity: ipTotalLength)

        // --- IP Header (20 bytes, no options) ---
        packet.append(0x45)          // Version=4, IHL=5
        packet.append(0x00)          // DSCP/ECN
        packet.append(UInt8(ipTotalLength >> 8))   // Total length (hi)
        packet.append(UInt8(ipTotalLength & 0xFF)) // Total length (lo)
        packet.append(0x00)          // Identification
        packet.append(0x00)
        packet.append(0x40)          // Flags: Don't Fragment
        packet.append(0x00)
        packet.append(64)            // TTL
        packet.append(17)            // Protocol: UDP
        packet.append(0x00)          // Header checksum (0 = let kernel calculate)
        packet.append(0x00)
        packet.append(srcAddress)    // Source IP
        packet.append(dstAddress)    // Destination IP

        // --- UDP Header (8 bytes) ---
        packet.append(UInt8(srcPort >> 8))         // Source port (hi)
        packet.append(UInt8(srcPort & 0xFF))        // Source port (lo)
        packet.append(UInt8(dstPort >> 8))          // Dest port (hi)
        packet.append(UInt8(dstPort & 0xFF))        // Dest port (lo)
        packet.append(UInt8(udpLength >> 8))        // UDP length (hi)
        packet.append(UInt8(udpLength & 0xFF))      // UDP length (lo)
        packet.append(0x00)                         // UDP checksum (disabled)
        packet.append(0x00)

        // --- DNS Payload ---
        packet.append(dnsResponse)

        return packet
    }

    // -----------------------------------------------------------------------
    // Stats timer
    // -----------------------------------------------------------------------

    /**
     * Start a timer that periodically logs stats.
     *
     * In a production implementation, this could also send stats
     * back to the host app via a shared mechanism (e.g., file, Darwin notification).
     */
    private func startStatsTimer() {
        let timer = DispatchSource.makeTimerSource(queue: processingQueue)
        timer.schedule(deadline: .now() + 1.0, repeating: 1.0)
        timer.setEventHandler { [weak self] in
            guard let self = self, self.isRunning else { return }
            let stats = self.dnsProxy.getStats()
            os_log("Stats — blocked: %{public}d, total: %{public}d, saved: %{public}d, bps: %.1f",
                   log: self.log, type: .debug,
                   stats.blockedCount, stats.totalRequests, stats.bytesSaved, stats.blockedPerSecond)
        }
        timer.resume()
        statsTimer = timer
    }

    // -----------------------------------------------------------------------
    // Stats conversion
    // -----------------------------------------------------------------------

    /**
     * Convert DNS proxy stats to a dictionary for IPC.
     */
    private func statsToDictionary(_ stats: DnsProxy.Stats?) -> [String: Any] {
        guard let stats = stats else {
            return [
                "blockedCount": 0,
                "totalRequests": 0,
                "bytesSaved": 0,
                "activeConnections": 0,
                "blockedPerSecond": 0.0
            ]
        }

        return [
            "blockedCount": stats.blockedCount,
            "totalRequests": stats.totalRequests,
            "bytesSaved": stats.bytesSaved,
            "activeConnections": stats.activeConnections,
            "blockedPerSecond": stats.blockedPerSecond
        ]
    }
}
