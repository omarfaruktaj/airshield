package expo.modules.vpnlocal

import android.app.Activity
import android.content.Intent
import android.net.VpnService
import android.os.Handler
import android.os.Looper
import android.util.Log
import expo.modules.kotlin.Promise
import expo.modules.kotlin.events.OnActivityResultPayload
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import org.json.JSONArray
import org.json.JSONObject

/**
 * Expo Module that provides the JavaScript API for the local VPN.
 *
 * This module bridges the React Native / Expo JS layer to the native
 * Android [VpnLocalService] and [DnsProxy]. Each method exposed to JS
 * is annotated with `AsyncFunction` and returns a Promise.
 *
 * ## Events emitted to JavaScript
 * - `statsUpdate`    — Emitted periodically with [DnsProxy.Stats] data.
 * - `vpnStateChanged` — Emitted when the VPN connects or disconnects.
 * - `error`          — Emitted when an unrecoverable error occurs.
 *
 * ## Usage in JS
 * ```ts
 * import VpnLocal from 'expo-vpn-local';
 * await VpnLocal.startVpn({ dnsServers: ['1.1.1.1'], blocklistRules: ['*.ad.com'], enableDoh: true });
 * ```
 */
class VpnLocalModule : Module() {

  companion object {
    private const val TAG = "VpnLocalModule"

    /** Request code for the Android VPN permission dialog. */
    private const val VPN_PERMISSION_REQUEST_CODE = 1001

    /** Interval in milliseconds between stats update events. */
    private const val STATS_UPDATE_INTERVAL_MS = 1000L

    /**
     * Singleton reference to the module instance.
     * Used by [VpnLocalService] to notify the module of blocked requests.
     */
    @Volatile
    var runningInstance: VpnLocalModule? = null
      private set
  }

  // -----------------------------------------------------------------------
  // Instance state
  // -----------------------------------------------------------------------

  /** Handler for scheduling periodic stats updates on the main thread. */
  private val mainHandler = Handler(Looper.getMainLooper())

  /** Runnable that periodically emits stats events to JS. */
  private var statsRunnable: Runnable? = null

  /** Pending promise for VPN permission request, if any. */
  private var permissionPromise: Promise? = null

  // -----------------------------------------------------------------------
  // Module definition
  // -----------------------------------------------------------------------

  /**
   * Defines the Expo module: name, events, and exported async functions.
   */
  override fun definition() = ModuleDefinition {

    // Module name — must match the name used in requireNativeModule('VpnLocal').
    Name("VpnLocal")

    // Events that can be emitted to JavaScript.
    Events("statsUpdate", "vpnStateChanged", "error", "blockedRequest")

    OnCreate {
      runningInstance = this@VpnLocalModule
    }

    // -------------------------------------------------------------------
    // startVpn(config: VpnConfig): Promise<void>
    // -------------------------------------------------------------------
    AsyncFunction("startVpn") { config: HashMap<String, Any>, promise: Promise ->
      try {
        Log.d(TAG, "startVpn called")

        val activity = appContext.currentActivity
        if (activity == null) {
          promise.reject("NO_ACTIVITY", "Cannot start VPN: no current Activity", null)
          return@AsyncFunction
        }

        // Check if VPN is already running.
        if (VpnLocalService.runningInstance != null) {
          promise.reject("VPN_ALREADY_RUNNING", "VPN is already running. Stop it first.", null)
          return@AsyncFunction
        }

        // Prepare the VPN service — this may launch the system permission dialog.
        val vpnIntent = VpnService.prepare(activity)
        if (vpnIntent != null) {
          // VPN permission not yet granted. We need to launch the intent.
          // For now, reject and instruct the user to call requestVpnPermission first.
          promise.reject("VPN_PERMISSION_REQUIRED", "VPN permission not granted. Call requestVpnPermission() first.", null)
          return@AsyncFunction
        }

        // Permission already granted — start the VPN.
        startVpnWithConfig(activity, config)
        startStatsUpdates()
        emitVpnStateChanged("connected")
        promise.resolve(null)
      } catch (e: Exception) {
        Log.e(TAG, "startVpn failed", e)
        promise.reject("VPN_START_ERROR", e.message ?: "Unknown error starting VPN", e)
      }
    }

    // -------------------------------------------------------------------
    // stopVpn(): Promise<void>
    // -------------------------------------------------------------------
    AsyncFunction("stopVpn") { promise: Promise ->
      try {
        Log.d(TAG, "stopVpn called")
        stopStatsUpdates()
        VpnLocalService.runningInstance?.stopVpn()
        emitVpnStateChanged("disconnected")
        promise.resolve(null)
      } catch (e: Exception) {
        Log.e(TAG, "stopVpn failed", e)
        promise.reject("VPN_STOP_ERROR", e.message ?: "Unknown error stopping VPN", e)
      }
    }

    // -------------------------------------------------------------------
    // getStats(): Promise<VpnStats>
    // -------------------------------------------------------------------
    AsyncFunction("getStats") { promise: Promise ->
      try {
        val service = VpnLocalService.runningInstance
        if (service == null) {
          // Return zeroed stats when VPN is not running.
          promise.resolve(zeroStatsMap())
          return@AsyncFunction
        }

        val stats = service.getStats()
        promise.resolve(statsToMap(stats))
      } catch (e: Exception) {
        Log.e(TAG, "getStats failed", e)
        promise.reject("VPN_STATS_ERROR", e.message ?: "Unknown error getting stats", e)
      }
    }

    // -------------------------------------------------------------------
    // isVpnActive(): Promise<boolean>
    // -------------------------------------------------------------------
    AsyncFunction("isVpnActive") { promise: Promise ->
      try {
        val active = VpnLocalService.runningInstance?.isActive() ?: false
        promise.resolve(active)
      } catch (e: Exception) {
        Log.e(TAG, "isVpnActive failed", e)
        promise.resolve(false)
      }
    }

    // -------------------------------------------------------------------
    // getState(): Promise<string>
    // -------------------------------------------------------------------
    AsyncFunction("getState") { promise: Promise ->
      try {
        val state = if (VpnLocalService.runningInstance != null) "connected" else "disconnected"
        promise.resolve(state)
      } catch (e: Exception) {
        Log.e(TAG, "getState failed", e)
        promise.resolve("disconnected")
      }
    }

    // -------------------------------------------------------------------
    // requestVpnPermission(): Promise<boolean>
    // -------------------------------------------------------------------
    AsyncFunction("requestVpnPermission") { promise: Promise ->
      try {
        Log.d(TAG, "requestVpnPermission called")

        val activity = appContext.currentActivity
        if (activity == null) {
          promise.reject("NO_ACTIVITY", "Cannot request VPN permission: no current Activity", null)
          return@AsyncFunction
        }

        val vpnIntent = VpnService.prepare(activity)
        if (vpnIntent == null) {
          // Permission already granted.
          promise.resolve(true)
          return@AsyncFunction
        }

        // Store the promise and launch the permission intent.
        permissionPromise = promise
        try {
          activity.startActivityForResult(vpnIntent, VPN_PERMISSION_REQUEST_CODE)
        } catch (e: Exception) {
          permissionPromise = null
          promise.reject("VPN_PERMISSION_ERROR", "Failed to launch VPN permission dialog: ${e.message}", e)
        }
      } catch (e: Exception) {
        Log.e(TAG, "requestVpnPermission failed", e)
        promise.reject("VPN_PERMISSION_ERROR", e.message ?: "Unknown error requesting VPN permission", e)
      }
    }

    // -------------------------------------------------------------------
    // updateFilterRules(rules: string[]): Promise<void>
    // -------------------------------------------------------------------
    AsyncFunction("updateFilterRules") { rules: ArrayList<String>, promise: Promise ->
      try {
        Log.d(TAG, "updateFilterRules called with ${rules.size} rules")
        val service = VpnLocalService.runningInstance
        if (service == null) {
          promise.reject("VPN_NOT_RUNNING", "VPN is not running. Start it first.", null)
          return@AsyncFunction
        }
        service.updateFilterRules(rules.toList())
        promise.resolve(null)
      } catch (e: Exception) {
        Log.e(TAG, "updateFilterRules failed", e)
        promise.reject("VPN_UPDATE_RULES_ERROR", e.message ?: "Unknown error updating filter rules", e)
      }
    }

    // -------------------------------------------------------------------
    // updateConfig(config: VpnConfig): Promise<void>
    // -------------------------------------------------------------------
    AsyncFunction("updateConfig") { config: HashMap<String, Any>, promise: Promise ->
      try {
        Log.d(TAG, "updateConfig called")
        val service = VpnLocalService.runningInstance
        if (service == null) {
          promise.reject("VPN_NOT_RUNNING", "VPN is not running. Start it first.", null)
          return@AsyncFunction
        }
        
        val configJson = mapToJson(config)
        service.updateConfig(configJson)
        promise.resolve(null)
      } catch (e: Exception) {
        Log.e(TAG, "updateConfig failed", e)
        promise.reject("VPN_UPDATE_CONFIG_ERROR", e.message ?: "Unknown error updating config", e)
      }
    }

    // -------------------------------------------------------------------
    // getInstalledApps(): Promise<InstalledApp[]>
    // -------------------------------------------------------------------
    AsyncFunction("getInstalledApps") { promise: Promise ->
      try {
        val context = appContext.reactContext ?: appContext.currentActivity
        if (context == null) {
          promise.reject("NO_ACTIVITY", "Cannot get installed apps: no current Activity or React context", null)
          return@AsyncFunction
        }

        val pm = context.packageManager
        val apps = pm.getInstalledApplications(0)
        val result = mutableListOf<HashMap<String, String>>()

        for (appInfo in apps) {
          // Skip system apps without a launch intent.
          val launchIntent = pm.getLaunchIntentForPackage(appInfo.packageName)
          if (launchIntent == null) continue

          val entry = HashMap<String, String>()
          entry["bundleId"] = appInfo.packageName
          entry["appName"] = appInfo.loadLabel(pm).toString()
          // Icons are not returned as base64 for performance reasons.
          // The JS layer can load icons separately if needed.
          result.add(entry)
        }

        promise.resolve(result)
      } catch (e: Exception) {
        Log.e(TAG, "getInstalledApps failed", e)
        promise.reject("GET_APPS_ERROR", e.message ?: "Unknown error getting installed apps", e)
      }
    }

    // -------------------------------------------------------------------
    // Activity result handler for VPN permission dialog
    // -------------------------------------------------------------------
    OnActivityResult { _, payload: OnActivityResultPayload ->
      if (payload.requestCode == VPN_PERMISSION_REQUEST_CODE) {
        val granted = payload.resultCode == Activity.RESULT_OK
        Log.d(TAG, "VPN permission result: granted=$granted")
        permissionPromise?.resolve(granted)
        permissionPromise = null
      }
    }

    // -------------------------------------------------------------------
    // Clean up on module destruction
    // -------------------------------------------------------------------
    OnDestroy {
      runningInstance = null
      stopStatsUpdates()
    }
  }

  /**
   * Called by [VpnLocalService] when a request is blocked.
   * Emits a `blockedRequest` event to JavaScript.
   *
   * @param domain The domain name that was blocked.
   * @param appBundleId The bundle ID (package name) of the application.
   */
  fun onBlockedRequest(domain: String, appBundleId: String) {
    val data = HashMap<String, String>()
    data["domain"] = domain
    data["appBundleId"] = appBundleId
    data["timestamp"] = System.currentTimeMillis().toString()
    sendEvent("blockedRequest", data)
  }

  // -----------------------------------------------------------------------
  // Helper methods
  // -----------------------------------------------------------------------

  /**
   * Start the VPN service with the given configuration.
   *
   * Serializes the config map to JSON and passes it to the service
   * via an intent extra.
   *
   * @param activity The current activity (required for foreground service start).
   * @param config   Configuration map from JavaScript.
   */
  private fun startVpnWithConfig(activity: Activity, config: HashMap<String, Any>) {
    val configJson = mapToJson(config)

    val intent = Intent(activity, VpnLocalService::class.java).apply {
      putExtra(VpnLocalService.EXTRA_CONFIG, configJson)
    }

    if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.O) {
      activity.startForegroundService(intent)
    } else {
      activity.startService(intent)
    }
  }

  /**
   * Convert a map (from JS) to a JSON string for passing to the VPN service.
   */
  private fun mapToJson(map: HashMap<String, Any>): String {
    val json = JSONObject()
    for ((key, value) in map) {
      when (value) {
        is ArrayList<*> -> {
          val arr = JSONArray()
          for (item in value) {
            arr.put(item.toString())
          }
          json.put(key, arr)
        }
        is Boolean -> json.put(key, value)
        is Number -> json.put(key, value)
        is String -> json.put(key, value)
        else -> json.put(key, value.toString())
      }
    }
    return json.toString()
  }

  /**
   * Start periodic stats updates emitted as events to JavaScript.
   */
  private fun startStatsUpdates() {
    stopStatsUpdates() // Clear any existing timer.

    statsRunnable = object : Runnable {
      override fun run() {
        try {
          val service = VpnLocalService.runningInstance
          if (service != null && service.isActive()) {
            val stats = service.getStats()
            sendEvent("statsUpdate", statsToMap(stats))
          }
        } catch (e: Exception) {
          Log.e(TAG, "Error emitting stats update", e)
        }

        mainHandler.postDelayed(this, STATS_UPDATE_INTERVAL_MS)
      }
    }

    mainHandler.post(statsRunnable!!)
  }

  /**
   * Stop periodic stats updates.
   */
  private fun stopStatsUpdates() {
    statsRunnable?.let { mainHandler.removeCallbacks(it) }
    statsRunnable = null
  }

  /**
   * Emit a `vpnStateChanged` event to JavaScript.
   *
   * @param state The new VPN state: "connected", "disconnected", or "reconnecting".
   */
  private fun emitVpnStateChanged(state: String) {
    val data = HashMap<String, String>()
    data["state"] = state
    sendEvent("vpnStateChanged", data)
  }

  /**
   * Convert [DnsProxy.Stats] to a map for the JS bridge.
   */
  private fun statsToMap(stats: DnsProxy.Stats): HashMap<String, Any> {
    val map = HashMap<String, Any>()
    map["blockedCount"] = stats.blockedCount
    map["totalRequests"] = stats.totalRequests
    map["bytesSaved"] = stats.bytesSaved
    map["activeConnections"] = stats.activeConnections
    map["blockedPerSecond"] = stats.blockedPerSecond
    return map
  }

  /**
   * Return a zeroed stats map for when the VPN is not running.
   */
  private fun zeroStatsMap(): HashMap<String, Any> {
    val map = HashMap<String, Any>()
    map["blockedCount"] = 0L
    map["totalRequests"] = 0L
    map["bytesSaved"] = 0L
    map["activeConnections"] = 0
    map["blockedPerSecond"] = 0.0
    return map
  }
}
