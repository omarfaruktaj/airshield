/**
 * useSettings - Hook wrapping useSettingsStore with TanStack Query
 * for remote data sync and computed values.
 */

import { useEffect, useCallback } from 'react';
import { useSettingsStore } from '@/presentation/view-models/useSettingsStore';
import type {
  ThemeMode,
  DnsEncryptionMode,
  BlocklistUpdateFrequency,
  AccentColor,
} from '@/presentation/view-models/useSettingsStore';

export interface UseSettingsReturn {
  // State
  autoStart: boolean;
  dnsEncryption: DnsEncryptionMode;
  defaultDnsProvider: string;
  scheduleEnabled: boolean;
  batteryOptimization: boolean;
  blocklistUpdateFrequency: BlocklistUpdateFrequency;
  blocklistAutoUpdate: boolean;
  notificationsVpnStatus: boolean;
  notificationsHighBlockingRate: boolean;
  notificationsSuspiciousTraffic: boolean;
  theme: ThemeMode;
  accentColor: AccentColor;
  language: string;
  isLoaded: boolean;

  // Actions
  setTheme: (theme: ThemeMode) => void;
  setLanguage: (language: string) => void;
  setDnsEncryption: (mode: DnsEncryptionMode) => void;
  setDefaultDnsProvider: (provider: string) => void;
  toggleAutoStart: () => void;
  toggleDnsEncryption: () => void;
  toggleScheduleEnabled: () => void;
  toggleBatteryOptimization: () => void;
  toggleBlocklistAutoUpdate: () => void;
  toggleNotificationsVpnStatus: () => void;
  toggleNotificationsHighBlockingRate: () => void;
  toggleNotificationsSuspiciousTraffic: () => void;
  setBlocklistUpdateFrequency: (freq: BlocklistUpdateFrequency) => void;
  setAccentColor: (color: AccentColor) => void;
  resetAllSettings: () => void;
}

export function useSettings(): UseSettingsReturn {
  const store = useSettingsStore();

  // Load settings on mount
  useEffect(() => {
    if (!store.isLoaded) {
      store.loadSettings();
    }
  }, [store.isLoaded]);

  return {
    autoStart: store.autoStart,
    dnsEncryption: store.dnsEncryption,
    defaultDnsProvider: store.defaultDnsProvider,
    scheduleEnabled: store.scheduleEnabled,
    batteryOptimization: store.batteryOptimization,
    blocklistUpdateFrequency: store.blocklistUpdateFrequency,
    blocklistAutoUpdate: store.blocklistAutoUpdate,
    notificationsVpnStatus: store.notificationsVpnStatus,
    notificationsHighBlockingRate: store.notificationsHighBlockingRate,
    notificationsSuspiciousTraffic: store.notificationsSuspiciousTraffic,
    theme: store.theme,
    accentColor: store.accentColor,
    language: store.language,
    isLoaded: store.isLoaded,

    setTheme: store.setTheme,
    setLanguage: store.setLanguage,
    setDnsEncryption: store.setDnsEncryption,
    setDefaultDnsProvider: store.setDefaultDnsProvider,
    toggleAutoStart: store.toggleAutoStart,
    toggleDnsEncryption: store.toggleDnsEncryption,
    toggleScheduleEnabled: store.toggleScheduleEnabled,
    toggleBatteryOptimization: store.toggleBatteryOptimization,
    toggleBlocklistAutoUpdate: store.toggleBlocklistAutoUpdate,
    toggleNotificationsVpnStatus: store.toggleNotificationsVpnStatus,
    toggleNotificationsHighBlockingRate: store.toggleNotificationsHighBlockingRate,
    toggleNotificationsSuspiciousTraffic: store.toggleNotificationsSuspiciousTraffic,
    setBlocklistUpdateFrequency: store.setBlocklistUpdateFrequency,
    setAccentColor: store.setAccentColor,
    resetAllSettings: store.resetAllSettings,
  };
}
