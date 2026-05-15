/**
 * useSettingsStore - Zustand store for settings state management.
 *
 * Persists all settings to MMKV for cross-session retention.
 * Provides actions for toggling and updating individual settings.
 */

import { create } from 'zustand';
import { DnsEncryption } from '@/domain/types/enums';
import { StorageKeys } from '@/shared/constants/AppConstants';
import { mmkvStorage as settingsStorage } from '@/data/local/MmkvStorage';

// ── Storage ──────────────────────────────────────────────────────────

// ── Types ────────────────────────────────────────────────────────────

export type ThemeMode = 'light' | 'dark' | 'oled' | 'system';
export type DnsEncryptionMode = 'none' | 'doh' | 'dot' | 'doq';
export type BlocklistUpdateFrequency = 'hourly' | 'daily' | 'weekly' | 'manual';
export type AccentColor = 'emerald' | 'cyan' | 'amber' | 'rose' | 'violet';

export interface SettingsState {
  // VPN
  autoStart: boolean;
  dnsEncryption: DnsEncryptionMode;
  defaultDnsProvider: string;

  // Protection
  scheduleEnabled: boolean;
  batteryOptimization: boolean;

  // Blocklists
  blocklistUpdateFrequency: BlocklistUpdateFrequency;
  blocklistAutoUpdate: boolean;

  // Notifications
  notificationsVpnStatus: boolean;
  notificationsHighBlockingRate: boolean;
  notificationsSuspiciousTraffic: boolean;

  // Appearance
  theme: ThemeMode;
  accentColor: AccentColor;

  // Language
  language: string;

  // Internal
  isLoaded: boolean;
}

export interface SettingsActions {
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
  loadSettings: () => void;
}

// ── Defaults ─────────────────────────────────────────────────────────

const DEFAULT_SETTINGS: Omit<SettingsState, 'isLoaded'> = {
  autoStart: false,
  dnsEncryption: 'none',
  defaultDnsProvider: 'cloudflare',
  scheduleEnabled: false,
  batteryOptimization: false,
  blocklistUpdateFrequency: 'daily',
  blocklistAutoUpdate: true,
  notificationsVpnStatus: true,
  notificationsHighBlockingRate: true,
  notificationsSuspiciousTraffic: true,
  theme: 'system',
  accentColor: 'emerald',
  language: 'en',
};

// ── Persistence Helpers ──────────────────────────────────────────────

function loadFromStorage(): Partial<SettingsState> {
  try {
    const raw = settingsStorage.getString('settings_state');
    if (raw) {
      return JSON.parse(raw);
    }
  } catch {
    // Fall through to defaults
  }
  return {};
}

let persistTimer: ReturnType<typeof setTimeout> | null = null;

/** Debounced persistence — batches rapid changes into a single write */
function debouncedSave(state: SettingsState): void {
  if (persistTimer) clearTimeout(persistTimer);
  persistTimer = setTimeout(() => {
    try {
      const { isLoaded, ...toSave } = state;
      settingsStorage.set('settings_state', JSON.stringify(toSave));
    } catch {
      // Silently fail
    }
    persistTimer = null;
  }, 300);
}

function saveToStorage(state: SettingsState): void {
  debouncedSave(state);
}

// ── Store ────────────────────────────────────────────────────────────

export const useSettingsStore = create<SettingsState & SettingsActions>((set, get) => ({
  ...DEFAULT_SETTINGS,
  isLoaded: false,

  loadSettings: () => {
    const saved = loadFromStorage();
    set({ ...DEFAULT_SETTINGS, ...saved, isLoaded: true });
  },

  setTheme: (theme) => {
    set({ theme });
    saveToStorage({ ...get(), theme });
  },

  setLanguage: (language) => {
    set({ language });
    saveToStorage({ ...get(), language });
  },

  setDnsEncryption: (mode) => {
    set({ dnsEncryption: mode });
    saveToStorage({ ...get(), dnsEncryption: mode });
  },

  setDefaultDnsProvider: (provider) => {
    set({ defaultDnsProvider: provider });
    saveToStorage({ ...get(), defaultDnsProvider: provider });
  },

  toggleAutoStart: () => {
    const autoStart = !get().autoStart;
    set({ autoStart });
    saveToStorage({ ...get(), autoStart });
  },

  toggleDnsEncryption: () => {
    const current = get().dnsEncryption;
    const modes: DnsEncryptionMode[] = ['none', 'doh', 'dot', 'doq'];
    const nextIndex = (modes.indexOf(current) + 1) % modes.length;
    const dnsEncryption = modes[nextIndex] ?? 'none';
    set({ dnsEncryption });
    saveToStorage({ ...get(), dnsEncryption });
  },

  toggleScheduleEnabled: () => {
    const scheduleEnabled = !get().scheduleEnabled;
    set({ scheduleEnabled });
    saveToStorage({ ...get(), scheduleEnabled });
  },

  toggleBatteryOptimization: () => {
    const batteryOptimization = !get().batteryOptimization;
    set({ batteryOptimization });
    saveToStorage({ ...get(), batteryOptimization });
  },

  toggleBlocklistAutoUpdate: () => {
    const blocklistAutoUpdate = !get().blocklistAutoUpdate;
    set({ blocklistAutoUpdate });
    saveToStorage({ ...get(), blocklistAutoUpdate });
  },

  toggleNotificationsVpnStatus: () => {
    const notificationsVpnStatus = !get().notificationsVpnStatus;
    set({ notificationsVpnStatus });
    saveToStorage({ ...get(), notificationsVpnStatus });
  },

  toggleNotificationsHighBlockingRate: () => {
    const notificationsHighBlockingRate = !get().notificationsHighBlockingRate;
    set({ notificationsHighBlockingRate });
    saveToStorage({ ...get(), notificationsHighBlockingRate });
  },

  toggleNotificationsSuspiciousTraffic: () => {
    const notificationsSuspiciousTraffic = !get().notificationsSuspiciousTraffic;
    set({ notificationsSuspiciousTraffic });
    saveToStorage({ ...get(), notificationsSuspiciousTraffic });
  },

  setBlocklistUpdateFrequency: (freq) => {
    set({ blocklistUpdateFrequency: freq });
    saveToStorage({ ...get(), blocklistUpdateFrequency: freq });
  },

  setAccentColor: (accentColor) => {
    set({ accentColor });
    saveToStorage({ ...get(), accentColor });
  },

  resetAllSettings: () => {
    set({ ...DEFAULT_SETTINGS });
    saveToStorage({ ...DEFAULT_SETTINGS, isLoaded: true } as SettingsState);
  },
}));
