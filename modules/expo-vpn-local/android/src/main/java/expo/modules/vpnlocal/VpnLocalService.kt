package expo.modules.vpnlocal

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.ConnectivityManager
import android.net.VpnService
import android.os.Build
import android.os.ParcelFileDescriptor
import android.util.Log
import java.io.FileInputStream
import java.io.FileOutputStream
import java.net.DatagramPacket
import java.net.DatagramSocket
import java.net.InetAddress
import java.nio.ByteBuffer
import java.util.concurrent.atomic.AtomicBoolean
import java.util.concurrent.atomic.AtomicReference

/**
 * Android VPN Service that creates a local VPN tunnel to intercept
 * all DNS traffic on the device.
 *
 * ## Architecture
 * 1. [VpnService.Builder] creates a TUN interface that captures all
 *    IP packets destined for port 53 (DNS).
 * 2. A reader thread reads raw IP packets from the TUN interface.
 * 3. DNS queries are extracted and handed to the [DnsProxy] for
 *    resolution (blocklist check → forward or block).
 * 4. Responses are written back to the TUN interface.
 *
 * ## Lifecycle
 * - [onStartCommand] is called when the JS layer starts the VPN.
 * - [onDestroy] / [onRevoke] tears down the tunnel and stops all threads.
 *
 * ## Notification
 * Android requires a foreground notification for VPN services.
 * This class creates a persistent notification channel and notification.
 */
class VpnLocalService : VpnService(), DnsProxy.BlockedRequestListener {

  companion object {
    private const val TAG = "VpnLocalService"

    /** Notification channel ID. */
    private const val CHANNEL_ID = "airshield_vpn_channel"

    /** Notification ID for the foreground service. */
    private const val NOTIFICATION_ID = 1

    /** VPN interface MTU. */
    private const val VPN_MTU = 1500

    /** Virtual gateway address for the VPN interface. */
    private const val VPN_ADDRESS = "10.0.0.2"

    /** Virtual DNS address shown to the system (we intercept it). */
    private const val VPN_DNS = "10.0.0.1"

    /** Virtual route CIDR — captures all traffic. */
    private const val VPN_ROUTE = "0.0.0.0"

    /** Virtual IPv6 address. */
    private const val VPN_ADDRESS6 = "fd00:a:b:c::2"

    /** Virtual IPv6 DNS address. */
    private const val VPN_DNS6 = "fd00:a:b:c::1"

    /** Route prefix length. */
    private const val VPN_ROUTE_PREFIX = 0

    /** Intent action to stop the VPN. */
    const val ACTION_STOP = "expo.modules.vpnlocal.ACTION_STOP"

    /** Intent action to start the VPN with the last known configuration. */
    const val ACTION_START_LAST = "expo.modules.vpnlocal.ACTION_START_LAST"

    /** Intent extra key for JSON config. */
    const val EXTRA_CONFIG = "vpn_config"

    /** SharedPreferences name for persisting configuration. */
    private const val PREFS_NAME = "vpn_prefs"

    /** SharedPreferences key for the last config. */
    private const val KEY_LAST_CONFIG = "last_config"

    /**
     * Singleton reference to the running service instance.
     * Used by [VpnLocalModule] to communicate with the service.
     */
    @Volatile
    var runningInstance: VpnLocalService? = null
      private set

    /** IP protocol number for UDP. */
    private const val IP_PROTO_UDP = 17

    /** DNS port. */
    private const val DNS_PORT = 53
  }

  // -----------------------------------------------------------------------
  // Instance state
  // -----------------------------------------------------------------------

  /** The TUN interface file descriptor. `null` when VPN is stopped. */
  private var vpnInterface: ParcelFileDescriptor? = null

  /** DNS proxy that handles blocklist checking and forwarding. */
  private val dnsProxy = DnsProxy(DomainBlocklist(), protector = { socket -> protect(socket) }).apply {
    setBlockedRequestListener(this@VpnLocalService)
  }

  /**
   * Callback from DnsProxy when a request is blocked.
   */
  override fun onBlockedRequest(domain: String, appUid: Int) {
    // Resolve package name from UID if possible
    val packageName = if (appUid != -1) {
      try {
        packageManager.getPackagesForUid(appUid)?.firstOrNull() ?: "unknown"
      } catch (e: Exception) {
        "unknown"
      }
    } else {
      "system"
    }

    // Notify the module (if running) so it can emit an event to JS
    VpnLocalModule.runningInstance?.onBlockedRequest(domain, packageName)
    // Update widgets with new stats
    VpnWidget.updateAllWidgets(this)
  }

  /** Flag indicating whether the VPN is currently running. */
  private val isRunning = AtomicBoolean(false)

  /** Reader thread for incoming packets from the TUN interface. */
  private var readerThread: Thread? = null

  /** Writer thread reference for cleanup. */
  private var writerThread: Thread? = null

  /** Reference to the current FileInputStream from the TUN interface. */
  private val inputStreamRef = AtomicReference<FileInputStream>(null)

  /** Reference to the current FileOutputStream to the TUN interface. */
  private val outputStreamRef = AtomicReference<FileOutputStream>(null)

  /** UDP socket for forwarding DNS queries — must be protected by VpnService. */
  private var forwardSocket: DatagramSocket? = null

  // -----------------------------------------------------------------------
  // Service lifecycle
  // -----------------------------------------------------------------------

  /**
   * Called when the service is started via [startService] or [startForegroundService].
   *
   * Parses the configuration from the intent extras, sets up the VPN
   * interface, and starts the packet processing threads.
   *
   * @param intent  The start intent.
   * @param flags   Additional data about this start request.
   * @param startId A unique integer representing this specific request.
   * @return [START_STICKY] to ensure the service is restarted if killed.
   */
  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    Log.d(TAG, "onStartCommand: action=${intent?.action}")

    if (intent?.action == ACTION_STOP) {
      stopVpn()
      return START_NOT_STICKY
    }

    if (isRunning.getAndSet(true)) {
      Log.w(TAG, "VPN is already running, ignoring duplicate start")
      return START_STICKY
    }

    // Create notification channel and start as foreground service.
    createNotificationChannel()
    val notification = buildNotification()
    startForeground(NOTIFICATION_ID, notification)

    // Parse configuration.
    var configJson = intent?.getStringExtra(EXTRA_CONFIG)
    
    if (intent?.action == ACTION_START_LAST && configJson == null) {
      // Try to read from SharedPreferences
      val prefs = getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
      configJson = prefs.getString(KEY_LAST_CONFIG, null)
      Log.d(TAG, "Starting with last config: $configJson")
    }

    if (configJson != null) {
      // Save for next "start last" request
      getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE).edit()
        .putString(KEY_LAST_CONFIG, configJson)
        .apply()
    }

    val config = parseConfig(configJson ?: "")

    // Apply configuration to the DNS proxy.
    dnsProxy.updateDnsServers(config.dnsServers)
    dnsProxy.setEncryptionType(config.encryption)
    if (config.blocklistRules.isNotEmpty()) {
      dnsProxy.blocklist.setRules(config.blocklistRules)
    }

    // Establish the VPN interface.
    try {
      vpnInterface = createVpnInterface(config)
      if (vpnInterface == null) {
        Log.e(TAG, "Failed to create VPN interface (user may have denied permission)")
        stopVpn()
        return START_NOT_STICKY
      }
    } catch (e: Exception) {
      Log.e(TAG, "Error creating VPN interface", e)
      stopVpn()
      return START_NOT_STICKY
    }

    // Start processing packets.
    startPacketProcessing()

    // Register the running instance.
    runningInstance = this

    Log.i(TAG, "VPN service started successfully")
    VpnWidget.updateAllWidgets(this)
    return START_STICKY
  }

  /**
   * Called when the VPN is revoked by the user or system.
   *
   * This is the "kill switch" callback — the tunnel is torn down
   * immediately.
   */
  override fun onRevoke() {
    Log.w(TAG, "VPN permission revoked by user")
    stopVpn()
  }

  /**
   * Called when the service is being destroyed.
   */
  override fun onDestroy() {
    Log.d(TAG, "onDestroy")
    stopVpn()
    super.onDestroy()
  }

  // -----------------------------------------------------------------------
  // VPN interface creation
  // -----------------------------------------------------------------------

  /**
   * Create the TUN-based VPN interface using [VpnService.Builder].
   *
   * The interface is configured to:
   * - Capture all DNS (port 53) traffic
   * - Use a virtual gateway address
   * - Set the MTU to [VPN_MTU]
   *
   * @param config The VPN configuration.
   * @return A [ParcelFileDescriptor] for the TUN interface, or `null`
   *         if the user denied the VPN permission dialog.
   */
  private fun createVpnInterface(config: VpnConfigData): ParcelFileDescriptor? {
    val builder = Builder()

    builder.setSession("AirShield VPN")
    builder.setMtu(VPN_MTU)
    builder.addAddress(VPN_ADDRESS, 32)
    builder.addDnsServer(VPN_DNS)

    // Add IPv6 support
    builder.addAddress(VPN_ADDRESS6, 128)
    builder.addDnsServer(VPN_DNS6)

    // Route virtual DNS addresses and common public DNS servers to ensure interception.
    // This captures hardcoded DNS queries from apps like YouTube and Facebook.
    val routes = listOf(
      VPN_DNS to 32,
      "8.8.8.8" to 32,
      "8.8.4.4" to 32,
      "1.1.1.1" to 32,
      "1.0.0.1" to 32,
      "9.9.9.9" to 32,
      "208.67.222.222" to 32,
      "208.67.220.220" to 32
    )
    
    for ((address, prefix) in routes) {
      builder.addRoute(address, prefix)
    }

    // IPv6 routes
    val routes6 = listOf(
      VPN_DNS6 to 128,
      "2001:4860:4860::8888" to 128,
      "2001:4860:4860::8844" to 128,
      "2606:4700:4700::1111" to 128,
      "2606:4700:4700::1001" to 128,
      "2620:fe::fe" to 128
    )

    for ((address, prefix) in routes6) {
      builder.addRoute(address, prefix)
    }

    // Apply per-app configuration if provided.
    if (config.allowedApps.isNotEmpty()) {
      // When allowedApps is set, ONLY these apps go through the VPN.
      for (pkg in config.allowedApps) {
        try {
          builder.addAllowedApplication(pkg)
        } catch (e: Exception) {
          Log.w(TAG, "Failed to add allowed app: $pkg", e)
        }
      }
    } else if (config.disallowedApps.isNotEmpty()) {
      // When disallowedApps is set, these apps bypass the VPN.
      for (pkg in config.disallowedApps) {
        try {
          builder.addDisallowedApplication(pkg)
        } catch (e: Exception) {
          Log.w(TAG, "Failed to add disallowed app: $pkg", e)
        }
      }
    }

    // Set the underlying network to the active one so the VPN can
    // forward traffic outside the tunnel.
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP_MR1) {
      builder.setUnderlyingNetworks(null)
    }

    return builder.establish()
  }

  // -----------------------------------------------------------------------
  // Packet processing
  // -----------------------------------------------------------------------

  /**
   * Start the threads that read from and write to the TUN interface.
   *
   * The reader thread reads raw IP packets, extracts DNS queries,
   * and hands them to the [DnsProxy]. The response is then written
   * back to the TUN interface by the writer.
   */
  private fun startPacketProcessing() {
    val pfd = vpnInterface ?: return

    val input = FileInputStream(pfd.fileDescriptor)
    val output = FileOutputStream(pfd.fileDescriptor)
    inputStreamRef.set(input)
    outputStreamRef.set(output)

    // Create the UDP forwarding socket and protect it.
    forwardSocket = DatagramSocket().also { protect(it) }

    // Reader thread — reads IP packets from the TUN interface.
    readerThread = Thread({
      Log.i(TAG, "Packet reader thread started")
      val packetBuffer = ByteArray(VPN_MTU)

      while (isRunning.get() && !Thread.currentThread().isInterrupted) {
        try {
          val length = input.read(packetBuffer)
          if (length <= 0) continue

          // Parse the IP packet.
          val packet = parseIpPacket(packetBuffer, length)
          if (packet == null) continue

          // We care about UDP/TCP packets to port 53 (DNS).
          if (packet.dstPort != DNS_PORT) continue
          if (packet.protocol != IP_PROTO_UDP && packet.protocol != 6) continue // UDP=17, TCP=6

          // Identify the originating app UID if possible (API 29+)
          val appUid = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            try {
              val cm = getSystemService(Context.CONNECTIVITY_SERVICE) as ConnectivityManager
              val srcAddress = InetAddress.getByAddress(packet.srcAddress)
              val dstAddress = InetAddress.getByAddress(packet.dstAddress)
              
              cm.getConnectionOwnerUid(packet.protocol, 
                java.net.InetSocketAddress(srcAddress, packet.srcPort),
                java.net.InetSocketAddress(dstAddress, packet.dstPort))
            } catch (e: Exception) {
              -1
            }
          } else {
            -1
          }

          if (packet.protocol == IP_PROTO_UDP) {
            // Extract the DNS query payload.
            val dnsQuery = packet.payload

            // Resolve through the DNS proxy.
            dnsProxy.resolveAsync(dnsQuery, appUid) { response ->
              try {
                // Build the response IP packet and write it back.
                val responsePacket = if (packet.version == 4) {
                  buildResponseIpPacket(packet, response)
                } else {
                  buildResponseIp6Packet(packet, response)
                }
                
                synchronized(output) {
                  output.write(responsePacket)
                  output.flush()
                }
              } catch (e: Exception) {
                Log.e(TAG, "Failed to write DNS response to TUN", e)
              }
            }
          } else {
            // TCP DNS attempt detected
            Log.d(TAG, "TCP DNS attempt detected from UID $appUid to port 53. Sending RST to force UDP fallback.")
            val rstPacket = buildTcpRstPacket(packet)
            try {
              synchronized(output) {
                output.write(rstPacket)
                output.flush()
              }
            } catch (e: Exception) {
              Log.e(TAG, "Failed to write TCP RST to TUN", e)
            }
          }
        } catch (e: Exception) {
          if (isRunning.get()) {
            Log.e(TAG, "Error reading packet from TUN", e)
          }
        }
      }

      Log.i(TAG, "Packet reader thread stopped")
    }, "VpnPacketReader")

    readerThread?.start()
  }

  // -----------------------------------------------------------------------
  // IP packet parsing
  // -----------------------------------------------------------------------

  /**
   * Parsed IP packet with relevant fields extracted.
   */
  private data class IpPacket(
    val version: Int,
    val ihl: Int,
    val totalLength: Int,
    val protocol: Int,
    val srcAddress: ByteArray,
    val dstAddress: ByteArray,
    val srcPort: Int,
    val dstPort: Int,
    val payload: ByteArray,
    val rawHeader: ByteArray
  )

  /**
   * Parse a raw IP packet and extract DNS-relevant fields.
   *
   * Only IPv4 packets are supported. IPv6 is ignored.
   *
   * @param buffer Raw packet bytes.
   * @param length Number of valid bytes in the buffer.
   * @return An [IpPacket] or `null` if the packet is not parseable.
   */
  private fun parseIpPacket(buffer: ByteArray, length: Int): IpPacket? {
    if (length < 20) return null // Minimum IPv4 header size.

    val version = (buffer[0].toInt() shr 4) and 0x0F
    
    if (version == 4) {
      val ihl = (buffer[0].toInt() and 0x0F) * 4
      if (ihl < 20 || length < ihl) return null

      val totalLength = ((buffer[2].toInt() and 0xFF) shl 8) or (buffer[3].toInt() and 0xFF)
      val protocol = buffer[9].toInt() and 0xFF

      // Source and destination IP addresses (4 bytes each, offset 12 and 16).
      val srcAddress = buffer.copyOfRange(12, 16)
      val dstAddress = buffer.copyOfRange(16, 20)

      // For UDP/TCP, parse the header (at least 8 bytes for UDP, 20 for TCP)
      val transportOffset = ihl
      if (length < transportOffset + 8) return null

      val srcPort = ((buffer[transportOffset].toInt() and 0xFF) shl 8) or (buffer[transportOffset + 1].toInt() and 0xFF)
      val dstPort = ((buffer[transportOffset + 2].toInt() and 0xFF) shl 8) or (buffer[transportOffset + 3].toInt() and 0xFF)
      
      var payload = ByteArray(0)
      if (protocol == IP_PROTO_UDP) {
        val udpLength = ((buffer[transportOffset + 4].toInt() and 0xFF) shl 8) or (buffer[transportOffset + 5].toInt() and 0xFF)
        val payloadOffset = transportOffset + 8
        val payloadLength = udpLength - 8
        if (payloadLength > 0 && length >= payloadOffset + payloadLength) {
          payload = buffer.copyOfRange(payloadOffset, payloadOffset + payloadLength)
        }
      } else if (protocol == 6) { // TCP
        val dataOffset = ((buffer[transportOffset + 12].toInt() shr 4) and 0x0F) * 4
        val payloadOffset = transportOffset + dataOffset
        val payloadLength = totalLength - ihl - dataOffset
        if (payloadLength > 0 && length >= payloadOffset + payloadLength) {
          payload = buffer.copyOfRange(payloadOffset, payloadOffset + payloadLength)
        }
      }

      return IpPacket(
        version = version,
        ihl = ihl,
        totalLength = totalLength,
        protocol = protocol,
        srcAddress = srcAddress,
        dstAddress = dstAddress,
        srcPort = srcPort,
        dstPort = dstPort,
        payload = payload,
        rawHeader = buffer.copyOfRange(0, ihl)
      )
    } else if (version == 6) {
      if (length < 40) return null // Minimum IPv6 header size.

      val payloadLength = ((buffer[4].toInt() and 0xFF) shl 8) or (buffer[5].toInt() and 0xFF)
      val nextHeader = buffer[6].toInt() and 0xFF
      
      val srcAddress = buffer.copyOfRange(8, 24)
      val dstAddress = buffer.copyOfRange(24, 40)

      // For UDP/TCP, parse the header
      val transportOffset = 40
      if (length < transportOffset + 8) return null

      val srcPort = ((buffer[transportOffset].toInt() and 0xFF) shl 8) or (buffer[transportOffset + 1].toInt() and 0xFF)
      val dstPort = ((buffer[transportOffset + 2].toInt() and 0xFF) shl 8) or (buffer[transportOffset + 3].toInt() and 0xFF)
      
      var payload = ByteArray(0)
      if (nextHeader == IP_PROTO_UDP) {
        val udpLength = ((buffer[transportOffset + 4].toInt() and 0xFF) shl 8) or (buffer[transportOffset + 5].toInt() and 0xFF)
        val payloadOffset = transportOffset + 8
        val udpPayloadLength = udpLength - 8
        if (udpPayloadLength > 0 && length >= payloadOffset + udpPayloadLength) {
          payload = buffer.copyOfRange(payloadOffset, payloadOffset + udpPayloadLength)
        }
      } else if (nextHeader == 6) { // TCP
        if (length >= transportOffset + 20) {
          val dataOffset = ((buffer[transportOffset + 12].toInt() shr 4) and 0x0F) * 4
          val payloadOffset = transportOffset + dataOffset
          val tcpPayloadLength = payloadLength - dataOffset
          if (tcpPayloadLength > 0 && length >= payloadOffset + tcpPayloadLength) {
            payload = buffer.copyOfRange(payloadOffset, payloadOffset + tcpPayloadLength)
          }
        }
      }

      return IpPacket(
        version = version,
        ihl = 40,
        totalLength = 40 + payloadLength,
        protocol = nextHeader,
        srcAddress = srcAddress,
        dstAddress = dstAddress,
        srcPort = srcPort,
        dstPort = dstPort,
        payload = payload,
        rawHeader = buffer.copyOfRange(0, 40)
      )
    }

    return null
  }

  /**
   * Build a response IP/UDP packet wrapping the DNS response.
   *
   * Swaps source/destination addresses and ports from the original query
   * packet, recalculates lengths, and assembles the packet.
   *
   * @param query    The original query IP packet.
   * @param response DNS response payload.
   * @return Complete IP/UDP packet ready to write to the TUN interface.
   */
  private fun buildResponseIpPacket(query: IpPacket, response: ByteArray): ByteArray {
    val udpLength = 8 + response.size
    val ipTotalLength = 20 + udpLength

    val packet = ByteBuffer.allocate(ipTotalLength)

    // --- IP Header (20 bytes, no options) ---
    packet.put((0x45).toByte())  // Version=4, IHL=5
    packet.put((0).toByte())     // DSCP/ECN
    packet.putShort(ipTotalLength.toShort())  // Total length
    packet.putShort(0)           // Identification
    packet.putShort(0x4000.toShort()) // Flags: Don't Fragment
    packet.put(64)               // TTL
    packet.put(IP_PROTO_UDP.toByte())  // Protocol: UDP
    packet.putShort(0)           // Header checksum (0 = let kernel calculate)
    // Swap src/dst addresses.
    packet.put(query.dstAddress)
    packet.put(query.srcAddress)

    // --- UDP Header (8 bytes) ---
    packet.putShort(query.dstPort.toShort())  // Source port = original dst port
    packet.putShort(query.srcPort.toShort())  // Dest port = original src port
    packet.putShort(udpLength.toShort())      // UDP length
    packet.putShort(0)                        // UDP checksum (0 = disabled)

    // --- DNS Payload ---
    packet.put(response)

    return packet.array()
  }

  /**
   * Build a TCP RST (Reset) packet to terminate an intercepted TCP connection.
   *
   * @param query The original SYN or data TCP packet.
   * @return Complete IP/TCP packet with RST flag set.
   */
  private fun buildTcpRstPacket(query: IpPacket): ByteArray {
    val ipTotalLength = 20 + 20 // IP header + TCP header (no options)
    val packet = ByteBuffer.allocate(ipTotalLength)

    // --- IP Header ---
    packet.put(0x45.toByte())
    packet.put(0.toByte())
    packet.putShort(ipTotalLength.toShort())
    packet.putShort(0)
    packet.putShort(0x4000.toShort())
    packet.put(64)
    packet.put(6.toByte()) // Protocol: TCP
    packet.putShort(0)
    packet.put(query.dstAddress)
    packet.put(query.srcAddress)

    // --- TCP Header ---
    packet.putShort(query.dstPort.toShort())
    packet.putShort(query.srcPort.toShort())
    packet.putInt(0) // Sequence number (0 for RST if no state tracked)
    packet.putInt(0) // Ack number
    packet.putShort(0x5014.toShort()) // Data offset=5, Flags=RST/ACK
    packet.putShort(0) // Window size
    packet.putShort(0) // Checksum
    packet.putShort(0) // Urgent pointer

    return packet.array()
  }

  /**
   * Build a response IPv6/UDP packet wrapping the DNS response.
   *
   * @param query    The original query IPv6 packet.
   * @param response DNS response payload.
   * @return Complete IPv6/UDP packet.
   */
  private fun buildResponseIp6Packet(query: IpPacket, response: ByteArray): ByteArray {
    val udpLength = 8 + response.size
    val ipPayloadLength = udpLength
    val ipTotalLength = 40 + udpLength

    val packet = ByteBuffer.allocate(ipTotalLength)

    // --- IPv6 Header (40 bytes) ---
    packet.putInt(0x60000000) // Version=6, Traffic Class=0, Flow Label=0
    packet.putShort(ipPayloadLength.toShort()) // Payload length
    packet.put(IP_PROTO_UDP.toByte()) // Next Header: UDP
    packet.put(64.toByte()) // Hop Limit

    // Swap src/dst addresses.
    packet.put(query.dstAddress)
    packet.put(query.srcAddress)

    // --- UDP Header (8 bytes) ---
    packet.putShort(query.dstPort.toShort())
    packet.putShort(query.srcPort.toShort())
    packet.putShort(udpLength.toShort())
    packet.putShort(0) // Checksum (0 = disabled)

    // --- DNS Payload ---
    packet.put(response)

    return packet.array()
  }

  // -----------------------------------------------------------------------
  // VPN stop
  // -----------------------------------------------------------------------

  /**
   * Stop the VPN and clean up all resources.
   */
  fun stopVpn() {
    if (!isRunning.getAndSet(false)) return

    Log.i(TAG, "Stopping VPN service")

    // Interrupt the reader thread.
    readerThread?.interrupt()
    readerThread = null
    writerThread?.interrupt()
    writerThread = null

    // Close I/O streams.
    try { inputStreamRef.getAndSet(null)?.close() } catch (_: Exception) {}
    try { outputStreamRef.getAndSet(null)?.close() } catch (_: Exception) {}

    // Close the VPN interface.
    try { vpnInterface?.close() } catch (_: Exception) {}
    vpnInterface = null

    // Close the forwarding socket.
    try { forwardSocket?.close() } catch (_: Exception) {}
    forwardSocket = null

    // Shut down the DNS proxy.
    dnsProxy.shutdown()

    // Unregister the running instance.
    runningInstance = null

    // Stop the foreground service.
    stopForeground(STOP_FOREGROUND_REMOVE)
    stopSelf()

    VpnWidget.updateAllWidgets(this)
    Log.i(TAG, "VPN service stopped")
  }

  /**
   * Check if the VPN is currently active.
   */
  fun isActive(): Boolean = isRunning.get()

  /**
   * Get the current DNS proxy statistics.
   */
  fun getStats(): DnsProxy.Stats = dnsProxy.getStats()

  /**
   * Update the VPN configuration at runtime.
   */
  fun updateConfig(configJson: String) {
    val config = parseConfig(configJson)
    
    // Update DNS proxy settings
    dnsProxy.updateDnsServers(config.dnsServers)
    dnsProxy.setEncryptionType(config.encryption)
    
    if (config.blocklistRules.isNotEmpty()) {
      dnsProxy.blocklist.setRules(config.blocklistRules)
    }
    
    Log.i(TAG, "VPN configuration updated via hot-reload")
  }

  /**
   * Get the domain blocklist for direct manipulation.
   */
  fun getBlocklist(): DomainBlocklist = dnsProxy.blocklist

  /**
   * Dynamically update the blocklist filter rules.
   */
  fun updateFilterRules(rules: List<String>) {
    dnsProxy.blocklist.setRules(rules)
    Log.i(TAG, "Filter rules updated (hot-reload)")
  }

  // -----------------------------------------------------------------------
  // Configuration parsing
  // -----------------------------------------------------------------------

  /**
   * Parsed VPN configuration data.
   */
  data class VpnConfigData(
    val dnsServers: List<String> = listOf("1.1.1.1", "1.0.0.1"),
    val allowedApps: List<String> = emptyList(),
    val disallowedApps: List<String> = emptyList(),
    val blocklistRules: List<String> = emptyList(),
    val encryption: String = "none"
  )

  /**
   * Parse a JSON configuration string into a [VpnConfigData] object.
   *
   * This is a lightweight parser that handles the expected JSON format
   * without pulling in a full JSON library.
   *
   * @param json JSON string with VPN configuration.
   * @return Parsed configuration.
   */
  private fun parseConfig(json: String): VpnConfigData {
    if (json.isEmpty()) return VpnConfigData()

    try {
      val config = org.json.JSONObject(json)
      val dnsServers = config.optJSONArray("dnsServers")?.let { arr ->
        (0 until arr.length()).map { arr.getString(it) }
      } ?: listOf("1.1.1.1", "1.0.0.1")

      val allowedApps = config.optJSONArray("allowedApps")?.let { arr ->
        (0 until arr.length()).map { arr.getString(it) }
      } ?: emptyList()

      val disallowedApps = config.optJSONArray("disallowedApps")?.let { arr ->
        (0 until arr.length()).map { arr.getString(it) }
      } ?: emptyList()

      val blocklistRules = config.optJSONArray("blocklistRules")?.let { arr ->
        (0 until arr.length()).map { arr.getString(it) }
      } ?: emptyList()
      
      val encryption = config.optString("encryption", "none")

      return VpnConfigData(
        dnsServers = dnsServers,
        allowedApps = allowedApps,
        disallowedApps = disallowedApps,
        blocklistRules = blocklistRules,
        encryption = encryption
      )
    } catch (e: Exception) {
      Log.e(TAG, "Failed to parse VPN config JSON", e)
      return VpnConfigData()
    }
  }

  // -----------------------------------------------------------------------
  // Notification
  // -----------------------------------------------------------------------

  /**
   * Create the notification channel for Android O+.
   */
  private fun createNotificationChannel() {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      val channel = NotificationChannel(
        CHANNEL_ID,
        "AirShield VPN",
        NotificationManager.IMPORTANCE_LOW
      ).apply {
        description = "AirShield is protecting your DNS queries"
        setShowBadge(false)
        lockscreenVisibility = Notification.VISIBILITY_PRIVATE
      }

      val notificationManager = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
      notificationManager.createNotificationChannel(channel)
    }
  }

  /**
   * Build the foreground service notification.
   *
   * @return A [Notification] to display while the VPN is active.
   */
  private fun buildNotification(): Notification {
    val stopIntent = Intent(this, VpnLocalService::class.java).apply {
      action = ACTION_STOP
    }

    val pendingIntent = PendingIntent.getService(
      this,
      0,
      stopIntent,
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    )

    // Try to get the app's launch intent to open the app when tapping the notification.
    val launchIntent = packageManager.getLaunchIntentForPackage(packageName)
    val contentIntent = launchIntent?.let {
      PendingIntent.getActivity(
        this,
        0,
        it,
        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
      )
    }

    val builder = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      Notification.Builder(this, CHANNEL_ID)
    } else {
      @Suppress("DEPRECATION")
      Notification.Builder(this)
    }

    return builder
      .setContentTitle("AirShield Protection Active")
      .setContentText("Your device is protected from trackers and ads.")
      .setSmallIcon(android.R.drawable.ic_lock_idle_lock)
      .setContentIntent(contentIntent)
      .addAction(
        android.R.drawable.ic_menu_close_clear_cancel,
        "Stop Protection",
        pendingIntent
      )
      .setOngoing(true)
      .setCategory(Notification.CATEGORY_SERVICE)
      .build()
  }
}
