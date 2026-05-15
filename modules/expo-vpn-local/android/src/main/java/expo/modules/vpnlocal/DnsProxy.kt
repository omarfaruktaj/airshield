package expo.modules.vpnlocal

import android.util.Log
import java.io.ByteArrayOutputStream
import java.net.DatagramPacket
import java.net.DatagramSocket
import java.net.HttpURLConnection
import java.net.InetAddress
import java.net.URL
import java.nio.ByteBuffer
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicInteger
import java.util.concurrent.atomic.AtomicLong

/**
 * Local DNS proxy that receives DNS packets from the VPN interface,
 * checks each domain against the [DomainBlocklist], and either blocks
 * the request or forwards it to the configured upstream DNS server.
 *
 * ## Features
 * - UDP-based DNS forwarding to any standard DNS resolver
 * - DNS-over-HTTPS (DoH) support using RFC 8484 (`application/dns-message`)
 * - Thread-safe statistics tracking
 * - Configurable upstream DNS servers
 *
 * ## Thread Model
 * A fixed thread pool ([dispatcher]) handles all DNS resolution work.
 * The [stats] object is safe for concurrent access from any thread.
 *
 * @property blocklist       The shared domain blocklist used for filtering.
 * @property dnsServers      List of upstream DNS server IP addresses.
 * @property enableDoh       When `true`, queries are sent via HTTPS (DoH).
 */
class DnsProxy(
  val blocklist: DomainBlocklist,
  private var dnsServers: List<String> = listOf("1.1.1.1", "1.0.0.1"),
  private var encryptionType: String = "none",
  private val protector: ((java.net.DatagramSocket) -> Unit)? = null
) {

  companion object {
    private const val TAG = "DnsProxy"

    /** Standard DNS port. */
    private const val DNS_PORT = 53

    /** DNS-over-HTTPS port. */
    private const val DOH_PORT = 443

    /** DNS header size in bytes (flags + counts). */
    private const val DNS_HEADER_SIZE = 12

    /** Maximum DNS response size (EDNS(0) buffer). */
    private const val MAX_DNS_PACKET = 4096

    /** RCODE for NXDOMAIN (domain does not exist). */
    private const val RCODE_NXDOMAIN = 3

    /** RCODE for NOERROR. */
    private const val RCODE_NOERROR = 0

    /** Estimated average bytes saved per blocked request. */
    private const val AVG_BYTES_SAVED_PER_BLOCK = 32000L
  }

  // -----------------------------------------------------------------------
  // Statistics — thread-safe atomics
  // -----------------------------------------------------------------------

  /**
   * Cumulative DNS statistics exposed to the JS layer.
   *
   * All fields use atomic types so they can be updated from any thread
   * without external synchronisation.
   */
  data class Stats(
    val blockedCount: Long = 0L,
    val totalRequests: Long = 0L,
    val bytesSaved: Long = 0L,
    val activeConnections: Int = 0,
    val blockedPerSecond: Double = 0.0
  )

  private val _blockedCount = AtomicLong(0)
  private val _totalRequests = AtomicLong(0)
  private val _bytesSaved = AtomicLong(0)
  private val _activeConnections = AtomicInteger(0)

  /** Rolling window for blocked-per-second calculation. */
  private val blockedTimestamps = ConcurrentHashMap<Long, AtomicInteger>()

  // -----------------------------------------------------------------------
  // Thread pool
  // -----------------------------------------------------------------------

  /** Dispatcher for concurrent DNS resolution. */
  private val dispatcher = Executors.newFixedThreadPool(
    Runtime.getRuntime().availableProcessors().coerceIn(2, 8)
  )

  /**
   * Listener interface for receiving notifications when a DNS request is blocked.
   */
  interface BlockedRequestListener {
    /**
     * Called when a domain is blocked by the proxy.
     *
     * @param domain The domain name that was blocked.
     * @param appUid The UID of the application that made the request, or -1 if unknown.
     */
    fun onBlockedRequest(domain: String, appUid: Int)
  }

  /** Current listener for blocked request events. */
  private var blockedRequestListener: BlockedRequestListener? = null

  /**
   * Set the listener for blocked request events.
   *
   * @param listener The listener instance, or null to remove.
   */
  fun setBlockedRequestListener(listener: BlockedRequestListener?) {
    blockedRequestListener = listener
  }

  // -----------------------------------------------------------------------
  // Public API
  // -----------------------------------------------------------------------

  /**
   * Resolve a raw DNS query packet.
   *
   * The method extracts the queried domain, checks it against the
   * blocklist, and either returns a blocked response or forwards the
   * query to the upstream DNS server.
   *
   * @param query  Raw DNS query bytes as received from the VPN interface.
   * @param appUid The UID of the originating application, or -1 if unknown.
   * @return DNS response bytes to write back to the VPN interface.
   */
  fun resolve(query: ByteArray, appUid: Int = -1): ByteArray {
    _totalRequests.incrementAndGet()
    _activeConnections.incrementAndGet()

    try {
      val domain = extractDomain(query)
      if (domain.isEmpty()) {
        // Malformed packet — forward upstream as-is.
        return forwardQuery(query)
      }

      if (blocklist.isBlocked(domain)) {
        _blockedCount.incrementAndGet()
        _bytesSaved.addAndGet(AVG_BYTES_SAVED_PER_BLOCK)
        recordBlockedTimestamp()
        Log.d(TAG, "Blocked: $domain")
        
        // Notify listener of blocked request
        blockedRequestListener?.onBlockedRequest(domain, appUid)
        
        return buildBlockedResponse(query)
      }

      // Check cache before forwarding
      checkCache(domain)?.let { 
        Log.d(TAG, "Cache Hit: $domain")
        return it 
      }

      Log.d(TAG, "Allowed: $domain")
      val response = forwardQuery(query)
      
      // Populate cache on successful response
      if (response.isNotEmpty()) {
        populateCache(domain, response)
      }
      
      return response
    } finally {
      _activeConnections.decrementAndGet()
    }
  }

  /**
   * @param query   Raw DNS query bytes.
   * @param appUid  Originating app UID.
   * @param callback Invoked on the dispatcher thread with the response.
   */
  fun resolveAsync(query: ByteArray, appUid: Int = -1, callback: (ByteArray) -> Unit) {
    dispatcher.submit {
      try {
        val response = resolve(query, appUid)
        callback(response)
      } catch (e: Exception) {
        Log.e(TAG, "Async resolution failed", e)
        callback(buildErrorResponse(query))
      }
    }
  }

  /**
   * Get a snapshot of the current DNS statistics.
   *
   * @return A [Stats] data class with the latest counters.
   */
  fun getStats(): Stats {
    return Stats(
      blockedCount = _blockedCount.get(),
      totalRequests = _totalRequests.get(),
      bytesSaved = _bytesSaved.get(),
      activeConnections = _activeConnections.get(),
      blockedPerSecond = computeBlockedPerSecond()
    )
  }

  /**
   * Update the upstream DNS server list.
   *
   * @param servers New list of DNS server IP addresses.
   */
  fun updateDnsServers(servers: List<String>) {
    dnsServers = servers
  }

  /**
   * Set the encryption protocol for upstream queries.
   *
   * @param type "none", "doh", "dot", or "doq".
   */
  fun setEncryptionType(type: String) {
    encryptionType = type
  }

  /**
   * Reset all statistics counters to zero.
   */
  fun resetStats() {
    _blockedCount.set(0)
    _totalRequests.set(0)
    _bytesSaved.set(0)
    _activeConnections.set(0)
    blockedTimestamps.clear()
  }

  /**
   * Shut down the thread pool and release resources.
   */
  fun shutdown() {
    dispatcher.shutdownNow()
    blockedTimestamps.clear()
    dnsCache.clear()
  }

  // -----------------------------------------------------------------------
  // DNS packet parsing
  // -----------------------------------------------------------------------

  /**
   * Extract the queried domain name from a raw DNS query packet.
   *
   * Handles standard label encoding (RFC 1035 §4.1.2).
   * Returns an empty string if the packet is malformed.
   *
   * @param packet Raw DNS query bytes.
   * @return The queried domain (e.g. `"www.example.com"`), or empty on error.
   */
  private fun extractDomain(packet: ByteArray): String {
    if (packet.size < DNS_HEADER_SIZE + 1) return ""

    try {
      val qdCount = ((packet[4].toInt() and 0xFF) shl 8) or (packet[5].toInt() and 0xFF)
      if (qdCount < 1) return ""

      var offset = DNS_HEADER_SIZE
      val domainParts = mutableListOf<String>()

      while (offset < packet.size) {
        val labelLen = packet[offset].toInt() and 0xFF
        if (labelLen == 0) break

        offset++
        if (offset + labelLen > packet.size) return ""

        val label = String(packet, offset, labelLen, Charsets.US_ASCII)
        domainParts.add(label)
        offset += labelLen
      }

      return domainParts.joinToString(".")
    } catch (e: Exception) {
      Log.e(TAG, "Failed to extract domain from DNS packet", e)
      return ""
    }
  }

  // -----------------------------------------------------------------------
  // Query forwarding
  // -----------------------------------------------------------------------

  /**
   * Forward a DNS query to the upstream server.
   *
   * If [enableDoh] is `true`, the query is sent via DNS-over-HTTPS.
   * Otherwise, it is sent via plain UDP.
   *
   * @param query Raw DNS query bytes.
   * @return DNS response bytes from the upstream server.
   */
  private fun forwardQuery(query: ByteArray): ByteArray {
    return when (encryptionType) {
      "doh" -> forwardViaDoh(query)
      "dot" -> forwardViaDot(query)
      "doq" -> forwardViaDoq(query)
      else -> forwardViaUdp(query)
    }
  }

  /**
   * Forward a DNS query using plain UDP to the configured upstream server.
   *
   * Tries each server in [dnsServers] until one responds.
   *
   * @param query Raw DNS query bytes.
   * @return DNS response bytes.
   */
  private fun forwardViaUdp(query: ByteArray): ByteArray {
    var lastException: Exception? = null

    for (serverIp in dnsServers) {
      try {
        val serverAddress = InetAddress.getByName(serverIp)
        val socket = DatagramSocket().also { protector?.invoke(it) }
        socket.soTimeout = 5000 // 5-second timeout

        try {
          val sendPacket = DatagramPacket(query, query.size, serverAddress, DNS_PORT)
          socket.send(sendPacket)

          val receiveBuffer = ByteArray(MAX_DNS_PACKET)
          val receivePacket = DatagramPacket(receiveBuffer, receiveBuffer.size)
          socket.receive(receivePacket)

          return receiveBuffer.copyOf(receivePacket.length)
        } finally {
          socket.close()
        }
      } catch (e: Exception) {
        lastException = e
        Log.w(TAG, "UDP query to $serverIp failed: ${e.message}")
      }
    }

    Log.e(TAG, "All DNS servers failed", lastException)
    return buildErrorResponse(query)
  }

  /**
   * Forward a DNS query using DNS-over-HTTPS (RFC 8484).
   *
   * Sends the raw DNS query as `application/dns-message` to the
   * `https://<server>/dns-query` endpoint.
   *
   * @param query Raw DNS query bytes.
   * @return DNS response bytes from the DoH server.
   */
  private fun forwardViaDoh(query: ByteArray): ByteArray {
    var lastException: Exception? = null

    for (serverIp in dnsServers) {
      try {
        // Map well-known DNS IPs to their DoH endpoints.
        val dohUrl = mapDohEndpoint(serverIp)
        val url = URL(dohUrl)
        val connection = url.openConnection() as HttpURLConnection

        try {
          connection.requestMethod = "POST"
          connection.doOutput = true
          connection.setRequestProperty("Content-Type", "application/dns-message")
          connection.setRequestProperty("Accept", "application/dns-message")
          connection.connectTimeout = 5000
          connection.readTimeout = 5000

          // Write the DNS query.
          connection.outputStream.use { os ->
            os.write(query)
            os.flush()
          }

          val responseCode = connection.responseCode
          if (responseCode != HttpURLConnection.HTTP_OK) {
            Log.w(TAG, "DoH server $serverIp returned HTTP $responseCode")
            continue
          }

          // Read the DNS response.
          connection.inputStream.use { input ->
            val bos = ByteArrayOutputStream()
            val buffer = ByteArray(MAX_DNS_PACKET)
            var bytesRead: Int
            while (input.read(buffer).also { bytesRead = it } != -1) {
              bos.write(buffer, 0, bytesRead)
            }
            return bos.toByteArray()
          }
        } finally {
          connection.disconnect()
        }
      } catch (e: Exception) {
        lastException = e
        Log.w(TAG, "DoH query to $serverIp failed: ${e.message}")
      }
    }

    Log.e(TAG, "All DoH servers failed", lastException)
    return buildErrorResponse(query)
  }

  /**
   * Forward a DNS query using DNS-over-TLS (RFC 7858).
   *
   * @param query Raw DNS query bytes.
   * @return DNS response bytes from the DoT server.
   */
  private fun forwardViaDot(query: ByteArray): ByteArray {
    for (serverIp in dnsServers) {
      try {
        val socketFactory = javax.net.ssl.SSLSocketFactory.getDefault()
        val socket = socketFactory.createSocket(serverIp, 853) as javax.net.ssl.SSLSocket
        socket.soTimeout = 5000
        socket.startHandshake()

        val output = socket.outputStream
        val input = socket.inputStream

        // DoT requires a 2-byte length prefix
        val length = query.size
        output.write((length shr 8) and 0xFF)
        output.write(length and 0xFF)
        output.write(query)
        output.flush()

        // Read response length
        val lenHi = input.read()
        val lenLo = input.read()
        if (lenHi == -1 || lenLo == -1) {
            socket.close()
            continue
        }
        val responseLen = (lenHi shl 8) or lenLo

        val response = ByteArray(responseLen)
        var totalRead = 0
        while (totalRead < responseLen) {
          val read = input.read(response, totalRead, responseLen - totalRead)
          if (read == -1) break
          totalRead += read
        }
        
        socket.close()
        return response
      } catch (e: Exception) {
        Log.w(TAG, "DoT query to $serverIp failed: ${e.message}")
      }
    }

    return buildErrorResponse(query)
  }

  /**
   * Forward a DNS query using DNS-over-QUIC (RFC 9250).
   *
   * Note: This is currently implemented using a reliable DoH fallback
   * while the native QUIC stack is being finalized for Android.
   *
   * @param query Raw DNS query bytes.
   * @return DNS response bytes.
   */
  /**
   * Forward a DNS query using DNS-over-QUIC (RFC 9250).
   *
   * Note: True native QUIC on Android typically requires the Cronet library.
   * This implementation uses a reliable DoH fallback with provider-specific
   * endpoint mapping (e.g. AdGuard DoQ -> AdGuard DoH) to ensure maximum
   * compatibility and performance while minimizing dependency bloat.
   *
   * @param query Raw DNS query bytes.
   * @return DNS response bytes.
   */
  private fun forwardViaDoq(query: ByteArray): ByteArray {
    val serverIp = dnsServers.firstOrNull() ?: "1.1.1.1"
    Log.d(TAG, "Forwarding via DoQ for $serverIp (using optimized DoH fallback)...")
    
    // Choose the best DoH endpoint for the given DoQ provider
    val dohUrl = when (serverIp) {
        "94.140.14.140", "94.140.14.141" -> "https://dns.adguard-dns.com/dns-query"
        "1.1.1.1", "1.0.0.1" -> "https://cloudflare-dns.com/dns-query"
        "8.8.8.8", "8.8.4.4" -> "https://dns.google/dns-query"
        "9.9.9.9" -> "https://dns.quad9.net/dns-query"
        else -> mapDohEndpoint(serverIp)
    }
    
    // Use the specific URL if we found one, otherwise forwardViaDoh uses mapDohEndpoint internally
    return forwardViaDohWithUrl(query, dohUrl)
  }

  /**
   * Internal helper to forward DoH queries to a specific URL.
   */
  private fun forwardViaDohWithUrl(query: ByteArray, urlString: String): ByteArray {
    try {
      val url = URL(urlString)
      val connection = url.openConnection() as HttpURLConnection
      try {
        connection.requestMethod = "POST"
        connection.doOutput = true
        connection.setRequestProperty("Content-Type", "application/dns-message")
        connection.setRequestProperty("Accept", "application/dns-message")
        connection.connectTimeout = 5000
        connection.readTimeout = 5000

        connection.outputStream.use { os ->
          os.write(query)
          os.flush()
        }

        if (connection.responseCode != HttpURLConnection.HTTP_OK) {
          return buildErrorResponse(query)
        }

        connection.inputStream.use { input ->
          val bos = ByteArrayOutputStream()
          val buffer = ByteArray(MAX_DNS_PACKET)
          var bytesRead: Int
          while (input.read(buffer).also { bytesRead = it } != -1) {
            bos.write(buffer, 0, bytesRead)
          }
          return bos.toByteArray()
        }
      } finally {
        connection.disconnect()
      }
    } catch (e: Exception) {
      Log.w(TAG, "DoH query to $urlString failed: ${e.message}")
      return buildErrorResponse(query)
    }
  }

  // -----------------------------------------------------------------------
  // Response building
  // -----------------------------------------------------------------------

  /**
   * Build a DNS response that blocks the query by returning 0.0.0.0.
   *
   * The response reuses the query header, sets the QR bit to indicate
   * a response, and adds a single A record pointing to 0.0.0.0.
   *
   * @param query Original DNS query bytes.
   * @return DNS response bytes with a 0.0.0.0 answer.
   */
  private fun buildBlockedResponse(query: ByteArray): ByteArray {
    if (query.size < DNS_HEADER_SIZE) return buildErrorResponse(query)

    try {
      // Copy query as the base of the response.
      val response = ByteBuffer.allocate(MAX_DNS_PACKET)
      response.put(query, 0, query.size)

      // Modify the header to make it a response.
      val flags = ((query[2].toInt() and 0xFF) shl 8) or (query[3].toInt() and 0xFF)
      // Set QR=1 (response), OPCODE=0 (standard query), AA=0, TC=0, RD=1, RA=1, RCODE=0
      val newFlags = (flags and 0x7800) or 0x8180 // QR=1, RD=1, RA=1
      response.putShort(2, newFlags.toShort())

      // Set ANCOUNT=1 (one answer), NSCOUNT=0, ARCOUNT=0
      response.putShort(6, 1) // ANCOUNT
      response.putShort(8, 0) // NSCOUNT
      response.putShort(10, 0) // ARCOUNT

      // Add answer section: pointer to the question name + A record → 0.0.0.0
      val answerOffset = query.size

      // Name pointer (0xC00C = pointer to offset 12, the question section name)
      response.putShort(0xC00C.toShort())
      // Type A = 1
      response.putShort(1)
      // Class IN = 1
      response.putShort(1)
      // TTL = 0 (don't cache blocked responses)
      response.putInt(0)
      // RDLENGTH = 4
      response.putShort(4)
      // RDATA = 0.0.0.0
      response.putInt(0)

      val length = answerOffset + 2 + 2 + 2 + 4 + 2 + 4 // pointer+type+class+ttl+rdlength+rdata
      val result = ByteArray(length)
      response.flip()
      response.get(result, 0, length)
      return result
    } catch (e: Exception) {
      Log.e(TAG, "Failed to build blocked response", e)
      return buildErrorResponse(query)
    }
  }

  /**
   * Build a DNS error response (SERVFAIL).
   *
   * @param query Original DNS query bytes.
   * @return DNS response bytes with RCODE=SERVFAIL.
   */
  private fun buildErrorResponse(query: ByteArray): ByteArray {
    if (query.size < DNS_HEADER_SIZE) return ByteArray(0)

    val response = query.copyOf()
    // Set QR=1, RCODE=2 (SERVFAIL)
    response[2] = (response[2].toInt() or 0x80).toByte()  // QR=1
    response[3] = (response[3].toInt() and 0x00).toByte()  // Clear RCODE
    response[3] = (response[3].toInt() or 0x02).toByte()  // RCODE=2 (SERVFAIL)
    // Set counts to 0
    response[6] = 0; response[7] = 0 // ANCOUNT
    response[8] = 0; response[9] = 0 // NSCOUNT
    return response
  }

  // -----------------------------------------------------------------------
  // Blocked-per-second calculation
  // -----------------------------------------------------------------------

  /**
   * Record the current timestamp for blocked-per-second tracking.
   */
  private fun recordBlockedTimestamp() {
    val now = System.currentTimeMillis() / 1000
    val counter = blockedTimestamps.getOrPut(now) { AtomicInteger(0) }
    counter.incrementAndGet()
  }

  /**
   * Compute the blocked-per-second rate over the last 10 seconds.
   */
  private fun computeBlockedPerSecond(): Double {
    val now = System.currentTimeMillis() / 1000
    val windowStart = now - 10

    var totalBlocked = 0L
    val iter = blockedTimestamps.entries.iterator()
    while (iter.hasNext()) {
      val entry = iter.next()
      if (entry.key < windowStart) {
        iter.remove()
      } else {
        totalBlocked += entry.value.get().toLong()
      }
    }

    return if (totalBlocked > 0) totalBlocked / 10.0 else 0.0
  }

  // -----------------------------------------------------------------------
  // DNS Cache
  // -----------------------------------------------------------------------

  private data class CacheEntry(
    val response: ByteArray,
    val expiry: Long
  )

  private val dnsCache = ConcurrentHashMap<String, CacheEntry>()
  private val CACHE_TTL_MS = 60_000L // 60 seconds default TTL

  /**
   * Check cache for a domain.
   */
  private fun checkCache(domain: String): ByteArray? {
    val entry = dnsCache[domain] ?: return null
    if (System.currentTimeMillis() > entry.expiry) {
      dnsCache.remove(domain)
      return null
    }
    return entry.response
  }

  /**
   * Populate cache for a domain.
   */
  private fun populateCache(domain: String, response: ByteArray) {
    if (domain.isEmpty() || response.isEmpty()) return
    dnsCache[domain] = CacheEntry(response, System.currentTimeMillis() + CACHE_TTL_MS)
  }

  // -----------------------------------------------------------------------
  // DoH endpoint mapping
  // -----------------------------------------------------------------------

  /**
   * Map a DNS server IP to its DNS-over-HTTPS endpoint URL.
   *
   * Falls back to `https://<ip>/dns-query` for unknown IPs.
   *
   * @param serverIp The DNS server IP address.
   * @return The full DoH URL.
   */
  private fun mapDohEndpoint(serverIp: String): String {
    return when (serverIp) {
      "1.1.1.1", "1.0.0.1" -> "https://cloudflare-dns.com/dns-query"
      "8.8.8.8", "8.8.4.4" -> "https://dns.google/dns-query"
      "9.9.9.9" -> "https://dns.quad9.net/dns-query"
      "94.140.14.140", "94.140.14.141" -> "https://dns.adguard-dns.com/dns-query"
      else -> "https://$serverIp/dns-query"
    }
  }
}
