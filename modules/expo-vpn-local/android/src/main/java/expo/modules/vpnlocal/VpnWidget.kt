package expo.modules.vpnlocal

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.util.Log
import android.widget.RemoteViews

/**
 * Android Home Screen Widget for AirShield.
 *
 * Displays the current VPN status and provides a quick toggle button.
 * Updates are triggered via [AppWidgetManager] when the VPN state changes.
 */
class VpnWidget : AppWidgetProvider() {

    companion object {
        private const val TAG = "VpnWidget"
        const val ACTION_WIDGET_TOGGLE = "expo.modules.vpnlocal.ACTION_WIDGET_TOGGLE"

        /**
         * Update all instances of the widget.
         */
        fun updateAllWidgets(context: Context) {
            val appWidgetManager = AppWidgetManager.getInstance(context)
            val componentName = ComponentName(context, VpnWidget::class.java)
            val appWidgetIds = appWidgetManager.getAppWidgetIds(componentName)
            
            val intent = Intent(context, VpnWidget::class.java).apply {
                action = AppWidgetManager.ACTION_APPWIDGET_UPDATE
                putExtra(AppWidgetManager.EXTRA_APPWIDGET_IDS, appWidgetIds)
            }
            context.sendBroadcast(intent)
        }
    }

    override fun onUpdate(context: Context, appWidgetManager: AppWidgetManager, appWidgetIds: IntArray) {
        for (appWidgetId in appWidgetIds) {
            updateWidget(context, appWidgetManager, appWidgetId)
        }
    }

    override fun onReceive(context: Context, intent: Intent) {
        super.onReceive(context, intent)
        
        if (intent.action == ACTION_WIDGET_TOGGLE) {
            handleToggle(context)
        }
    }

    private fun updateWidget(context: Context, appWidgetManager: AppWidgetManager, appWidgetId: Int) {
        val views = RemoteViews(context.packageName, R.layout.vpn_widget)
        
        val isRunning = VpnLocalService.runningInstance != null && VpnLocalService.runningInstance?.isActive() == true
        val stats = VpnLocalService.runningInstance?.getStats()
        
        // Update Status Text and Color
        if (isRunning) {
            views.setTextViewText(R.id.widget_status_text, "Protected")
            views.setTextColor(R.id.widget_status_text, Color.parseColor("#10b981")) // emerald
            views.setTextViewText(R.id.widget_toggle_button, "STOP")
            views.setImageViewResource(R.id.widget_shield_icon, android.R.drawable.ic_lock_idle_lock)
            
            val blockedCount = stats?.blockedCount ?: 0
            views.setTextViewText(R.id.widget_stats_text, "$blockedCount requests blocked")
        } else {
            views.setTextViewText(R.id.widget_status_text, "Unprotected")
            views.setTextColor(R.id.widget_status_text, Color.parseColor("#EF4444")) // rose/red
            views.setTextViewText(R.id.widget_toggle_button, "START")
            views.setImageViewResource(R.id.widget_shield_icon, android.R.drawable.ic_lock_lock)
            views.setTextViewText(R.id.widget_stats_text, "Tap to protect")
        }

        // Set up toggle button intent
        val toggleIntent = Intent(context, VpnWidget::class.java).apply {
            action = ACTION_WIDGET_TOGGLE
        }
        val pendingIntent = PendingIntent.getBroadcast(
            context, 0, toggleIntent, 
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
        views.setOnClickPendingIntent(R.id.widget_toggle_button, pendingIntent)

        // Set up click intent for the whole widget to open the app
        val launchIntent = context.packageManager.getLaunchIntentForPackage(context.packageName)
        if (launchIntent != null) {
            val appPendingIntent = PendingIntent.getActivity(
                context, 0, launchIntent,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )
            views.setOnClickPendingIntent(R.id.widget_shield_icon, appPendingIntent)
        }

        appWidgetManager.updateAppWidget(appWidgetId, views)
    }

    private fun handleToggle(context: Context) {
        val isRunning = VpnLocalService.runningInstance != null && VpnLocalService.runningInstance?.isActive() == true
        
        if (isRunning) {
            // Stop VPN
            val stopIntent = Intent(context, VpnLocalService::class.java).apply {
                action = VpnLocalService.ACTION_STOP
            }
            context.startService(stopIntent)
        } else {
            // Start VPN with last known config
            val startIntent = Intent(context, VpnLocalService::class.java).apply {
                action = VpnLocalService.ACTION_START_LAST
            }
            
            if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.O) {
                context.startForegroundService(startIntent)
            } else {
                context.startService(startIntent)
            }
        }
    }
}
