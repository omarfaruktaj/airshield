/**
 * Dashboard Screen - The main screen of AirShield.
 *
 * Features:
 * - VPN status banner with ShieldIcon and VpnToggle
 * - Live stats cards: Blocked Today, Data Saved, Active Connections, Blocking Rate
 * - Mini traffic chart showing blocked vs allowed over time
 * - Top 5 blocked domains list
 * - Quick actions: Add custom rule, Toggle DNS encryption
 * - Pull-to-refresh
 * - States: VPN off → "Start Protection" CTA, connecting → animated loading, active → green glow + live stats
 */

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { View, ScrollView, RefreshControl, Pressable, StyleSheet, Dimensions } from 'react-native';
import Animated, {
  FadeInDown,
  FadeInUp,
  SlideInRight,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
  Easing,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useTheme } from '@/presentation/theme/useTheme';
import { useTranslation } from '@infrastructure/i18n/useTranslation';
import { useVpnControl } from '@/presentation/hooks/useVpnControl';
import { useLiveStats } from '@/presentation/hooks/useLiveStats';
import { useVpnStore } from '@/presentation/view-models/useVpnStore';
import {
  useStatsStore,
  selectBlockedToday,
  selectSavedData,
  selectBlockingRate,
} from '@/presentation/view-models/useStatsStore';
import { useDashboardStore } from '@/presentation/view-models/useDashboardStore';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  ShieldIcon,
  VpnToggle,
  StatsCounter,
  MiniChart,
  TrafficGraph,
  Badge,
  Button,
  SectionHeader,
  EmptyState,
  LoadingSkeleton,
  SkeletonGroup,
  Switch,
} from '@/presentation/components/ui';
import { VpnStats } from '@/domain/entities';
import { RouteNames } from '@/shared/types/Navigation';

// Dev mode detection — avoids importing native VpnModule directly
const isDevMockActive = __DEV__;

// ── Dashboard Screen ──────────────────────────────────────────────────

export default function DashboardScreen() {
  const { theme } = useTheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const router = useRouter();

  // VPN control
  const { isActive, isConnecting, shieldState, toggleVpn, error } = useVpnControl();
  const connectedAt = useVpnStore((s) => s.connectedAt);

  // Live stats subscription
  const { refreshStats } = useLiveStats({ enabled: true });

  // Stats
  const currentStats = useStatsStore((s) => s.currentStats);
  const topDomains = useStatsStore((s) => s.topDomains);
  const hourlyHistory = useStatsStore((s) => s.hourlyHistory);
  const isLoading = useStatsStore((s) => s.isLoading);

  // Dashboard state
  const isRefreshing = useDashboardStore((s) => s.isRefreshing);
  const dnsEncryptionEnabled = useDashboardStore((s) => s.dnsEncryptionEnabled);
  const refresh = useDashboardStore((s) => s.refresh);
  const toggleDnsEncryption = useDashboardStore((s) => s.toggleDnsEncryption);

  // Animated glow for active state
  const glowOpacity = useSharedValue(0);

  useEffect(() => {
    if (isActive) {
      glowOpacity.value = withRepeat(
        withSequence(
          withTiming(0.6, { duration: 2000, easing: Easing.inOut(Easing.ease) }),
          withTiming(0.2, { duration: 2000, easing: Easing.inOut(Easing.ease) }),
        ),
        -1,
        false,
      );
    } else {
      glowOpacity.value = withTiming(0, { duration: 500 });
    }
  }, [isActive, glowOpacity]);

  const glowAnimatedStyle = useAnimatedStyle(() => ({
    opacity: glowOpacity.value,
  }));

  // Pull-to-refresh handler
  const handleRefresh = useCallback(async () => {
    await refresh();
    refreshStats();
  }, [refresh, refreshStats]);

  // Format connected time
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!isActive) return;
    const interval = setInterval(() => setNow(Date.now()), 60000);
    return () => clearInterval(interval);
  }, [isActive]);

  const connectedTimeLabel = useMemo(() => {
    if (!connectedAt) return '';
    const diff = now - connectedAt;
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(minutes / 60);
    if (hours > 0) return t('shield.connectedSince', { time: `${hours}h ${minutes % 60}m` });
    return t('shield.connectedSince', { time: `${minutes}m` });
  }, [connectedAt, now, t]);

  // Prepare traffic data for the TrafficGraph
  const trafficData = useMemo(() => {
    if (hourlyHistory.length === 0) {
      // Show empty/zero chart data instead of random mock values
      return Array.from({ length: 24 }, (_, i) => ({
        timestamp: Date.now() - (23 - i) * 3600000,
        blocked: 0,
        allowed: 0,
      }));
    }
    return hourlyHistory.map((h) => ({
      timestamp: Date.now() - (23 - h.hour) * 3600000,
      blocked: h.blocked,
      allowed: h.allowed,
    }));
  }, [hourlyHistory]);

  // Mini chart data for blocked count
  const miniChartData = useMemo(() => trafficData.map((d) => d.blocked), [trafficData]);

  const screenWidth = Dimensions.get('window').width;

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 24 },
        ]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={handleRefresh}
            tintColor={theme.colors.primary}
            colors={[theme.colors.primary]}
          />
        }
      >
        {/* ── VPN Status Banner ────────────────────────────────────── */}
        <Animated.View
          entering={FadeInDown.duration(400)}
          style={[
            styles.vpnBanner,
            {
              backgroundColor: isActive
                ? theme.colors.successLight
                : isConnecting
                  ? theme.colors.warningLight
                  : theme.colors.surfaceSecondary,
              marginHorizontal: theme.spacing.md,
              borderRadius: theme.borderRadius.xl,
              padding: theme.spacing.xl,
            },
          ]}
          accessibilityRole="header"
          accessibilityLabel={
            isActive
              ? t('shield.statusProtected')
              : isConnecting
                ? t('shield.statusConnecting')
                : t('shield.statusUnprotected')
          }
        >
          {/* Glow overlay for active state */}
          {isActive && (
            <Animated.View
              style={[
                StyleSheet.absoluteFillObject,
                {
                  borderRadius: theme.borderRadius.xl,
                  backgroundColor: theme.colors.success,
                },
                glowAnimatedStyle,
              ]}
              pointerEvents="none"
            />
          )}

          <View style={styles.vpnBannerContent}>
            {/* Shield Icon */}
            <View style={styles.shieldContainer}>
              <ShieldIcon state={shieldState} size={64} animated={true} />
            </View>

            {/* Status Text */}
            <View style={styles.vpnStatusText}>
              <Animated.Text
                style={[
                  styles.vpnStatusTitle,
                  {
                    color: isActive
                      ? theme.colors.success
                      : isConnecting
                        ? theme.colors.warning
                        : theme.colors.text,
                    fontSize: theme.typography.fontSize.xxl,
                  },
                ]}
              >
                {isActive
                  ? t('shield.statusProtected')
                  : isConnecting
                    ? t('shield.statusConnecting')
                    : t('shield.statusUnprotected')}
              </Animated.Text>

              <Animated.Text
                style={[
                  styles.vpnStatusSubtitle,
                  {
                    color: theme.colors.textSecondary,
                    fontSize: theme.typography.fontSize.sm,
                    marginTop: theme.spacing.xs,
                  },
                ]}
              >
                {isActive
                  ? connectedTimeLabel
                  : isConnecting
                    ? t('shield.tapToEnable')
                    : t('shield.tapToEnable')}
              </Animated.Text>

              {/* Status Badge */}
              <View style={{ marginTop: theme.spacing.sm }}>
                <Badge
                  variant={isActive ? 'success' : isConnecting ? 'warning' : 'default'}
                  size="sm"
                >
                  {isActive
                    ? t('common.active')
                    : isConnecting
                      ? t('common.loading')
                      : t('common.inactive')}
                </Badge>
              </View>
            </View>

            {/* VPN Toggle */}
            <View style={styles.vpnToggleContainer}>
              <VpnToggle
                isActive={isActive}
                onToggle={toggleVpn}
                isConnecting={isConnecting}
                size={120}
              />
            </View>
          </View>

          {/* Error Message */}
          {error && (
            <Animated.View
              entering={FadeInDown.duration(300)}
              style={[
                styles.errorContainer,
                {
                  backgroundColor: theme.colors.errorLight,
                  borderRadius: theme.borderRadius.md,
                  padding: theme.spacing.sm,
                  marginTop: theme.spacing.sm,
                },
              ]}
            >
              <Animated.Text
                style={{
                  color: theme.colors.error,
                  fontSize: theme.typography.fontSize.sm,
                  textAlign: 'center',
                }}
              >
                {error}
              </Animated.Text>
            </Animated.View>
          )}
        </Animated.View>

        {/* ── DEVELOPMENT MODE Banner ─────────────────────────────── */}
        {isDevMockActive && (
          <Animated.View
            entering={FadeInDown.duration(300)}
            style={{
              marginHorizontal: theme.spacing.md,
              marginTop: theme.spacing.sm,
              backgroundColor: theme.colors.warningLight,
              borderRadius: theme.borderRadius.md,
              padding: theme.spacing.sm,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              borderWidth: 1,
              borderColor: theme.colors.warning + '40',
            }}
            accessibilityRole="alert"
            accessibilityLabel="Development mode active"
          >
            <Animated.Text style={{ fontSize: 14, marginRight: 6 }}>⚠️</Animated.Text>
            <Animated.Text
              style={{
                color: theme.colors.warning,
                fontSize: theme.typography.fontSize.xs,
                fontWeight: '700',
                letterSpacing: 0.5,
                textTransform: 'uppercase',
              }}
            >
              DEVELOPMENT MODE — Using simulated VPN data
            </Animated.Text>
          </Animated.View>
        )}

        {/* ── Start Protection CTA (when VPN is off) ──────────────── */}
        {!isActive && !isConnecting && (
          <Animated.View
            entering={FadeInUp.duration(500).delay(200)}
            style={{ marginHorizontal: theme.spacing.md, marginTop: theme.spacing.lg }}
          >
            <Button variant="primary" size="lg" fullWidth onPress={toggleVpn}>
              {t('shield.enableProtection')}
            </Button>
          </Animated.View>
        )}

        {/* ── Stats Cards ──────────────────────────────────────────── */}
        <Animated.View
          entering={FadeInDown.duration(400).delay(100)}
          style={[
            styles.statsGrid,
            {
              marginHorizontal: theme.spacing.md,
              marginTop: theme.spacing.lg,
              gap: theme.spacing.sm,
            },
          ]}
        >
          <StatsCounter
            value={currentStats.blockedCount}
            label={t('stats.blockedRequests')}
            color={theme.colors.error}
            animateOnChange={isActive}
            style={styles.statsCard}
          />
          <StatsCounter
            value={currentStats.bytesSaved}
            label={t('stats.dataSaved')}
            color={theme.colors.success}
            animateOnChange={isActive}
            style={styles.statsCard}
            formatter={(val) => VpnStats.formatBytes(val)}
          />
          <StatsCounter
            value={currentStats.activeConnections}
            label={t('stats.activeConnections')}
            color={theme.colors.info}
            animateOnChange={isActive}
            style={styles.statsCard}
          />
          <StatsCounter
            value={currentStats.blockRate}
            label={t('stats.blockRate')}
            color={theme.colors.warning}
            animateOnChange={isActive}
            style={styles.statsCard}
          />
        </Animated.View>

        {/* ── Traffic Chart ────────────────────────────────────────── */}
        <Animated.View
          entering={FadeInDown.duration(400).delay(200)}
          style={{
            marginHorizontal: theme.spacing.md,
            marginTop: theme.spacing.lg,
          }}
        >
          <Card padding="md">
            <CardHeader>
              <CardTitle>{t('stats.blockedVsAllowed')}</CardTitle>
            </CardHeader>
            <CardContent>
              {isActive || trafficData.length > 0 ? (
                <TrafficGraph
                  data={trafficData}
                  height={180}
                  width={screenWidth - 80}
                  animated={true}
                />
              ) : (
                <EmptyState title={t('stats.noData')} description={t('stats.noDataDescription')} />
              )}
            </CardContent>
          </Card>
        </Animated.View>

        {/* ── Top Blocked Domains ──────────────────────────────────── */}
        <Animated.View
          entering={FadeInDown.duration(400).delay(300)}
          style={{
            marginHorizontal: theme.spacing.md,
            marginTop: theme.spacing.lg,
          }}
        >
          <SectionHeader
            title={t('stats.topBlockedDomains')}
            actionLabel={t('common.more')}
            onAction={() => {
              router.push('/(tabs)/analytics' as any);
            }}
          />

          <Card padding="none">
            {topDomains.length > 0 ? (
              topDomains
                .slice(0, 5)
                .map((domain, index) => (
                  <DomainRow
                    key={domain.domain}
                    domain={domain.domain}
                    count={domain.count}
                    bytesSaved={domain.bytesSaved}
                    index={index}
                    isLast={index === Math.min(topDomains.length, 5) - 1}
                  />
                ))
            ) : isActive ? (
              <SkeletonGroup>
                <View style={{ padding: theme.spacing.md }}>
                  <LoadingSkeleton variant="text" width="70%" />
                  <LoadingSkeleton variant="text" width="50%" />
                  <LoadingSkeleton variant="text" width="60%" />
                </View>
              </SkeletonGroup>
            ) : (
              <EmptyState
                title={t('shield.noBlockedRequests')}
                description={t('stats.noDataDescription')}
              />
            )}
          </Card>
        </Animated.View>

        {/* ── Quick Actions ────────────────────────────────────────── */}
        <Animated.View
          entering={FadeInDown.duration(400).delay(400)}
          style={{
            marginHorizontal: theme.spacing.md,
            marginTop: theme.spacing.lg,
          }}
        >
          <SectionHeader title={t('shield.quickActions')} />

          <Card padding="none">
            {/* Add Custom Rule */}
            <QuickActionRow
              title={t('filterRules.addRule')}
              subtitle={t('filterRules.blockDomain')}
              onPress={() => {
                router.push('/domain-editor');
              }}
              icon="rule"
              isLast={false}
            />

            {/* DNS Encryption Toggle */}
            <QuickActionRow
              title={t('dns.dnsOverHttps')}
              subtitle={
                dnsEncryptionEnabled ? t('dns.encryptionEnabled') : t('dns.encryptionDisabled')
              }
              onPress={toggleDnsEncryption}
              icon="dns"
              isLast={true}
              trailing={<Switch value={dnsEncryptionEnabled} onValueChange={toggleDnsEncryption} />}
            />
          </Card>
        </Animated.View>

        {/* Bottom Spacer */}
        <View style={{ height: 24 }} />
      </ScrollView>
    </View>
  );
}

// ── Domain Row Component ──────────────────────────────────────────────

interface DomainRowProps {
  domain: string;
  count: number;
  bytesSaved: number;
  index: number;
  isLast: boolean;
}

const DomainRow = React.memo(({ domain, count, bytesSaved, index, isLast }: DomainRowProps) => {
  const { theme } = useTheme();
  const { t } = useTranslation();

  const rankColors = [
    theme.colors.error,
    theme.colors.warning,
    theme.colors.info,
    theme.colors.textTertiary,
    theme.colors.textTertiary,
  ];

  return (
    <Animated.View
      entering={SlideInRight.duration(300).delay(index * 80)}
      style={[
        styles.domainRow,
        {
          paddingHorizontal: theme.spacing.md,
          paddingVertical: theme.spacing.sm,
          borderBottomWidth: isLast ? 0 : 1,
          borderBottomColor: theme.colors.borderLight,
        },
      ]}
      accessibilityRole="none"
      accessibilityLabel={`${domain}: ${count} ${t('stats.blockedRequests')}`}
    >
      {/* Rank */}
      <View
        style={[
          styles.domainRank,
          {
            backgroundColor: rankColors[index] + '20',
            borderRadius: theme.borderRadius.sm,
          },
        ]}
      >
        <Animated.Text
          style={{
            color: rankColors[index],
            fontSize: theme.typography.fontSize.sm,
            fontWeight: '700',
          }}
        >
          {index + 1}
        </Animated.Text>
      </View>

      {/* Domain info */}
      <View style={styles.domainInfo}>
        <Animated.Text
          style={{
            color: theme.colors.text,
            fontSize: theme.typography.fontSize.md,
            fontWeight: '500',
          }}
          numberOfLines={1}
        >
          {domain}
        </Animated.Text>
        <Animated.Text
          style={{
            color: theme.colors.textTertiary,
            fontSize: theme.typography.fontSize.xs,
            marginTop: 2,
          }}
        >
          {VpnStats.formatBytes(bytesSaved)} {t('stats.dataSaved').toLowerCase()}
        </Animated.Text>
      </View>

      {/* Count */}
      <Animated.Text
        style={{
          color: theme.colors.error,
          fontSize: theme.typography.fontSize.md,
          fontWeight: '700',
        }}
      >
        {count.toLocaleString()}
      </Animated.Text>
    </Animated.View>
  );
});

// ── Quick Action Row Component ────────────────────────────────────────

interface QuickActionRowProps {
  title: string;
  subtitle: string;
  onPress: () => void;
  icon: string;
  isLast: boolean;
  trailing?: React.ReactNode;
}

function QuickActionRow({ title, subtitle, onPress, icon, isLast, trailing }: QuickActionRowProps) {
  const { theme } = useTheme();

  const iconMap: Record<string, string> = {
    rule: '🛡️',
    dns: '🔒',
  };

  return (
    <Pressable
      onPress={onPress}
      style={[
        styles.quickActionRow,
        {
          paddingHorizontal: theme.spacing.md,
          paddingVertical: theme.spacing.md,
          borderBottomWidth: isLast ? 0 : 1,
          borderBottomColor: theme.colors.borderLight,
        },
      ]}
      accessibilityRole="button"
      accessibilityLabel={title}
    >
      {/* Icon */}
      <View
        style={[
          styles.quickActionIcon,
          {
            backgroundColor: theme.colors.surfaceSecondary,
            borderRadius: theme.borderRadius.md,
          },
        ]}
      >
        <Animated.Text style={{ fontSize: theme.typography.fontSize.lg }}>
          {iconMap[icon] || '⚙️'}
        </Animated.Text>
      </View>

      {/* Text */}
      <View style={styles.quickActionText}>
        <Animated.Text
          style={{
            color: theme.colors.text,
            fontSize: theme.typography.fontSize.md,
            fontWeight: '600',
          }}
        >
          {title}
        </Animated.Text>
        <Animated.Text
          style={{
            color: theme.colors.textTertiary,
            fontSize: theme.typography.fontSize.xs,
            marginTop: 2,
          }}
        >
          {subtitle}
        </Animated.Text>
      </View>

      {/* Trailing element */}
      {trailing || (
        <Animated.Text
          style={{
            color: theme.colors.textTertiary,
            fontSize: theme.typography.fontSize.xl,
          }}
        >
          ›
        </Animated.Text>
      )}
    </Pressable>
  );
}

// ── Styles ────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
  },
  vpnBanner: {
    position: 'relative',
    overflow: 'hidden',
  },
  vpnBannerContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  shieldContainer: {
    marginRight: 12,
  },
  vpnStatusText: {
    flex: 1,
  },
  vpnStatusTitle: {
    fontWeight: '700',
  },
  vpnStatusSubtitle: {
    fontWeight: '400',
  },
  vpnToggleContainer: {
    marginLeft: 8,
  },
  errorContainer: {
    // Styled inline
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  statsCard: {
    width: '48%',
    marginBottom: 8,
  },
  domainRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  domainRank: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  domainInfo: {
    flex: 1,
  },
  quickActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  quickActionIcon: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  quickActionText: {
    flex: 1,
  },
});
