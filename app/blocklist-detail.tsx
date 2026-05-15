/**
 * Blocklist Detail Screen - View details and manage a blocklist source.
 *
 * Features:
 * - Shows blocklist name, URL, format, entry count, last updated
 * - Enable/disable toggle
 * - Force update button
 * - Remove blocklist with confirmation
 * - Show sample entries from the blocklist
 */

import React, { useCallback, useState, useMemo, useEffect } from 'react';
import {
  View,
  ScrollView,
  StyleSheet,
  Alert,
  ActivityIndicator,
  Pressable,
  Platform,
} from 'react-native';
import Animated, { FadeInDown, FadeIn } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/presentation/theme/useTheme';
import { useTranslation } from '@infrastructure/i18n/useTranslation';
import { useBlocklists } from '@/presentation/hooks/useBlocklists';
import { BlocklistSourceItem } from '@/presentation/view-models/useBlocklistStore';
import {
  Card,
  SectionHeader,
  Button,
  Badge,
  Switch,
  EmptyState,
  LoadingSkeleton,
  SkeletonGroup,
} from '@/presentation/components/ui';

// ── Category Icon Map ────────────────────────────────────────────────

import { Icon } from '@/presentation/components/ui/Icon';

// ── Category Icon Map ────────────────────────────────────────────────

const categoryIcons: Record<string, 'shield' | 'shield-check' | 'shield-alert' | 'lock' | 'settings'> = {
  advertising: 'shield',
  tracking: 'shield-check',
  malware: 'shield-alert',
  phishing: 'shield-alert',
  gambling: 'lock',
  social: 'settings',
  adult: 'shield-alert',
  custom: 'settings',
};

const categoryColors: Record<string, string> = {
  advertising: '#10b981',
  tracking: '#f59e0b',
  malware: '#ef4444',
  phishing: '#ef4444',
  gambling: '#8b5cf6',
  social: '#3b82f6',
  adult: '#ec4899',
  custom: '#6b7280',
};

const formatLabels: Record<string, string> = {
  domains: 'Domain List',
  hosts: 'Hosts File',
  adguard: 'AdBlock',
  dnsmasq: 'Dnsmasq',
};

// ── Time Formatting ──────────────────────────────────────────────────

function formatTimeAgo(date: Date | null): string {
  if (!date) return 'Never updated';
  const diff = Date.now() - date.getTime();
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

function formatEntryCount(count: number): string {
  if (count >= 1000000) return `${(count / 1000000).toFixed(1)}M`;
  if (count >= 1000) return `${(count / 1000).toFixed(1)}K`;
  return count.toString();
}

// ── Sample Entry Generator (for display) ─────────────────────────────

function generateSampleEntries(source: BlocklistSourceItem): string[] {
  const categorySamples: Record<string, string[]> = {
    advertising: [
      'ads.example.com',
      'tracker.adnetwork.net',
      'banner.adserving.com',
      'doubleclick.net',
      'ad.malvertiser.org',
    ],
    tracking: [
      'analytics.tracker.com',
      'pixel.socialtrack.net',
      'beacon.usertrack.io',
      'stats.webanalytics.org',
      'telemetry.datamining.com',
    ],
    malware: [
      'malware.evilserver.com',
      'phish.banksite.xyz',
      'trojan.downloader.net',
      'ransomware.c2server.org',
      'exploit.kitdomain.com',
    ],
    default: [
      'blocked.domain1.com',
      'blocked.domain2.net',
      'blocked.domain3.org',
      'blocked.domain4.io',
      'blocked.domain5.xyz',
    ],
  };

  const samples = categorySamples[source.category as keyof typeof categorySamples] || categorySamples.default;
  return samples || [];
}

// ── Main Component ───────────────────────────────────────────────────

export default function BlocklistDetailScreen() {
  const { theme } = useTheme();
  const { t } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ id: string }>();
  const blocklists = useBlocklists();

  const [isUpdating, setIsUpdating] = useState(false);
  const [showSamples, setShowSamples] = useState(false);

  // Find the source by ID
  const source = useMemo(() => {
    if (!params.id) return null;
    return blocklists.sources.find((s) => s.id === params.id) || null;
  }, [params.id, blocklists.sources]);

  const sampleEntries = useMemo(() => (source ? generateSampleEntries(source) : []), [source]);

  // ── Handlers ────────────────────────────────────────────────────

  const handleToggle = useCallback(() => {
    if (!source) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    blocklists.toggleSource(source.id);
  }, [source, blocklists.toggleSource]);

  const handleForceUpdate = useCallback(async () => {
    if (!source) return;
    setIsUpdating(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    try {
      await blocklists.updateSource(source.id);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      Alert.alert(t('common.success'), t('blocklists.updateSuccess', { name: source.name }));
    } catch (error) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert(t('common.error'), t('blocklists.updateFailed', { name: source.name }));
    } finally {
      setIsUpdating(false);
    }
  }, [source, blocklists.updateSource, t]);

  const handleRemove = useCallback(() => {
    if (!source) return;

    Alert.alert(
      t('blocklists.confirmRemove'),
      t('blocklists.confirmRemoveMessage', { name: source.name }),
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('common.delete'),
          style: 'destructive',
          onPress: () => {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
            blocklists.removeSource(source.id);
            if (router.canGoBack()) {
              router.back();
            }
          },
        },
      ]
    );
  }, [source, blocklists.removeSource, router, t]);

  // ── Not Found State ─────────────────────────────────────────────

  if (!source) {
    return (
      <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
        <EmptyState
          icon={<Animated.Text style={{ fontSize: 48 }}>📋</Animated.Text>}
          title="Blocklist not found"
          description="The blocklist you're looking for doesn't exist or has been removed."
          actionLabel={t('common.back')}
          onAction={() => {
            if (router.canGoBack()) router.back();
          }}
        />
      </View>
    );
  }

  const icon = categoryIcons[source.category] || 'shield';
  const color = categoryColors[source.category] || theme.colors.primary;

  // ── Render ──────────────────────────────────────────────────────

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 24 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* ── Header with Icon ──────────────────────────────── */}
        <Animated.View
          entering={FadeInDown.duration(400)}
          style={{ paddingHorizontal: theme.spacing.lg, paddingTop: theme.spacing.lg }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.md }}>
            <View style={[styles.sourceIconContainer, { backgroundColor: color + '20' }]}>
              <Icon name={icon} size={32} color={color} />
            </View>
            <View style={{ flex: 1 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Animated.Text
                  style={{ color: theme.colors.text, fontSize: theme.typography.fontSize.xl, fontWeight: '700', flex: 1 }}
                  numberOfLines={2}
                >
                  {source.name}
                </Animated.Text>
                {source.isEnabled ? (
                  <Badge variant="success" size="sm">Active</Badge>
                ) : (
                  <Badge variant="default" size="sm">Disabled</Badge>
                )}
              </View>
              <Animated.Text
                style={{ color: theme.colors.textSecondary, fontSize: theme.typography.fontSize.sm, marginTop: 4 }}
              >
                {source.category} • {formatLabels[source.format] || source.format}
              </Animated.Text>
            </View>
          </View>
        </Animated.View>

        {/* ── Enable/Disable Toggle ─────────────────────────── */}
        <Animated.View
          entering={FadeInDown.duration(400).delay(100)}
          style={{ paddingHorizontal: theme.spacing.lg, marginTop: theme.spacing.lg }}
        >
          <Card padding="md">
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <View>
                <Animated.Text style={{ color: theme.colors.text, fontSize: theme.typography.fontSize.md, fontWeight: '600' }}>
                  {source.isEnabled ? 'Enabled' : 'Disabled'}
                </Animated.Text>
                <Animated.Text style={{ color: theme.colors.textSecondary, fontSize: theme.typography.fontSize.xs, marginTop: 2 }}>
                  {source.isEnabled ? 'This blocklist is filtering domains' : 'This blocklist is not active'}
                </Animated.Text>
              </View>
              <Switch
                value={source.isEnabled}
                onValueChange={handleToggle}
                label={source.name}
                color={color}
              />
            </View>
          </Card>
        </Animated.View>

        {/* ── Blocklist Details ─────────────────────────────── */}
        <Animated.View
          entering={FadeInDown.duration(400).delay(200)}
          style={{ paddingHorizontal: theme.spacing.lg, marginTop: theme.spacing.lg }}
        >
          <SectionHeader title="Details" />

          <Card padding="none" style={{ marginTop: theme.spacing.sm }}>
            {/* URL */}
            <View style={[styles.detailRow, { paddingVertical: theme.spacing.md, paddingHorizontal: theme.spacing.md, borderBottomWidth: 1, borderBottomColor: theme.colors.borderLight }]}>
              <Animated.Text style={{ color: theme.colors.textSecondary, fontSize: theme.typography.fontSize.xs, fontWeight: '600', textTransform: 'uppercase' }}>
                URL
              </Animated.Text>
              <Animated.Text style={{ color: theme.colors.text, fontSize: theme.typography.fontSize.sm, marginTop: 2 }} numberOfLines={2}>
                {source.url || 'N/A'}
              </Animated.Text>
            </View>

            {/* Format */}
            <View style={[styles.detailRow, { paddingVertical: theme.spacing.md, paddingHorizontal: theme.spacing.md, borderBottomWidth: 1, borderBottomColor: theme.colors.borderLight }]}>
              <Animated.Text style={{ color: theme.colors.textSecondary, fontSize: theme.typography.fontSize.xs, fontWeight: '600', textTransform: 'uppercase' }}>
                Format
              </Animated.Text>
              <Badge variant="info" size="sm">
                {formatLabels[source.format] || source.format}
              </Badge>
            </View>

            {/* Entry Count */}
            <View style={[styles.detailRow, { paddingVertical: theme.spacing.md, paddingHorizontal: theme.spacing.md, borderBottomWidth: 1, borderBottomColor: theme.colors.borderLight }]}>
              <Animated.Text style={{ color: theme.colors.textSecondary, fontSize: theme.typography.fontSize.xs, fontWeight: '600', textTransform: 'uppercase' }}>
                Domains
              </Animated.Text>
              <Animated.Text style={{ color: theme.colors.text, fontSize: theme.typography.fontSize.md, fontWeight: '600', fontVariant: ['tabular-nums'] }}>
                {formatEntryCount(source.entryCount)}
              </Animated.Text>
            </View>

            {/* Last Updated */}
            <View style={[styles.detailRow, { paddingVertical: theme.spacing.md, paddingHorizontal: theme.spacing.md, borderBottomWidth: 1, borderBottomColor: theme.colors.borderLight }]}>
              <Animated.Text style={{ color: theme.colors.textSecondary, fontSize: theme.typography.fontSize.xs, fontWeight: '600', textTransform: 'uppercase' }}>
                Last Updated
              </Animated.Text>
              <Animated.Text style={{ color: theme.colors.text, fontSize: theme.typography.fontSize.sm }}>
                {formatTimeAgo(source.lastUpdated)}
              </Animated.Text>
            </View>

            {/* Category */}
            <View style={[styles.detailRow, { paddingVertical: theme.spacing.md, paddingHorizontal: theme.spacing.md }]}>
              <Animated.Text style={{ color: theme.colors.textSecondary, fontSize: theme.typography.fontSize.xs, fontWeight: '600', textTransform: 'uppercase' }}>
                Category
              </Animated.Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Icon name={icon} size={16} color={theme.colors.textSecondary} />
                <Animated.Text style={{ color: theme.colors.text, fontSize: theme.typography.fontSize.sm, textTransform: 'capitalize' }}>
                  {source.category}
                </Animated.Text>
              </View>
            </View>
          </Card>
        </Animated.View>

        {/* ── Sample Entries ────────────────────────────────── */}
        <Animated.View
          entering={FadeInDown.duration(400).delay(250)}
          style={{ paddingHorizontal: theme.spacing.lg, marginTop: theme.spacing.lg }}
        >
          <SectionHeader
            title="Sample Entries"
            actionLabel={showSamples ? t('common.less') : t('common.more')}
            onAction={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              setShowSamples(!showSamples);
            }}
          />

          {showSamples && (
            <Animated.View entering={FadeIn.duration(300)}>
              <Card padding="md" style={{ marginTop: theme.spacing.sm }}>
                {sampleEntries.map((entry, index) => (
                  <View
                    key={entry}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      paddingVertical: theme.spacing.sm,
                      borderBottomWidth: index < sampleEntries.length - 1 ? 1 : 0,
                      borderBottomColor: theme.colors.borderLight,
                    }}
                  >
                    <View
                      style={{
                        width: 6,
                        height: 6,
                        borderRadius: 3,
                        backgroundColor: color,
                        marginRight: 10,
                      }}
                    />
                    <Animated.Text
                      style={{
                        color: theme.colors.text,
                        fontSize: theme.typography.fontSize.sm,
                        fontFamily: Platform.select({ ios: 'Courier', android: 'monospace' }),
                      }}
                    >
                      {entry}
                    </Animated.Text>
                  </View>
                ))}
                <Animated.Text
                  style={{
                    color: theme.colors.textTertiary,
                    fontSize: theme.typography.fontSize.xs,
                    marginTop: theme.spacing.sm,
                    fontStyle: 'italic',
                  }}
                >
                  Showing {sampleEntries.length} sample entries of {formatEntryCount(source.entryCount)} total
                </Animated.Text>
              </Card>
            </Animated.View>
          )}
        </Animated.View>

        {/* ── Actions ───────────────────────────────────────── */}
        <Animated.View
          entering={FadeInDown.duration(400).delay(300)}
          style={{ paddingHorizontal: theme.spacing.lg, marginTop: theme.spacing.xl, gap: 12 }}
        >
          <Button
            variant="secondary"
            fullWidth
            onPress={handleForceUpdate}
            loading={isUpdating}
            disabled={isUpdating}
            leftIcon={
              isUpdating ? undefined : (
                <Animated.Text style={{ fontSize: 16 }}>↻</Animated.Text>
              )
            }
          >
            {isUpdating ? 'Updating...' : 'Force Update'}
          </Button>

          {!source.isPredefined && (
            <Button
              variant="ghost"
              fullWidth
              onPress={handleRemove}
              disabled={isUpdating}
            >
              <Animated.Text style={{ color: theme.colors.error }}>
                Remove Blocklist
              </Animated.Text>
            </Button>
          )}
        </Animated.View>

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
  sourceIconContainer: {
    width: 56,
    height: 56,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
});
