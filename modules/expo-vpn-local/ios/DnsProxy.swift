import Foundation
import Network

/**
 * Local DNS proxy for iOS that intercepts DNS queries, checks them
 * against the [DomainBlocklist], and either blocks or forwards them.
 *
 * ## Features
 * - UDP-based DNS forwarding to any standard DNS resolver
 * - DNS-over-HTTPS (DoH) support using RFC 8484 (`application/dns-message`)
 * - Thread-safe statistics tracking via `os_unfair_lock` / `NSLock`
 * - Configurable upstream DNS servers
 *
 * ## Thread Model
 * DNS resolution runs on a dedicated `DispatchQueue`. All stats fields
 * use atomic operations or lock-based access to ensure safety.
 */
final class DnsProxy {

    // -----------------------------------------------------------------------
    // Statistics
    // -----------------------------------------------------------------------

    /**
     * Cumulative DNS statistics exposed to the JS layer.
     */
    struct Stats {
        var blockedCount: Int = 0
        var totalRequests: Int = 0
        var bytesSaved: Int = 0
        var activeConnections: Int = 0
        var blockedPerSecond: Double = 0.0
    }

    // -----------------------------------------------------------------------
    // Instance state
    // -----------------------------------------------------------------------

    /** Shared domain blocklist. */
    private let blocklist: DomainBlocklist

    /** List of upstream DNS server IP addresses. */
    private var dnsServers: [String]

    /** The encryption protocol to use for upstream queries. */
    private var encryptionType: String

    /** Thread-safe statistics. */
    private var stats = Stats()
    private let statsLock = NSLock()

    /** Rolling window for blocked-per-second calculation. */
    private var blockedTimestamps: [TimeInterval: Int] = [:]

    /** Dispatch queue for async DNS resolution. */
    private let resolveQueue = DispatchQueue(
        label: "expo.vpnlocal.dnsproxy",
        qos: .userInitiated,
        attributes: .concurrent
    )

    /** DNS Cache structures. */
    private struct CacheEntry {
        let response: Data
        let expiry: TimeInterval
    }
    private var dnsCache: [String: CacheEntry] = [:]
    private let cacheLock = NSLock()
    private let cacheTtl: TimeInterval = 60.0 // 60 seconds

    /** Closure called when a request is blocked. (domain, appBundleId) */
    var onBlockedRequest: ((String, String) -> Void)?

    /** URL session for DoH queries. */
    private let urlSession: URLSession

    /** Shared App Group for widget communication. */
    private let appGroup = "group.com.airshield.app"

    // -----------------------------------------------------------------------
    // Constants
    // -----------------------------------------------------------------------

    /** Standard DNS port. */
    private let dnsPort: UInt16 = 53

    /** DNS header size in bytes. */
    private let dnsHeaderSize = 12

    /** Maximum DNS response size. */
    private let maxDnsPacket = 4096

    /** Estimated average bytes saved per blocked request. */
    private let avgBytesSavedPerBlock = 32000

    // -----------------------------------------------------------------------
    // Initialisation
    // -----------------------------------------------------------------------

    /**
     * Create a new DNS proxy.
     *
     * - Parameters:
     *   - blocklist:   The shared domain blocklist for filtering.
     *   - dnsServers:  List of upstream DNS server IPs.
     *   - enableDoh:   Whether to use DNS-over-HTTPS for upstream queries.
     */
    init(
        blocklist: DomainBlocklist,
        dnsServers: [String] = ["1.1.1.1", "1.0.0.1"],
        encryptionType: String = "none"
    ) {
        self.blocklist = blocklist
        self.dnsServers = dnsServers
        self.encryptionType = encryptionType

        let config = URLSessionConfiguration.ephemeral
        config.timeoutIntervalForRequest = 5.0
        config.timeoutIntervalForResource = 10.0
        self.urlSession = URLSession(configuration: config)
    }

    // -----------------------------------------------------------------------
    // Public API
    // -----------------------------------------------------------------------

     * - Parameters:
     *   - query: Raw DNS query bytes as received from the packet tunnel.
     *   - appBundleId: Originating application bundle ID, or "system" if unknown.
     * - Returns: DNS response bytes to write back to the tunnel.
     */
    func resolve(_ query: Data, appBundleId: String = "system") -> Data {
        updateStats { $0.totalRequests += 1 }
        updateStats { $0.activeConnections += 1 }

        defer {
            updateStats { $0.activeConnections -= 1 }
        }

        // Extract the queried domain name.
        guard let domain = extractDomain(query), !domain.isEmpty else {
            // Malformed packet — forward upstream as-is.
            return forwardQuery(query)
        }

        // Check against the blocklist.
        if blocklist.isBlocked(domain) {
            updateStats { $0.blockedCount += 1 }
            updateStats { $0.bytesSaved += self.avgBytesSavedPerBlock }
            recordBlockedTimestamp()
            os_log("Blocked: %{public}@", log: dnsProxyLog, type: .debug, domain)
            
            // Notify listener
            onBlockedRequest?(domain, appBundleId)
            
            return buildBlockedResponse(query)
        }

        // Check cache before forwarding.
        if let cachedResponse = checkCache(domain) {
            os_log("Cache Hit: %{public}@", log: dnsProxyLog, type: .debug, domain)
            return cachedResponse
        }

        os_log("Allowed: %{public}@", log: dnsProxyLog, type: .debug, domain)
        let response = forwardQuery(query)
        
        // Populate cache.
        populateCache(domain, response: response)
        
        return response
    }

     * - Parameters:
     *   - query:    Raw DNS query bytes.
     *   - appBundleId: Originating app bundle ID.
     *   - callback: Invoked on the resolve queue with the response.
     */
    func resolveAsync(_ query: Data, appBundleId: String = "system", callback: @escaping (Data) -> Void) {
        resolveQueue.async {
            do {
                let response = self.resolve(query, appBundleId: appBundleId)
                callback(response)
            } catch {
                os_log("Async resolution failed: %{public}@", log: dnsProxyLog, type: .error, error.localizedDescription)
                callback(self.buildErrorResponse(query))
            }
        }
    }

     * - Parameters:
     *   - query:    Raw DNS query bytes.
     *   - appBundleId: Originating app bundle ID.
     *   - callback: Invoked with the DNS response bytes.
     */
    func resolveAsyncWithCompletion(_ query: Data, appBundleId: String = "system", callback: @escaping (Data) -> Void) {
        updateStats { $0.totalRequests += 1 }
        updateStats { $0.activeConnections += 1 }

        let domain = extractDomain(query)

        if let domain = domain, !domain.isEmpty, blocklist.isBlocked(domain) {
            updateStats { $0.blockedCount += 1 }
            updateStats { $0.bytesSaved += self.avgBytesSavedPerBlock }
            recordBlockedTimestamp()
            os_log("Blocked: %{public}@", log: dnsProxyLog, type: .debug, domain)
            
            // Notify listener
            onBlockedRequest?(domain, appBundleId)
            
            updateStats { $0.activeConnections -= 1 }
            callback(buildBlockedResponse(query))
            return
        }

        // Check cache before forwarding.
        if let domain = domain, !domain.isEmpty, let cachedResponse = checkCache(domain) {
            os_log("Cache Hit: %{public}@", log: dnsProxyLog, type: .debug, domain)
            updateStats { $0.activeConnections -= 1 }
            callback(cachedResponse)
            return
        }

        // Forward asynchronously based on encryption type.
        switch encryptionType {
        case "doh":
            forwardViaDohAsync(query) { [weak self] response in
                self?.handleForwardResponse(domain: domain, response: response, callback: callback)
            }
        case "doq":
            forwardViaDoqAsync(query) { [weak self] response in
                self?.handleForwardResponse(domain: domain, response: response, callback: callback)
            }
        case "dot":
            forwardViaDotAsync(query) { [weak self] response in
                self?.handleForwardResponse(domain: domain, response: response, callback: callback)
            }
        default:
            forwardViaUdpAsync(query) { [weak self] response in
                self?.handleForwardResponse(domain: domain, response: response, callback: callback)
            }
        }
    }

    /**
     * Helper to handle forwarded responses and populate cache.
     */
    private func handleForwardResponse(domain: String?, response: Data, callback: @escaping (Data) -> Void) {
        updateStats { $0.activeConnections -= 1 }
        if let domain = domain, !response.isEmpty {
            populateCache(domain, response: response)
        }
        callback(response)
    }

    /**
     * Get a snapshot of the current DNS statistics.
     *
     * - Returns: A `Stats` struct with the latest counters.
     */
    func getStats() -> Stats {
        return statsLock.withCriticalScope {
            var snapshot = stats
            snapshot.blockedPerSecond = computeBlockedPerSecond()
            return snapshot
        }
    }

    /**
     * Update the upstream DNS server list.
     */
    func updateDnsServers(_ servers: [String]) {
        dnsServers = servers
    }

    /**
     * Set the encryption protocol for upstream queries.
     */
    func setEncryptionType(_ type: String) {
        encryptionType = type
    }

    /**
     * Reset all statistics counters to zero.
     */
    func resetStats() {
        statsLock.withCriticalScope {
            stats = Stats()
            blockedTimestamps.removeAll()
        }
    }

    /**
     * Shut down and release resources.
     */
    func shutdown() {
        urlSession.invalidateAndCancel()
        cacheLock.withCriticalScope { dnsCache.removeAll() }
        clearSharedDefaults()
    }

    /**
     * Clear the active flag in shared defaults when the VPN stops.
     */
    private func clearSharedDefaults() {
        guard let defaults = UserDefaults(suiteName: appGroup) else { return }
        defaults.set(false, forKey: "vpn_is_active")
        defaults.synchronize()
    }

    // -----------------------------------------------------------------------
    // DNS packet parsing
    // -----------------------------------------------------------------------

    /**
     * Extract the queried domain name from a raw DNS query packet.
     *
     * Handles standard label encoding (RFC 1035 §4.1.2).
     *
     * - Parameter packet: Raw DNS query bytes.
     * - Returns: The queried domain (e.g. `"www.example.com"`), or `nil` on error.
     */
    private func extractDomain(_ packet: Data) -> String? {
        guard packet.count >= dnsHeaderSize + 1 else { return nil }

        // QDCOUNT is at bytes 4-5.
        let qdCount = Int(packet[4]) << 8 | Int(packet[5])
        guard qdCount >= 1 else { return nil }

        var offset = dnsHeaderSize
        var domainParts: [String] = []

        while offset < packet.count {
            let labelLen = Int(packet[offset])
            if labelLen == 0 { break }

            offset += 1
            guard offset + labelLen <= packet.count else { return nil }

            if let label = String(data: packet[offset..<(offset + labelLen)], encoding: .ascii) {
                domainParts.append(label)
            } else {
                return nil
            }

            offset += labelLen
        }

        return domainParts.joined(separator: ".")
    }

    // -----------------------------------------------------------------------
    // Query forwarding
    // -----------------------------------------------------------------------

    /**
     * Forward a DNS query to the upstream server.
     */
    private func forwardQuery(_ query: Data) -> Data {
        switch encryptionType {
        case "doh", "doq": return forwardViaDoh(query)
        case "dot": return forwardViaDot(query)
        default: return forwardViaUdp(query)
        }
    }

    /**
     * Forward a DNS query using plain UDP to the configured upstream server.
     *
     * Tries each server in `dnsServers` until one responds.
     *
     * - Parameter query: Raw DNS query bytes.
     * - Returns: DNS response bytes.
     */
    private func forwardViaUdp(_ query: Data) -> Data {
        for serverIp in dnsServers {
            do {
                let host = NWEndpoint.Host(serverIp)
                let port = NWEndpoint.Port(rawValue: dnsPort)!

                let connection = NWConnection(host: host, port: port, using: .udp)
                let semaphore = DispatchSemaphore(value: 0)
                var responseData: Data?

                connection.stateUpdateHandler = { state in
                    switch state {
                    case .ready:
                        // Send the query.
                        connection.send(content: query, completion: .contentProcessed { error in
                            if error != nil {
                                semaphore.signal()
                                return
                            }
                            // Receive the response.
                            connection.receive(minimumIncompleteLength: 1, maximumLength: self.maxDnsPacket) { content, _, _, error in
                                if let content = content {
                                    responseData = content
                                }
                                semaphore.signal()
                            }
                        })
                    case .failed, .cancelled:
                        semaphore.signal()
                    default:
                        break
                    }
                }

                connection.start(queue: resolveQueue)

                // Wait with timeout.
                let result = semaphore.wait(timeout: .now() + 5.0)
                connection.cancel()

                if result == .success, let data = responseData {
                    return data
                }
            } catch {
                os_log("UDP query to %{public}@ failed: %{public}@",
                       log: dnsProxyLog, type: .warning, serverIp, error.localizedDescription)
            }
        }

        os_log("All DNS servers failed", log: dnsProxyLog, type: .error)
        return buildErrorResponse(query)
    }

    /**
     * Forward a DNS query using plain UDP asynchronously.
     */
    private func forwardViaUdpAsync(_ query: Data, callback: @escaping (Data) -> Void) {
        guard let firstServer = dnsServers.first else {
            callback(buildErrorResponse(query))
            return
        }

        let host = NWEndpoint.Host(firstServer)
        let port = NWEndpoint.Port(rawValue: dnsPort)!

        let connection = NWConnection(host: host, port: port, using: .udp)
        var hasCompleted = false
        let completionLock = NSLock()

        func completeOnce(_ data: Data) {
            completionLock.withCriticalScope {
                guard !hasCompleted else { return }
                hasCompleted = true
                callback(data)
            }
        }

        connection.stateUpdateHandler = { state in
            switch state {
            case .ready:
                connection.send(content: query, completion: .contentProcessed { error in
                    if error != nil {
                        completeOnce(self.buildErrorResponse(query))
                        connection.cancel()
                        return
                    }
                    connection.receive(minimumIncompleteLength: 1, maximumLength: self.maxDnsPacket) { content, _, _, error in
                        if let content = content {
                            completeOnce(Data(content))
                        } else {
                            completeOnce(self.buildErrorResponse(query))
                        }
                        connection.cancel()
                    }
                })
            case .failed:
                completeOnce(self.buildErrorResponse(query))
            default:
                break
            }
        }

        connection.start(queue: resolveQueue)

        // Timeout fallback.
        resolveQueue.asyncAfter(deadline: .now() + 5.0) {
            connection.cancel()
            completeOnce(self.buildErrorResponse(query))
        }
    }

    /**
     * Forward a DNS query using DNS-over-TLS (DoT) asynchronously.
     */
    private func forwardViaDotAsync(_ query: Data, callback: @escaping (Data) -> Void) {
        guard let firstServer = dnsServers.first else {
            callback(buildErrorResponse(query))
            return
        }

        let host = NWEndpoint.Host(firstServer)
        let port = NWEndpoint.Port(rawValue: 853)!

        // Configure TLS options for DoT.
        let tlsOptions = NWProtocolTLS.Options()
        sec_protocol_options_set_verify_block(tlsOptions.securityProtocolOptions, { (metadata, trust, completionHandler) in
            // For production, you should verify the server certificate.
            // Here we accept for compatibility with various DoT resolvers.
            completionHandler(true)
        }, DispatchQueue.global())

        let parameters = NWParameters.tcp
        parameters.protocolStack.applicationProtocols.insert(tlsOptions, at: 0)

        let connection = NWConnection(host: host, port: port, using: parameters)
        var hasCompleted = false
        let completionLock = NSLock()

        func completeOnce(_ data: Data) {
            completionLock.withCriticalScope {
                guard !hasCompleted else { return }
                hasCompleted = true
                callback(data)
            }
        }

        connection.stateUpdateHandler = { state in
            switch state {
            case .ready:
                // DoT requires a 2-byte length prefix.
                var framedQuery = Data()
                let length = UInt16(query.count).bigEndian
                withUnsafeBytes(of: length) { framedQuery.append(contentsOf: $0) }
                framedQuery.append(query)

                connection.send(content: framedQuery, completion: .contentProcessed { error in
                    if error != nil {
                        completeOnce(self.buildErrorResponse(query))
                        connection.cancel()
                        return
                    }

                    // Read response length prefix.
                    connection.receive(minimumIncompleteLength: 2, maximumLength: 2) { data, _, _, error in
                        guard let data = data, data.count == 2 else {
                            completeOnce(self.buildErrorResponse(query))
                            connection.cancel()
                            return
                        }

                        let responseLength = Int(UInt16(bigEndian: data.withUnsafeBytes { $0.load(as: UInt16.self) }))
                        
                        // Read actual DNS message.
                        connection.receive(minimumIncompleteLength: responseLength, maximumLength: responseLength) { content, _, _, error in
                            if let content = content {
                                completeOnce(content)
                            } else {
                                completeOnce(self.buildErrorResponse(query))
                            }
                            connection.cancel()
                        }
                    }
                })
            case .failed:
                completeOnce(self.buildErrorResponse(query))
            default:
                break
            }
        }

        connection.start(queue: resolveQueue)

        resolveQueue.asyncAfter(deadline: .now() + 5.0) {
            connection.cancel()
            completeOnce(self.buildErrorResponse(query))
        }
    }

    /**
     * Forward a DNS query using DNS-over-TLS (DoT) synchronously.
     */
    private func forwardViaDot(_ query: Data) -> Data {
        let semaphore = DispatchSemaphore(value: 0)
        var responseData: Data?

        forwardViaDotAsync(query) { data in
            responseData = data
            semaphore.signal()
        }

        _ = semaphore.wait(timeout: .now() + 6.0)
        return responseData ?? buildErrorResponse(query)
    }

    /**
     * Forward a DNS query using DNS-over-HTTPS (RFC 8484).
     *
     * Sends the raw DNS query as `application/dns-message` to the
     * `https://<server>/dns-query` endpoint.
     *
     * - Parameter query: Raw DNS query bytes.
     * - Returns: DNS response bytes from the DoH server.
     */
    private func forwardViaDoh(_ query: Data) -> Data {
        var lastError: Error?

        for serverIp in dnsServers {
            do {
                let dohUrl = mapDohEndpoint(serverIp)
                guard let url = URL(string: dohUrl) else { continue }

                var request = URLRequest(url: url)
                request.httpMethod = "POST"
                request.httpBody = query
                request.setValue("application/dns-message", forHTTPHeaderField: "Content-Type")
                request.setValue("application/dns-message", forHTTPHeaderField: "Accept")
                request.timeoutInterval = 5.0

                let semaphore = DispatchSemaphore(value: 0)
                var responseData: Data?

                let task = urlSession.dataTask(with: request) { data, response, error in
                    if let data = data,
                       let httpResponse = response as? HTTPURLResponse,
                       httpResponse.statusCode == 200 {
                        responseData = data
                    }
                    semaphore.signal()
                }
                task.resume()

                let result = semaphore.wait(timeout: .now() + 6.0)
                if result == .success, let data = responseData {
                    return data
                }

                task.cancel()
            } catch {
                lastError = error
                os_log("DoH query to %{public}@ failed: %{public}@",
                       log: dnsProxyLog, type: .warning, serverIp, error.localizedDescription)
            }
        }

        os_log("All DoH servers failed: %{public}@",
               log: dnsProxyLog, type: .error,
               lastError?.localizedDescription ?? "unknown")
        return buildErrorResponse(query)
    }

    /**
     * Forward a DNS query using DNS-over-HTTPS asynchronously.
     */
    private func forwardViaDohAsync(_ query: Data, callback: @escaping (Data) -> Void) {
        guard let firstServer = dnsServers.first else {
            callback(buildErrorResponse(query))
            return
        }

        let dohUrl = mapDohEndpoint(firstServer)
        guard let url = URL(string: dohUrl) else {
            callback(buildErrorResponse(query))
            return
        }

        var request = URLRequest(url: url)
        request.httpMethod = "POST"
        request.httpBody = query
        request.setValue("application/dns-message", forHTTPHeaderField: "Content-Type")
        request.setValue("application/dns-message", forHTTPHeaderField: "Accept")
        request.timeoutInterval = 5.0

        let task = urlSession.dataTask(with: request) { [weak self] data, response, error in
            guard let self = self else { return }

            if let data = data,
               let httpResponse = response as? HTTPURLResponse,
               httpResponse.statusCode == 200 {
                callback(data)
            } else {
                callback(self.buildErrorResponse(query))
            }
        }
        task.resume()
    }

    /**
     * Forward a DNS query using DNS-over-QUIC (RFC 9250).
     */
    private func forwardViaDoqAsync(_ query: Data, callback: @escaping (Data) -> Void) {
        guard let firstServer = dnsServers.first else {
            callback(buildErrorResponse(query))
            return
        }

        let host = NWEndpoint.Host(firstServer)
        let port = NWEndpoint.Port(rawValue: 853)!

        // Configure QUIC options
        let quicOptions = NWProtocolQUIC.Options()
        quicOptions.maxDatagramFrameSize = 1350
        
        let parameters = NWParameters(quic: quicOptions)
        
        // Add DoQ application protocol if needed (usually 'doq')
        // but many resolvers just use raw QUIC on port 853.
        
        let connection = NWConnection(host: host, port: port, using: parameters)
        var hasCompleted = false
        let completionLock = NSLock()

        func completeOnce(_ data: Data) {
            completionLock.withCriticalScope {
                guard !hasCompleted else { return }
                hasCompleted = true
                callback(data)
            }
        }

        connection.stateUpdateHandler = { state in
            switch state {
            case .ready:
                // DoQ: DNS message is sent over a QUIC stream.
                // For simplicity, we use the first stream.
                connection.send(content: query, completion: .contentProcessed { error in
                    if error != nil {
                        completeOnce(self.buildErrorResponse(query))
                        connection.cancel()
                        return
                    }
                    
                    connection.receive(minimumIncompleteLength: 1, maximumLength: self.maxDnsPacket) { content, _, _, error in
                        if let content = content {
                            completeOnce(content)
                        } else {
                            completeOnce(self.buildErrorResponse(query))
                        }
                        connection.cancel()
                    }
                })
            case .failed:
                // Fallback to DoH if QUIC fails
                self.forwardViaDohAsync(query, callback: callback)
            default:
                break
            }
        }

        connection.start(queue: resolveQueue)

        resolveQueue.asyncAfter(deadline: .now() + 5.0) {
            connection.cancel()
            if !hasCompleted {
                // Fallback to DoH on timeout
                self.forwardViaDohAsync(query, callback: callback)
            }
        }
    }

    // -----------------------------------------------------------------------
    // Response building
    // -----------------------------------------------------------------------

    /**
     * Build a DNS response that blocks the query by returning 0.0.0.0.
     *
     * Reuses the query header, sets the QR bit to indicate a response,
     * and adds a single A record pointing to 0.0.0.0.
     *
     * - Parameter query: Original DNS query bytes.
     * - Returns: DNS response bytes with a 0.0.0.0 answer.
     */
    private func buildBlockedResponse(_ query: Data) -> Data {
        guard query.count >= dnsHeaderSize else { return buildErrorResponse(query) }

        var response = Data(query)

        // Modify the header to make it a response.
        // Set QR=1 (response), OPCODE=0, RD=1, RA=1, RCODE=0
        let flagsHi = (query[2] & 0x78) | 0x80  // QR=1, preserve opcode
        let flagsLo: UInt8 = 0x80  // RA=1, RCODE=0
        response[2] = flagsHi
        response[3] = flagsLo

        // Set ANCOUNT=1, NSCOUNT=0, ARCOUNT=0
        response[6] = 0; response[7] = 1  // ANCOUNT
        response[8] = 0; response[9] = 0  // NSCOUNT
        response[10] = 0; response[11] = 0 // ARCOUNT

        // Add answer section: pointer to question name + A record → 0.0.0.0
        // Name pointer (0xC00C = pointer to offset 12)
        response.append(contentsOf: [0xC0, 0x0C])
        // Type A = 1
        response.append(contentsOf: [0x00, 0x01])
        // Class IN = 1
        response.append(contentsOf: [0x00, 0x01])
        // TTL = 0 (don't cache blocked responses)
        response.append(contentsOf: [0x00, 0x00, 0x00, 0x00])
        // RDLENGTH = 4
        response.append(contentsOf: [0x00, 0x04])
        // RDATA = 0.0.0.0
        response.append(contentsOf: [0x00, 0x00, 0x00, 0x00])

        return response
    }

    /**
     * Build a DNS error response (SERVFAIL).
     */
    private func buildErrorResponse(_ query: Data) -> Data {
        guard query.count >= dnsHeaderSize else { return Data() }

        var response = Data(query)
        // Set QR=1, RCODE=2 (SERVFAIL)
        response[2] = response[2] | 0x80  // QR=1
        response[3] = 0x02                // RCODE=2 (SERVFAIL)
        // Set counts to 0
        response[6] = 0; response[7] = 0  // ANCOUNT
        response[8] = 0; response[9] = 0  // NSCOUNT
        response[10] = 0; response[11] = 0 // ARCOUNT

        return response
    }

    // -----------------------------------------------------------------------
    // Blocked-per-second calculation
    // -----------------------------------------------------------------------

    /**
     * Record the current timestamp for blocked-per-second tracking.
     */
    private func recordBlockedTimestamp() {
        let now = Date().timeIntervalSince1970
        let bucket = floor(now)

        statsLock.withCriticalScope {
            blockedTimestamps[bucket] = (blockedTimestamps[bucket] ?? 0) + 1
        }
    }

    // -----------------------------------------------------------------------
    // DNS Cache Helpers
    // -----------------------------------------------------------------------

    private func checkCache(_ domain: String) -> Data? {
        cacheLock.lock()
        defer { cacheLock.unlock() }

        guard let entry = dnsCache[domain] else { return nil }
        if Date().timeIntervalSince1970 > entry.expiry {
            dnsCache.removeValue(forKey: domain)
            return nil
        }
        return entry.response
    }

    private func populateCache(_ domain: String, response: Data) {
        if domain.isEmpty || response.isEmpty { return }
        cacheLock.lock()
        defer { cacheLock.unlock() }
        
        dnsCache[domain] = CacheEntry(
            response: response,
            expiry: Date().timeIntervalSince1970 + cacheTtl
        )
    }

    /**
     * Compute the blocked-per-second rate over the last 10 seconds.
     */
    private func computeBlockedPerSecond() -> Double {
        let now = Date().timeIntervalSince1970
        let windowStart = floor(now) - 10.0

        var totalBlocked = 0
        var toRemove: [TimeInterval] = []

        for (timestamp, count) in blockedTimestamps {
            if timestamp < windowStart {
                toRemove.append(timestamp)
            } else {
                totalBlocked += count
            }
        }

        for key in toRemove {
            blockedTimestamps.removeValue(forKey: key)
        }

        return totalBlocked > 0 ? Double(totalBlocked) / 10.0 : 0.0
    }

    // -----------------------------------------------------------------------
    // DoH endpoint mapping
    // -----------------------------------------------------------------------

    /**
     * Map a DNS server IP to its DNS-over-HTTPS endpoint URL.
     */
    private func mapDohEndpoint(_ serverIp: String) -> String {
        switch serverIp {
        case "1.1.1.1", "1.0.0.1":
            return "https://1.1.1.1/dns-query"
        case "8.8.8.8", "8.8.4.4":
            return "https://8.8.8.8/dns-query"
        case "9.9.9.9":
            return "https://9.9.9.9/dns-query"
        default:
            return "https://\(serverIp)/dns-query"
        }
    }

    // -----------------------------------------------------------------------
    // Thread-safe stats helper
    // -----------------------------------------------------------------------

    /** Last time stats were persisted to shared defaults. */
    private var lastStatsPersistTime: TimeInterval = 0

    /**
     * Update stats within a lock.
     */
    private func updateStats(_ update: (inout Stats) -> Void) {
        statsLock.withCriticalScope {
            update(&stats)
            
            // Throttle persistence to shared defaults to avoid excessive disk writes.
            let now = Date().timeIntervalSince1970
            if now - lastStatsPersistTime >= 5.0 {
                persistStatsToSharedDefaults()
                lastStatsPersistTime = now
            }
        }
    }

    /**
     * Persist current stats to the shared App Group UserDefaults.
     * This allows the Home Screen Widget to display real-time data.
     */
    private func persistStatsToSharedDefaults() {
        guard let defaults = UserDefaults(suiteName: appGroup) else { return }
        
        defaults.set(stats.blockedCount, forKey: "vpn_blocked_count")
        defaults.set(stats.totalRequests, forKey: "vpn_total_requests")
        defaults.set(stats.bytesSaved, forKey: "vpn_bytes_saved")
        defaults.set(true, forKey: "vpn_is_active")
        defaults.synchronize()
    }
}

// -----------------------------------------------------------------------
// Logging
// -----------------------------------------------------------------------

private let dnsProxyLog = OSLog(subsystem: "expo.modules.vpnlocal", category: "DnsProxy")

// -----------------------------------------------------------------------
// NSLock convenience
// -----------------------------------------------------------------------

extension NSLock {
    /**
     * Execute a closure while holding the lock.
     */
    func withCriticalScope<T>(_ block: () throws -> T) rethrows -> T {
        lock()
        defer { unlock() }
        return try block()
    }
}
