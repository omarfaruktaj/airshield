/**
 * Settings Screen - Comprehensive settings with grouped sections.
 *
 * Sections: VPN, Protection, Blocklists, Notifications, Appearance, Data, About
 * Each setting is a ListItem with appropriate trailing element.
 * Haptic feedback on toggle changes.
 */

import React, { useCallback, useState } from 'react';
import { ScrollView, View, StyleSheet, Alert, Pressable, Platform, Linking } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import { useTheme } from '@/presentation/theme/useTheme';
import { useTranslation } from '@infrastructure/i18n/useTranslation';
import { useSettings } from '@/presentation/hooks/useSettings';
import { useStatsStore } from '@/presentation/view-models/useStatsStore';
import { useAnalyticsStore } from '@/presentation/view-models/useAnalyticsStore';
import { getServiceContainer } from '@infrastructure/di/ServiceContainer';
import {
  SectionHeader,
  ListItem,
  Switch,
  Badge,
  Button,
  Card,
  Modal,
  EmptyState,
  LoadingSkeleton,
  SkeletonGroup,
} from '@/presentation/components/ui';
import type {
  ThemeMode,
  DnsEncryptionMode,
  BlocklistUpdateFrequency,
  AccentColor,
} from '@/presentation/view-models/useSettingsStore';
import { Icon } from '@/presentation/components/ui/Icon';

// ── Accent Color Map ─────────────────────────────────────────────────

const ACCENT_COLORS: { value: AccentColor; hex: string; label: string }[] = [
  { value: 'emerald', hex: '#10b981', label: 'Emerald' },
  { value: 'cyan', hex: '#06b6d4', label: 'Cyan' },
  { value: 'amber', hex: '#f59e0b', label: 'Amber' },
  { value: 'rose', hex: '#f43f5e', label: 'Rose' },
  { value: 'violet', hex: '#8b5cf6', label: 'Violet' },
];

// ── Theme Options ────────────────────────────────────────────────────

const THEME_OPTIONS: { value: ThemeMode; label: string }[] = [
  { value: 'system', label: 'Follow System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
  { value: 'oled', label: 'OLED Black' },
];

// ── DNS Encryption Labels ────────────────────────────────────────────

const DNS_ENCRYPTION_LABELS: Record<DnsEncryptionMode, string> = {
  none: 'Off',
  doh: 'DNS over HTTPS',
  dot: 'DNS over TLS',
  doq: 'DNS over QUIC',
};

// ── DNS Providers ────────────────────────────────────────────────────

const DNS_PROVIDERS = [
  { value: 'cloudflare', label: 'Cloudflare' },
  { value: 'google', label: 'Google' },
  { value: 'quad9', label: 'Quad9' },
  { value: 'adguard', label: 'AdGuard DNS' },
  { value: 'nextdns', label: 'NextDNS' },
  { value: 'custom', label: 'Custom' },
];

// ── Update Frequencies ───────────────────────────────────────────────

const UPDATE_FREQUENCIES: { value: BlocklistUpdateFrequency; label: string }[] = [
  { value: 'hourly', label: 'Hourly' },
  { value: 'daily', label: 'Daily' },
  { value: 'weekly', label: 'Weekly' },
  { value: 'manual', label: 'Manual' },
];

// ── Main Component ───────────────────────────────────────────────────

export default function SettingsScreen() {
  const { theme } = useTheme();
  const { t } = useTranslation();
  const settings = useSettings();
  const router = useRouter();

  const [showThemeModal, setShowThemeModal] = useState(false);
  const [showDnsModal, setShowDnsModal] = useState(false);
  const [showDnsProviderModal, setShowDnsProviderModal] = useState(false);
  const [showUpdateFreqModal, setShowUpdateFreqModal] = useState(false);
  const [showAccentModal, setShowAccentModal] = useState(false);

  // ── Handlers ───────────────────────────────────────────────────────

  const handleToggle = useCallback((action: () => void) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    action();
  }, []);

  const handleClearStats = useCallback(() => {
    Alert.alert(
      'Clear Statistics',
      'Are you sure you want to clear all statistics? This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear',
          style: 'destructive',
          onPress: async () => {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            try {
              // Clear stats from the persistent repository
              await getServiceContainer().getStatsRepository().clearStats();
              // Reset Zustand stores to clear in-memory state
              useStatsStore.getState().reset();
              useAnalyticsStore.getState().reset();
              Alert.alert('Success', 'All statistics have been cleared.');
            } catch (e) {
              Alert.alert('Error', 'Failed to clear statistics. Please try again.');
            }
          },
        },
      ],
    );
  }, []);

  const handleResetAll = useCallback(() => {
    Alert.alert(
      'Reset All Settings',
      'Are you sure you want to reset all settings to their defaults? This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Reset',
          style: 'destructive',
          onPress: () => {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
            settings.resetAllSettings();
          },
        },
      ],
    );
  }, [settings]);

  const handleExport = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    router.push('/import-export?mode=export');
  }, [router]);

  const handleImport = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    router.push('/import-export?mode=import');
  }, [router]);

  // ── Loading State ──────────────────────────────────────────────────

  if (!settings.isLoaded) {
    return (
      <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
        <View style={[styles.header, { padding: theme.spacing.lg }]}>
          <LoadingSkeleton variant="text" width="60%" height={28} />
        </View>
        <SkeletonGroup>
          <View style={{ padding: theme.spacing.lg, gap: 8 }}>
            <LoadingSkeleton variant="card" height={48} />
            <LoadingSkeleton variant="card" height={48} />
            <LoadingSkeleton variant="card" height={48} />
            <LoadingSkeleton variant="card" height={48} />
            <LoadingSkeleton variant="card" height={48} />
          </View>
        </SkeletonGroup>
      </View>
    );
  }

  // ── Render ─────────────────────────────────────────────────────────

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: theme.spacing.xxl }]}
        showsVerticalScrollIndicator={false}
        accessibilityRole="scrollbar"
      >
        {/* ── VPN Section ─────────────────────────────────────── */}
        <Animated.View entering={FadeInDown.duration(300).delay(0)}>
          <View style={{ paddingHorizontal: theme.spacing.lg, paddingTop: theme.spacing.lg }}>
            <SectionHeader title="VPN" />
          </View>

          <ListItem
            icon={
              <View
                style={[
                  styles.iconWrap,
                  {
                    backgroundColor: theme.colors.primary + '15',
                    borderRadius: theme.borderRadius.md,
                  },
                ]}
              >
                <Icon name="rocket" size={18} color={theme.colors.primary} />
              </View>
            }
            title="VPN Settings"
            subtitle={settings.autoStart ? 'Auto-start enabled' : 'Manual start'}
            onPress={() => router.push({ pathname: '/settings-detail', params: { section: 'vpn' } })}
            chevron
          />

          <View style={{ height: 4 }} />

          <ListItem
            icon={
              <View
                style={[
                  styles.iconWrap,
                  {
                    backgroundColor: theme.colors.accent + '15',
                    borderRadius: theme.borderRadius.md,
                  },
                ]}
              >
                <Icon name="lock" size={18} color={theme.colors.accent} />
              </View>
            }
            title="DNS Encryption"
            subtitle={DNS_ENCRYPTION_LABELS[settings.dnsEncryption]}
            onPress={() => router.push({ pathname: '/settings-detail', params: { section: 'dns' } })}
            trailing={
              <Badge variant={settings.dnsEncryption !== 'none' ? 'success' : 'default'} size="sm">
                {DNS_ENCRYPTION_LABELS[settings.dnsEncryption]}
              </Badge>
            }
            chevron
          />

          <View style={{ height: 4 }} />

          <ListItem
            icon={
              <View
                style={[
                  styles.iconWrap,
                  {
                    backgroundColor: theme.colors.info + '15',
                    borderRadius: theme.borderRadius.md,
                  },
                ]}
              >
                <Icon name="settings" size={18} color={theme.colors.info} />
              </View>
            }
            title="Default DNS Provider"
            subtitle={
              DNS_PROVIDERS.find((p) => p.value === settings.defaultDnsProvider)?.label ??
              'Cloudflare'
            }
            onPress={() => setShowDnsProviderModal(true)}
            trailing={
              <Badge variant="info" size="sm">
                {DNS_PROVIDERS.find((p) => p.value === settings.defaultDnsProvider)?.label ??
                  'Cloudflare'}
              </Badge>
            }
            chevron
          />
        </Animated.View>

        {/* ── Protection Section ──────────────────────────────── */}
        <Animated.View entering={FadeInDown.duration(300).delay(100)}>
          <View style={{ paddingHorizontal: theme.spacing.lg, paddingTop: theme.spacing.xl }}>
            <SectionHeader title="Protection" />
          </View>

          <ListItem
            icon={
              <View
                style={[
                  styles.iconWrap,
                  {
                    backgroundColor: theme.colors.success + '15',
                    borderRadius: theme.borderRadius.md,
                  },
                ]}
              >
                <Icon name="clock" size={18} color={theme.colors.success} />
              </View>
            }
            title="Scheduled Protection"
            subtitle="Automatically enable/disable protection"
            onPress={() => {
              router.push('/(tabs)/schedules');
            }}
            trailing={
              <Badge variant={settings.scheduleEnabled ? 'success' : 'default'} size="sm">
                {settings.scheduleEnabled ? 'On' : 'Off'}
              </Badge>
            }
            chevron
          />

          <View style={{ height: 4 }} />

          <ListItem
            icon={
              <View
                style={[
                  styles.iconWrap,
                  {
                    backgroundColor: theme.colors.warning + '15',
                    borderRadius: theme.borderRadius.md,
                  },
                ]}
              >
                <Icon name="battery" size={18} color={theme.colors.warning} />
              </View>
            }
            title="Battery Optimization"
            subtitle="Reduce battery usage while maintaining protection"
            trailing={
              <Switch
                value={settings.batteryOptimization}
                onValueChange={() => handleToggle(settings.toggleBatteryOptimization)}
                label="Battery optimization"
              />
            }
          />
        </Animated.View>

        {/* ── Blocklists Section ──────────────────────────────── */}
        <Animated.View entering={FadeInDown.duration(300).delay(200)}>
          <View style={{ paddingHorizontal: theme.spacing.lg, paddingTop: theme.spacing.xl }}>
            <SectionHeader title="Blocklists" />
          </View>

          <ListItem
            icon={
              <View
                style={[
                  styles.iconWrap,
                  {
                    backgroundColor: theme.colors.primary + '15',
                    borderRadius: theme.borderRadius.md,
                  },
                ]}
              >
                <Icon name="refresh" size={18} color={theme.colors.primary} />
              </View>
            }
            title="Update Frequency"
            subtitle={
              UPDATE_FREQUENCIES.find((f) => f.value === settings.blocklistUpdateFrequency)
                ?.label ?? 'Daily'
            }
            onPress={() => setShowUpdateFreqModal(true)}
            trailing={
              <Badge variant="default" size="sm">
                {UPDATE_FREQUENCIES.find((f) => f.value === settings.blocklistUpdateFrequency)
                  ?.label ?? 'Daily'}
              </Badge>
            }
            chevron
          />

          <View style={{ height: 4 }} />

          <ListItem
            icon={
              <View
                style={[
                  styles.iconWrap,
                  {
                    backgroundColor: theme.colors.success + '15',
                    borderRadius: theme.borderRadius.md,
                  },
                ]}
              >
                <Icon name="check" size={18} color={theme.colors.success} />
              </View>
            }
            title="Auto-update Blocklists"
            subtitle="Keep blocklists up to date automatically"
            trailing={
              <Switch
                value={settings.blocklistAutoUpdate}
                onValueChange={() => handleToggle(settings.toggleBlocklistAutoUpdate)}
                label="Auto-update"
              />
            }
          />
        </Animated.View>

        {/* ── Notifications Section ───────────────────────────── */}
        <Animated.View entering={FadeInDown.duration(300).delay(300)}>
          <View style={{ paddingHorizontal: theme.spacing.lg, paddingTop: theme.spacing.xl }}>
            <SectionHeader title="Notifications" />
          </View>

          <ListItem
            icon={
              <View
                style={[
                  styles.iconWrap,
                  {
                    backgroundColor: theme.colors.info + '15',
                    borderRadius: theme.borderRadius.md,
                  },
                ]}
              >
                <Icon name="bell" size={18} color={theme.colors.info} />
              </View>
            }
            title="VPN Status Alerts"
            subtitle="Show notification when VPN status changes"
            trailing={
              <Switch
                value={settings.notificationsVpnStatus}
                onValueChange={() => handleToggle(settings.toggleNotificationsVpnStatus)}
                label="VPN status"
              />
            }
          />

          <View style={{ height: 4 }} />

          <ListItem
            icon={
              <View
                style={[
                  styles.iconWrap,
                  {
                    backgroundColor: theme.colors.warning + '15',
                    borderRadius: theme.borderRadius.md,
                  },
                ]}
              >
                <Icon name="alert-triangle" size={18} color={theme.colors.warning} />
              </View>
            }
            title="High Blocking Rate Alerts"
            subtitle="Alert when blocking rate is unusually high"
            trailing={
              <Switch
                value={settings.notificationsHighBlockingRate}
                onValueChange={() => handleToggle(settings.toggleNotificationsHighBlockingRate)}
                label="High blocking rate"
              />
            }
          />

          <View style={{ height: 4 }} />

          <ListItem
            icon={
              <View
                style={[
                  styles.iconWrap,
                  {
                    backgroundColor: theme.colors.destructive + '15',
                    borderRadius: theme.borderRadius.md,
                  },
                ]}
              >
                <Icon name="shield-alert" size={18} color={theme.colors.destructive} />
              </View>
            }
            title="Suspicious Traffic Alerts"
            subtitle="Alert on suspicious DNS requests"
            trailing={
              <Switch
                value={settings.notificationsSuspiciousTraffic}
                onValueChange={() => handleToggle(settings.toggleNotificationsSuspiciousTraffic)}
                label="Suspicious traffic"
              />
            }
          />
        </Animated.View>

        {/* ── Appearance Section ──────────────────────────────── */}
        <Animated.View entering={FadeInDown.duration(300).delay(400)}>
          <View style={{ paddingHorizontal: theme.spacing.lg, paddingTop: theme.spacing.xl }}>
            <SectionHeader title="Appearance" />
          </View>

          <ListItem
            icon={
              <View
                style={[
                  styles.iconWrap,
                  {
                    backgroundColor: theme.colors.accent + '15',
                    borderRadius: theme.borderRadius.md,
                  },
                ]}
              >
                <Icon name="palette" size={18} color={theme.colors.accent} />
              </View>
            }
            title="Theme"
            subtitle={
              THEME_OPTIONS.find((o) => o.value === settings.theme)?.label ?? 'Follow System'
            }
            onPress={() => setShowThemeModal(true)}
            trailing={
              <Badge variant="default" size="sm">
                {THEME_OPTIONS.find((o) => o.value === settings.theme)?.label ?? 'System'}
              </Badge>
            }
            chevron
          />

          <View style={{ height: 4 }} />

          <ListItem
            icon={
              <View
                style={[
                  styles.iconWrap,
                  {
                    backgroundColor:
                      ACCENT_COLORS.find((c) => c.value === settings.accentColor)?.hex ??
                      theme.colors.primary + '15',
                    borderRadius: theme.borderRadius.md,
                  },
                ]}
              >
                <Icon
                  name="sparkles"
                  size={18}
                  color={
                    ACCENT_COLORS.find((c) => c.value === settings.accentColor)?.hex ??
                    theme.colors.primary
                  }
                />
              </View>
            }
            title="Accent Color"
            subtitle={
              ACCENT_COLORS.find((c) => c.value === settings.accentColor)?.label ?? 'Emerald'
            }
            onPress={() => setShowAccentModal(true)}
            trailing={
              <View
                style={{
                  width: 20,
                  height: 20,
                  borderRadius: 10,
                  backgroundColor:
                    ACCENT_COLORS.find((c) => c.value === settings.accentColor)?.hex ??
                    theme.colors.primary,
                  borderWidth: 2,
                  borderColor: theme.colors.border,
                }}
              />
            }
            chevron
          />
        </Animated.View>

        {/* ── Data Section ────────────────────────────────────── */}
        <Animated.View entering={FadeInDown.duration(300).delay(500)}>
          <View style={{ paddingHorizontal: theme.spacing.lg, paddingTop: theme.spacing.xl }}>
            <SectionHeader title="Data" />
          </View>

          <ListItem
            icon={
              <View
                style={[
                  styles.iconWrap,
                  {
                    backgroundColor: theme.colors.success + '15',
                    borderRadius: theme.borderRadius.md,
                  },
                ]}
              >
                <Icon name="upload" size={18} color={theme.colors.success} />
              </View>
            }
            title="Export Configuration"
            subtitle="Backup your settings and rules"
            onPress={handleExport}
            chevron
          />

          <View style={{ height: 4 }} />

          <ListItem
            icon={
              <View
                style={[
                  styles.iconWrap,
                  {
                    backgroundColor: theme.colors.info + '15',
                    borderRadius: theme.borderRadius.md,
                  },
                ]}
              >
                <Icon name="download" size={18} color={theme.colors.info} />
              </View>
            }
            title="Import Configuration"
            subtitle="Restore from a backup file"
            onPress={handleImport}
            chevron
          />

          <View style={{ height: 4 }} />

          <ListItem
            icon={
              <View
                style={[
                  styles.iconWrap,
                  {
                    backgroundColor: theme.colors.warning + '15',
                    borderRadius: theme.borderRadius.md,
                  },
                ]}
              >
                <Icon name="trash" size={18} color={theme.colors.warning} />
              </View>
            }
            title="Clear Statistics"
            subtitle="Remove all accumulated stats"
            onPress={handleClearStats}
            chevron
          />

          <View style={{ height: 4 }} />

          <ListItem
            icon={
              <View
                style={[
                  styles.iconWrap,
                  {
                    backgroundColor: theme.colors.destructive + '15',
                    borderRadius: theme.borderRadius.md,
                  },
                ]}
              >
                <Icon name="refresh" size={18} color={theme.colors.destructive} />
              </View>
            }
            title="Reset All Settings"
            subtitle="Restore default settings"
            onPress={handleResetAll}
            chevron
          />
        </Animated.View>

        {/* ── About Section ───────────────────────────────────── */}
        <Animated.View entering={FadeInDown.duration(300).delay(600)}>
          <View style={{ paddingHorizontal: theme.spacing.lg, paddingTop: theme.spacing.xl }}>
            <SectionHeader title="About" />
          </View>

          <ListItem
            icon={
              <View
                style={[
                  styles.iconWrap,
                  {
                    backgroundColor: theme.colors.primary + '15',
                    borderRadius: theme.borderRadius.md,
                  },
                ]}
              >
                <Icon name="info" size={18} color={theme.colors.primary} />
              </View>
            }
            title="App Version"
            subtitle="AirShield v1.0.0 (Build 1)"
            trailing={
              <Badge variant="default" size="sm">
                1.0.0
              </Badge>
            }
          />

          <View style={{ height: 4 }} />

          <ListItem
            icon={
              <View
                style={[
                  styles.iconWrap,
                  {
                    backgroundColor: theme.colors.mutedForeground + '15',
                    borderRadius: theme.borderRadius.md,
                  },
                ]}
              >
                <Icon name="file-text" size={18} color={theme.colors.mutedForeground} />
              </View>
            }
            title="Open Source Licenses"
            subtitle="View third-party licenses"
            onPress={() => {
              router.push('/about?section=licenses');
            }}
            chevron
          />

          <View style={{ height: 4 }} />

          <ListItem
            icon={
              <View
                style={[
                  styles.iconWrap,
                  {
                    backgroundColor: theme.colors.success + '15',
                    borderRadius: theme.borderRadius.md,
                  },
                ]}
              >
                <Icon name="shield" size={18} color={theme.colors.success} />
              </View>
            }
            title="Privacy Policy"
            subtitle="How we handle your data"
            onPress={() => {
              router.push('/privacy-policy');
            }}
            chevron
          />

          <View style={{ height: 4 }} />

          <ListItem
            icon={
              <View
                style={[
                  styles.iconWrap,
                  {
                    backgroundColor: theme.colors.warning + '15',
                    borderRadius: theme.borderRadius.md,
                  },
                ]}
              >
                <Icon name="star" size={18} color={theme.colors.warning} />
              </View>
            }
            title="Rate AirShield"
            subtitle="Help us improve with a review"
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              const storeUrl = Platform.select({
                ios: 'https://apps.apple.com/app/airshield',
                android: 'market://details?id=com.airshield.app',
              });
              if (storeUrl) {
                Linking.openURL(storeUrl).catch(() => {
                  Alert.alert(
                    'Unable to open store',
                    'Please search for AirShield in your app store.',
                  );
                });
              }
            }}
            chevron
          />
        </Animated.View>
      </ScrollView>

      {/* ── Theme Selector Modal ───────────────────────────────── */}
      <Modal visible={showThemeModal} onClose={() => setShowThemeModal(false)} title="Select Theme">
        <View style={{ gap: 8, paddingVertical: theme.spacing.md }}>
          {THEME_OPTIONS.map((option) => (
            <ListItem
              key={option.value}
              title={option.label}
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                settings.setTheme(option.value);
                setShowThemeModal(false);
              }}
              trailing={
                settings.theme === option.value ? (
                  <Animated.Text
                    style={{ color: theme.colors.primary, fontSize: 18, fontWeight: '700' }}
                  >
                    ✓
                  </Animated.Text>
                ) : undefined
              }
            />
          ))}
        </View>
      </Modal>

      {/* ── DNS Encryption Modal ───────────────────────────────── */}
      <Modal visible={showDnsModal} onClose={() => setShowDnsModal(false)} title="DNS Encryption">
        <View style={{ gap: 8, paddingVertical: theme.spacing.md }}>
          {(Object.entries(DNS_ENCRYPTION_LABELS) as [DnsEncryptionMode, string][]).map(
            ([value, label]) => (
              <ListItem
                key={value}
                title={label}
                subtitle={
                  value === 'none'
                    ? 'Plain DNS queries'
                    : value === 'doh'
                      ? 'Encrypted via HTTPS'
                      : value === 'dot'
                        ? 'Encrypted via TLS (Port 853)'
                        : 'Encrypted via QUIC'
                }
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  settings.setDnsEncryption(value);
                  setShowDnsModal(false);
                }}
                trailing={
                  settings.dnsEncryption === value ? (
                    <Animated.Text
                      style={{ color: theme.colors.primary, fontSize: 18, fontWeight: '700' }}
                    >
                      ✓
                    </Animated.Text>
                  ) : undefined
                }
              />
            ),
          )}
        </View>
      </Modal>

      {/* ── DNS Provider Modal ─────────────────────────────────── */}
      <Modal
        visible={showDnsProviderModal}
        onClose={() => setShowDnsProviderModal(false)}
        title="Select DNS Provider"
      >
        <View style={{ gap: 8, paddingVertical: theme.spacing.md }}>
          {DNS_PROVIDERS.map((provider) => (
            <ListItem
              key={provider.value}
              title={provider.label}
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                settings.setDefaultDnsProvider(provider.value);
                setShowDnsProviderModal(false);
              }}
              trailing={
                settings.defaultDnsProvider === provider.value ? (
                  <Animated.Text
                    style={{ color: theme.colors.primary, fontSize: 18, fontWeight: '700' }}
                  >
                    ✓
                  </Animated.Text>
                ) : undefined
              }
            />
          ))}
        </View>
      </Modal>

      {/* ── Update Frequency Modal ─────────────────────────────── */}
      <Modal
        visible={showUpdateFreqModal}
        onClose={() => setShowUpdateFreqModal(false)}
        title="Update Frequency"
      >
        <View style={{ gap: 8, paddingVertical: theme.spacing.md }}>
          {UPDATE_FREQUENCIES.map((freq) => (
            <ListItem
              key={freq.value}
              title={freq.label}
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                settings.setBlocklistUpdateFrequency(freq.value);
                setShowUpdateFreqModal(false);
              }}
              trailing={
                settings.blocklistUpdateFrequency === freq.value ? (
                  <Animated.Text
                    style={{ color: theme.colors.primary, fontSize: 18, fontWeight: '700' }}
                  >
                    ✓
                  </Animated.Text>
                ) : undefined
              }
            />
          ))}
        </View>
      </Modal>

      {/* ── Accent Color Modal ─────────────────────────────────── */}
      <Modal
        visible={showAccentModal}
        onClose={() => setShowAccentModal(false)}
        title="Accent Color"
      >
        <View style={{ gap: 12, paddingVertical: theme.spacing.md }}>
          {ACCENT_COLORS.map((color) => (
            <Pressable
              key={color.value}
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                settings.setAccentColor(color.value);
                setShowAccentModal(false);
              }}
              accessibilityRole="radio"
              accessibilityState={{ checked: settings.accentColor === color.value }}
              accessibilityLabel={color.label}
            >
              <View
                style={[
                  styles.accentOption,
                  {
                    backgroundColor: theme.colors.card,
                    borderColor:
                      settings.accentColor === color.value ? color.hex : theme.colors.border,
                    borderRadius: theme.borderRadius.md,
                    paddingVertical: theme.spacing.md,
                    paddingHorizontal: theme.spacing.md,
                    borderWidth: 2,
                  },
                ]}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                  <View
                    style={{
                      width: 32,
                      height: 32,
                      borderRadius: 16,
                      backgroundColor: color.hex,
                      borderWidth: 2,
                      borderColor: settings.accentColor === color.value ? color.hex : 'transparent',
                    }}
                  />
                  <Animated.Text
                    style={{
                      color: theme.colors.foreground,
                      fontSize: theme.typography.fontSize.md,
                      fontWeight: settings.accentColor === color.value ? '600' : '400',
                    }}
                  >
                    {color.label}
                  </Animated.Text>
                </View>
                {settings.accentColor === color.value && (
                  <Animated.Text style={{ color: color.hex, fontSize: 18, fontWeight: '700' }}>
                    ✓
                  </Animated.Text>
                )}
              </View>
            </Pressable>
          ))}
        </View>
      </Modal>
    </View>
  );
}

// ── Styles ───────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
  },
  header: {
    alignItems: 'flex-start',
  },
  iconWrap: {
    width: 36,
    height: 36,
    justifyContent: 'center',
    alignItems: 'center',
  },
  accentOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 56,
  },
});
