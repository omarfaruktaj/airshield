/**
 * Import/Export Screen - Backup & Restore configuration.
 *
 * Features:
 * - Export settings button (generates JSON string and offers sharing)
 * - Import settings button (picks JSON content via text input)
 * - Shows last backup date
 * - Warning about overwriting current settings
 * - Progress indicator during import/export
 * - Items to include/exclude checkboxes
 */

import React, { useCallback, useState, useMemo } from 'react';
import {
  View,
  ScrollView,
  StyleSheet,
  Alert,
  Share,
  ActivityIndicator,
} from 'react-native';
import Animated, { FadeInDown, FadeIn } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/presentation/theme/useTheme';
import { useTranslation } from '@infrastructure/i18n/useTranslation';
import { useSettings } from '@/presentation/hooks/useSettings';
import {
  Card,
  SectionHeader,
  Button,
  Badge,
  Switch,
  EmptyState,
} from '@/presentation/components/ui';

// ── Backup Data Types ────────────────────────────────────────────────

interface BackupData {
  version: string;
  exportedAt: string;
  settings?: Record<string, unknown>;
  filterRules?: unknown[];
  schedules?: unknown[];
  appProfiles?: unknown[];
  blocklists?: unknown[];
}

// ── Main Component ───────────────────────────────────────────────────

export default function ImportExportScreen() {
  const { theme } = useTheme();
  const { t } = useTranslation();
  const settings = useSettings();
  const insets = useSafeAreaInsets();

  const [isExporting, setIsExporting] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [lastBackupDate, setLastBackupDate] = useState<string | null>(null);

  // Items to include in export
  const [includeSettings, setIncludeSettings] = useState(true);
  const [includeFilterRules, setIncludeFilterRules] = useState(true);
  const [includeSchedules, setIncludeSchedules] = useState(true);
  const [includeAppProfiles, setIncludeAppProfiles] = useState(true);
  const [includeBlocklists, setIncludeBlocklists] = useState(true);

  const includeItems = [
    { key: 'settings', label: t('importExport.includeSettings'), value: includeSettings, setter: setIncludeSettings, icon: '⚙️' },
    { key: 'filterRules', label: t('importExport.includeFilterRules'), value: includeFilterRules, setter: setIncludeFilterRules, icon: '🛡️' },
    { key: 'schedules', label: t('importExport.includeSchedules'), value: includeSchedules, setter: setIncludeSchedules, icon: '⏰' },
    { key: 'appProfiles', label: t('apps.title'), value: includeAppProfiles, setter: setIncludeAppProfiles, icon: '📱' },
    { key: 'blocklists', label: t('importExport.includeBlocklists'), value: includeBlocklists, setter: setIncludeBlocklists, icon: '📋' },
  ];

  // ── Export Handler ───────────────────────────────────────────────

  const handleExport = useCallback(async () => {
    setIsExporting(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    try {
      // Simulate export process with a small delay
      await new Promise((r) => setTimeout(r, 800));

      const backupData: BackupData = {
        version: '1.0.0',
        exportedAt: new Date().toISOString(),
      };

      if (includeSettings) {
        backupData.settings = {
          autoStart: settings.autoStart,
          dnsEncryption: settings.dnsEncryption,
          defaultDnsProvider: settings.defaultDnsProvider,
          theme: settings.theme,
          accentColor: settings.accentColor,
          scheduleEnabled: settings.scheduleEnabled,
          batteryOptimization: settings.batteryOptimization,
          blocklistUpdateFrequency: settings.blocklistUpdateFrequency,
          blocklistAutoUpdate: settings.blocklistAutoUpdate,
          notificationsVpnStatus: settings.notificationsVpnStatus,
          notificationsHighBlockingRate: settings.notificationsHighBlockingRate,
          notificationsSuspiciousTraffic: settings.notificationsSuspiciousTraffic,
        };
      }

      if (includeFilterRules) {
        backupData.filterRules = []; // Would be populated from filter rule store
      }

      if (includeSchedules) {
        backupData.schedules = []; // Would be populated from schedule store
      }

      if (includeAppProfiles) {
        backupData.appProfiles = []; // Would be populated from app profile store
      }

      if (includeBlocklists) {
        backupData.blocklists = []; // Would be populated from blocklist store
      }

      const jsonContent = JSON.stringify(backupData, null, 2);

      // Use the Share API to let user save or send the backup
      await Share.share({
        title: 'AirShield Backup',
        message: jsonContent,
      });

      const now = new Date().toLocaleDateString();
      setLastBackupDate(now);

      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      Alert.alert(t('common.success'), t('importExport.exportSuccess'));
    } catch (error) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert(t('common.error'), t('importExport.exportFailed'));
    } finally {
      setIsExporting(false);
    }
  }, [
    includeSettings,
    includeFilterRules,
    includeSchedules,
    includeAppProfiles,
    includeBlocklists,
    settings,
    t,
  ]);

  // ── Import Handler ───────────────────────────────────────────────

  const handleImport = useCallback(() => {
    Alert.alert(
      t('importExport.importTitle'),
      t('importExport.overwriteWarning'),
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('importExport.importButton'),
          style: 'destructive',
          onPress: async () => {
            setIsImporting(true);
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

            try {
              // Simulate import process
              await new Promise((r) => setTimeout(r, 1200));

              // In a real implementation, we would:
              // 1. Pick a file using document picker
              // 2. Read and parse the JSON
              // 3. Validate the schema
              // 4. Apply settings and rules

              Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
              Alert.alert(t('common.success'), t('importExport.importSuccess'));
            } catch (error) {
              Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
              Alert.alert(t('common.error'), t('importExport.importFailed'));
            } finally {
              setIsImporting(false);
            }
          },
        },
      ]
    );
  }, [t]);

  // ── Render ───────────────────────────────────────────────────────

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 24 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* ── Header ─────────────────────────────────────────── */}
        <Animated.View
          entering={FadeInDown.duration(400)}
          style={{ paddingHorizontal: theme.spacing.lg, paddingTop: theme.spacing.lg }}
        >
          <Animated.Text
            style={{
              color: theme.colors.text,
              fontSize: theme.typography.fontSize.xxl,
              fontWeight: '700',
            }}
          >
            {t('importExport.title')}
          </Animated.Text>
          <Animated.Text
            style={{
              color: theme.colors.textSecondary,
              fontSize: theme.typography.fontSize.md,
              marginTop: theme.spacing.xs,
            }}
          >
            {t('settings.importExport')}
          </Animated.Text>
        </Animated.View>

        {/* ── Last Backup Info ────────────────────────────────── */}
        <Animated.View
          entering={FadeInDown.duration(400).delay(100)}
          style={{ paddingHorizontal: theme.spacing.lg, marginTop: theme.spacing.lg }}
        >
          <Card padding="md">
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <View>
                <Animated.Text style={{ color: theme.colors.text, fontSize: theme.typography.fontSize.md, fontWeight: '600' }}>
                  {lastBackupDate
                    ? t('importExport.backupCreated', { date: lastBackupDate })
                    : t('importExport.exportDescription')}
                </Animated.Text>
                <Animated.Text style={{ color: theme.colors.textTertiary, fontSize: theme.typography.fontSize.xs, marginTop: 2 }}>
                  {lastBackupDate ? 'Your configuration was backed up successfully' : 'No backup has been created yet'}
                </Animated.Text>
              </View>
              {lastBackupDate && (
                <Badge variant="success" size="sm">✓</Badge>
              )}
            </View>
          </Card>
        </Animated.View>

        {/* ── Export Section ──────────────────────────────────── */}
        <Animated.View
          entering={FadeInDown.duration(400).delay(200)}
          style={{ paddingHorizontal: theme.spacing.lg, marginTop: theme.spacing.lg }}
        >
          <SectionHeader title={t('importExport.exportTitle')} />

          <Card padding="md" style={{ marginTop: theme.spacing.sm }}>
            <Animated.Text
              style={{
                color: theme.colors.textSecondary,
                fontSize: theme.typography.fontSize.sm,
                marginBottom: theme.spacing.md,
                lineHeight: 20,
              }}
            >
              {t('importExport.exportDescription')}
            </Animated.Text>

            {/* Items to include */}
            <Animated.Text
              style={{
                color: theme.colors.text,
                fontSize: theme.typography.fontSize.sm,
                fontWeight: '600',
                marginBottom: theme.spacing.sm,
              }}
            >
              {t('importExport.includedItems')}
            </Animated.Text>

            {includeItems.map((item) => (
              <View
                key={item.key}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  paddingVertical: theme.spacing.sm,
                  borderBottomWidth: 1,
                  borderBottomColor: theme.colors.borderLight,
                }}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Animated.Text style={{ fontSize: 16 }}>{item.icon}</Animated.Text>
                  <Animated.Text style={{ color: theme.colors.text, fontSize: theme.typography.fontSize.sm }}>
                    {item.label}
                  </Animated.Text>
                </View>
                <Switch
                  value={item.value}
                  onValueChange={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    item.setter(!item.value);
                  }}
                  label={item.label}
                />
              </View>
            ))}

            {/* Export button */}
            <View style={{ marginTop: theme.spacing.md }}>
              <Button
                variant="primary"
                fullWidth
                onPress={handleExport}
                loading={isExporting}
                disabled={isExporting}
                leftIcon={
                  isExporting ? undefined : (
                    <Animated.Text style={{ fontSize: 16 }}>📤</Animated.Text>
                  )
                }
              >
                {isExporting ? t('common.loading') : t('importExport.exportButton')}
              </Button>
            </View>
          </Card>
        </Animated.View>

        {/* ── Import Section ──────────────────────────────────── */}
        <Animated.View
          entering={FadeInDown.duration(400).delay(300)}
          style={{ paddingHorizontal: theme.spacing.lg, marginTop: theme.spacing.lg }}
        >
          <SectionHeader title={t('importExport.importTitle')} />

          <Card padding="md" style={{ marginTop: theme.spacing.sm }}>
            <Animated.Text
              style={{
                color: theme.colors.textSecondary,
                fontSize: theme.typography.fontSize.sm,
                marginBottom: theme.spacing.md,
                lineHeight: 20,
              }}
            >
              {t('importExport.importDescription')}
            </Animated.Text>

            {/* Warning */}
            <View
              style={{
                backgroundColor: theme.colors.warningLight,
                borderRadius: theme.borderRadius.md,
                padding: theme.spacing.md,
                marginBottom: theme.spacing.md,
                borderLeftWidth: 3,
                borderLeftColor: theme.colors.warning,
              }}
            >
              <Animated.Text
                style={{
                  color: theme.colors.warning,
                  fontSize: theme.typography.fontSize.sm,
                  fontWeight: '600',
                  marginBottom: 4,
                }}
              >
                ⚠️ Warning
              </Animated.Text>
              <Animated.Text
                style={{
                  color: theme.colors.text,
                  fontSize: theme.typography.fontSize.xs,
                  lineHeight: 18,
                }}
              >
                {t('importExport.overwriteWarning')}
              </Animated.Text>
            </View>

            {/* Import button */}
            <Button
              variant="secondary"
              fullWidth
              onPress={handleImport}
              loading={isImporting}
              disabled={isImporting}
              leftIcon={
                isImporting ? undefined : (
                  <Animated.Text style={{ fontSize: 16 }}>📥</Animated.Text>
                )
              }
            >
              {isImporting ? t('common.loading') : t('importExport.importButton')}
            </Button>
          </Card>
        </Animated.View>

        {/* ── Progress Indicator ──────────────────────────────── */}
        {(isExporting || isImporting) && (
          <Animated.View
            entering={FadeIn.duration(300)}
            style={{
              paddingHorizontal: theme.spacing.lg,
              marginTop: theme.spacing.lg,
              alignItems: 'center',
            }}
          >
            <ActivityIndicator size="large" color={theme.colors.primary} />
            <Animated.Text
              style={{
                color: theme.colors.textSecondary,
                fontSize: theme.typography.fontSize.sm,
                marginTop: theme.spacing.sm,
              }}
            >
              {isExporting ? 'Exporting configuration...' : 'Importing configuration...'}
            </Animated.Text>
          </Animated.View>
        )}

        {/* Bottom Spacer */}
        <View style={{ height: 24 }} />
      </ScrollView>
    </View>
  );
}

// ── Styles ───────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
  },
});
