import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { logger } from '@/infrastructure/monitoring/Logger';

// Set up notification handler for foreground processing
Notifications.setNotificationHandler({
  handleNotification: async (): Promise<Notifications.NotificationBehavior> => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

/**
 * Service for handling local Smart Notifications.
 */
export class NotificationService {
  private static instance: NotificationService;
  private hasPermissions = false;

  private constructor() {
    this.init();
  }

  public static getInstance(): NotificationService {
    if (!NotificationService.instance) {
      NotificationService.instance = new NotificationService();
    }
    return NotificationService.instance;
  }

  private async init() {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('vpn_alerts', {
        name: 'VPN Alerts',
        importance: Notifications.AndroidImportance.HIGH,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: '#FF231F7C',
      });
    }

    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;

    if (existingStatus !== 'granted') {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }

    this.hasPermissions = finalStatus === 'granted';
    if (!this.hasPermissions) {
      logger.warn('NotificationService', 'Push notification permissions denied');
    }
  }

  /**
   * Send a notification when the VPN disconnects unexpectedly.
   */
  public async sendVpnDisconnectAlert() {
    if (!this.hasPermissions) return;

    try {
      await Notifications.scheduleNotificationAsync({
        content: {
          title: 'VPN Disconnected',
          body: 'AirShield protection has been disabled. Your connection is no longer secure.',
          sound: true,
          data: { type: 'vpn_disconnect' },
        },
        trigger: null, // Send immediately
      });
    } catch (error) {
      logger.error('NotificationService', 'Failed to send VPN disconnect alert', error);
    }
  }

  /**
   * Send a notification when a high blocking rate is detected.
   */
  public async sendHighBlockingRateAlert(rate: number, count: number) {
    if (!this.hasPermissions) return;

    try {
      await Notifications.scheduleNotificationAsync({
        content: {
          title: 'High Blocking Rate Detected',
          body: `AirShield has blocked ${count} requests recently (blocking rate: ${rate.toFixed(0)}%).`,
          sound: true,
          data: { type: 'high_blocking_rate', rate, count },
        },
        trigger: null,
      });
    } catch (error) {
      logger.error('NotificationService', 'Failed to send high blocking rate alert', error);
    }
  }

  /**
   * Send a notification when suspicious traffic is detected.
   */
  public async sendSuspiciousTrafficAlert(domain: string) {
    if (!this.hasPermissions) return;

    try {
      await Notifications.scheduleNotificationAsync({
        content: {
          title: 'Suspicious Traffic Blocked',
          body: `AirShield blocked a connection to a potentially harmful domain: ${domain}`,
          sound: true,
          data: { type: 'suspicious_traffic', domain },
        },
        trigger: null,
      });
    } catch (error) {
      logger.error('NotificationService', 'Failed to send suspicious traffic alert', error);
    }
  }
}
