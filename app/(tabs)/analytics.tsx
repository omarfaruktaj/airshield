/**
 * Analytics Screen - Detailed analytics with interactive charts.
 *
 * Features:
 * - Time range selector (Day / Week / Month / Year)
 * - Large interactive traffic chart (blocked vs allowed)
 * - Stats cards: Total blocked, Data saved, Blocking rate, Threats stopped
 * - Top 10 blocked domains with bar chart
 * - Per-app breakdown with pie chart
 * - Threat categories breakdown
 * - Bandwidth saved trend
 * - Share/Export analytics button
 * - Uses victory-native for charts
 */

import React, { useCallback, useMemo } from 'react';
import { ScrollView, View, StyleSheet, Dimensions, Pressable, Share, FlatList } from 'react-native';
import Animated, { FadeInDown, FadeIn } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import Svg, { Rect, Text as SvgText, G, Circle, Line } from 'react-native-svg';
import { useTheme } from '@/presentation/theme/useTheme';
import { useTranslation } from '@infrastructure/i18n/useTranslation';
import { useAnalytics } from '@/presentation/hooks/useAnalytics';
import type { AnalyticsTimeRange } from '@/presentation/view-models/useAnalyticsStore';
import {
  SectionHeader,
  Card,
  CardContent,
  Badge,
  Button,
  ToggleChip,
  EmptyState,
  LoadingSkeleton,
  SkeletonGroup,
  ProgressBar,
  StatsCounter,
  TrafficGraph,
  MiniChart,
} from '@/presentation/components/ui';
import { ThemeTokens } from '@/presentation/theme/themes';
import { Icon } from '@/presentation/components/ui/Icon';

// ── Time Range Options ───────────────────────────────────────────────

const TIME_RANGES: { value: AnalyticsTimeRange; label: string }[] = [
  { value: 'day', label: 'Day' },
  { value: 'week', label: 'Week' },
  { value: 'month', label: 'Month' },
  { value: 'year', label: 'Year' },
];

// ── Bar Chart Component ──────────────────────────────────────────────

function DomainBarChart({
  data,
  width,
  theme,
}: {
  data: { domain: string; count: number }[];
  width: number;
  theme: ThemeTokens;
}) {
  const chartHeight = 200;
  const barHeight = 16;
  const barGap = 4;
  const labelWidth = 120;
  const countWidth = 50;
  const barAreaWidth = width - labelWidth - countWidth - 16;

  const maxCount = Math.max(...data.map((d) => d.count), 1);

  return (
    <View style={{ width, minHeight: chartHeight }}>
      {data.map((item, index) => {
        const barWidth = (item.count / maxCount) * barAreaWidth;
        const y = index * (barHeight + barGap) + 8;

        return (
          <View
            key={item.domain}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              marginBottom: barGap,
            }}
          >
            <Animated.Text
              style={{
                width: labelWidth,
                fontSize: theme.typography.fontSize.xs,
                color: theme.colors.mutedForeground,
                fontWeight: '500',
              }}
              numberOfLines={1}
            >
              {item.domain}
            </Animated.Text>
            <View
              style={{
                flex: 1,
                height: barHeight,
                backgroundColor: theme.colors.muted,
                borderRadius: barHeight / 2,
                overflow: 'hidden',
              }}
            >
              <Animated.View
                entering={FadeIn.duration(600).delay(index * 80)}
                style={{
                  height: barHeight,
                  width: Math.max(barWidth, 4),
                  backgroundColor: theme.colors.primary,
                  borderRadius: barHeight / 2,
                }}
              />
            </View>
            <Animated.Text
              style={{
                width: countWidth,
                fontSize: theme.typography.fontSize.xs,
                color: theme.colors.foreground,
                fontWeight: '600',
                textAlign: 'right',
                fontVariant: ['tabular-nums'],
              }}
            >
              {item.count.toLocaleString()}
            </Animated.Text>
          </View>
        );
      })}
    </View>
  );
}

// ── Pie Chart Component ──────────────────────────────────────────────

function SimplePieChart({
  data,
  size,
  theme,
}: {
  data: { category: string; percentage: number; color: string }[];
  size: number;
  theme: ThemeTokens;
}) {
  const center = size / 2;
  const radius = size / 2 - 4;
  const strokeWidth = 20;

  let currentAngle = -90; // Start from top

  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size}>
        {/* Background circle */}
        <Circle
          cx={center}
          cy={center}
          r={radius - strokeWidth / 2}
          fill="none"
          stroke={theme.colors.muted}
          strokeWidth={strokeWidth}
        />

        {/* Segments */}
        {data.map((segment, index) => {
          const circumference = 2 * Math.PI * (radius - strokeWidth / 2);
          const segmentLength = (segment.percentage / 100) * circumference;
          const strokeDasharray = `${segmentLength} ${circumference - segmentLength}`;
          const rotation = currentAngle;
          currentAngle += (segment.percentage / 100) * 360;

          return (
            <Circle
              key={segment.category}
              cx={center}
              cy={center}
              r={radius - strokeWidth / 2}
              fill="none"
              stroke={segment.color}
              strokeWidth={strokeWidth}
              strokeDasharray={strokeDasharray}
              rotation={rotation}
              originX={center}
              originY={center}
            />
          );
        })}
      </Svg>
    </View>
  );
}

// ── Main Component ───────────────────────────────────────────────────

export default function AnalyticsScreen() {
  const { theme } = useTheme();
  const { t } = useTranslation();
  const analytics = useAnalytics();
  const router = useRouter();
  const screenWidth = Dimensions.get('window').width;

  // ── Threat category colors ─────────────────────────────────────────

  const threatColors = useMemo(
    () => [
      theme.colors.primary,
      theme.colors.accent,
      theme.colors.destructive,
      theme.colors.warning,
      theme.colors.info,
    ],
    [
      theme.colors.primary,
      theme.colors.accent,
      theme.colors.destructive,
      theme.colors.warning,
      theme.colors.info,
    ],
  );

  const threatDataWithColors = useMemo(
    () =>
      analytics.threatStats.map((stat, i) => ({
        ...stat,
        color: threatColors[i % threatColors.length],
      })),
    [analytics.threatStats, threatColors],
  );

  // ── Handlers ───────────────────────────────────────────────────────

  const handleTimeRangeChange = useCallback(
    (range: AnalyticsTimeRange) => {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      analytics.setTimeRange(range);
    },
    [analytics],
  );

  const handleShare = useCallback(async () => {
    try {
      await Share.share({
        title: 'AirShield Analytics',
        message: `AirShield Stats:\n- Blocked: ${analytics.totalBlocked.toLocaleString()}\n- Data Saved: ${analytics.formattedBandwidthSaved}\n- Blocking Rate: ${analytics.blockingRate}%`,
      });
    } catch {
      // Share failed
    }
  }, [analytics]);

  // ── Loading State ──────────────────────────────────────────────────

  if (analytics.isLoading) {
    return (
      <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
        <View style={{ padding: theme.spacing.lg }}>
          <SkeletonGroup>
            <LoadingSkeleton variant="card" height={48} />
            <LoadingSkeleton variant="rectangle" height={200} />
            <LoadingSkeleton variant="card" height={100} />
            <LoadingSkeleton variant="card" height={100} />
          </SkeletonGroup>
        </View>
      </View>
    );
  }

  // ── Empty State ────────────────────────────────────────────────────

  if (analytics.totalBlocked === 0 && analytics.chartData.length === 0) {
    return (
      <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
        <EmptyState
          icon={<Icon name="shield-off" size={48} color={theme.colors.mutedForeground} />}
          title="Start Your Protection"
          description="Enable the AirShield VPN on the Dashboard to start blocking trackers and generating detailed analytics reports."
          actionLabel="Go to Dashboard"
          onAction={() => router.push('/')}
        />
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
      >
        {/* ── Header & Time Range Selector ────────────────────── */}
        <Animated.View
          entering={FadeInDown.duration(300)}
          style={{ paddingHorizontal: theme.spacing.lg, paddingTop: theme.spacing.lg }}
        >
          <View style={styles.timeRangeRow}>
            {TIME_RANGES.map((range) => (
              <ToggleChip
                key={range.value}
                label={range.label}
                selected={analytics.timeRange === range.value}
                onPress={() => handleTimeRangeChange(range.value)}
              />
            ))}
          </View>
        </Animated.View>

        {/* ── Stats Cards ─────────────────────────────────────── */}
        <Animated.View
          entering={FadeInDown.duration(300).delay(50)}
          style={{ paddingHorizontal: theme.spacing.lg, paddingTop: theme.spacing.md }}
        >
          <View style={styles.statsGrid}>
            <View style={styles.statCard}>
              <StatsCounter
                value={analytics.totalBlocked}
                label="Total Blocked"
                color={theme.colors.primary}
              />
            </View>
            <View style={styles.statCard}>
              <StatsCounter
                value={analytics.bandwidthSaved}
                label="Data Saved"
                color={theme.colors.accent}
              />
            </View>
            <View style={styles.statCard}>
              <StatsCounter
                value={analytics.blockingRate}
                label="Blocking Rate"
                color={theme.colors.destructive}
              />
            </View>
            <View style={styles.statCard}>
              <StatsCounter
                value={analytics.threatStats.reduce((sum, t) => sum + t.count, 0)}
                label="Threats Stopped"
                color={theme.colors.warning}
              />
            </View>
          </View>
        </Animated.View>

        {/* ── Traffic Chart ───────────────────────────────────── */}
        <Animated.View
          entering={FadeInDown.duration(300).delay(100)}
          style={{ paddingHorizontal: theme.spacing.lg, paddingTop: theme.spacing.lg }}
        >
          <SectionHeader title="Blocked vs Allowed" />
          <Card padding="md" style={{ marginTop: theme.spacing.sm }}>
            <CardContent>
              <TrafficGraph
                data={analytics.chartData.map((d) => ({
                  timestamp: d.timestamp,
                  blocked: d.blocked,
                  allowed: d.allowed,
                }))}
                height={220}
                animated
              />
            </CardContent>
          </Card>
        </Animated.View>

        {/* ── Top Blocked Domains ─────────────────────────────── */}
        {analytics.topDomains.length > 0 && (
          <Animated.View
            entering={FadeInDown.duration(300).delay(150)}
            style={{ paddingHorizontal: theme.spacing.lg, paddingTop: theme.spacing.lg }}
          >
            <SectionHeader
              title="Top Blocked Domains"
              actionLabel="See All"
              onAction={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                router.push('/domain-editor');
              }}
            />
            <Card padding="md" style={{ marginTop: theme.spacing.sm }}>
              <CardContent>
                <DomainBarChart
                  data={analytics.topDomains.slice(0, 10)}
                  width={screenWidth - 64}
                  theme={theme}
                />
              </CardContent>
            </Card>
          </Animated.View>
        )}

        {/* ── Per-App Breakdown ───────────────────────────────── */}
        {analytics.appBreakdown.length > 0 && (
          <Animated.View
            entering={FadeInDown.duration(300).delay(200)}
            style={{ paddingHorizontal: theme.spacing.lg, paddingTop: theme.spacing.lg }}
          >
            <SectionHeader title="Per-App Breakdown" />
            <Card padding="md" style={{ marginTop: theme.spacing.sm }}>
              <CardContent>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
                  <SimplePieChart
                    data={analytics.appBreakdown.slice(0, 5).map((app, i) => ({
                      category: app.appName,
                      percentage: Math.round(
                        (app.blockedCount /
                          Math.max(
                            analytics.appBreakdown.reduce((s, a) => s + a.blockedCount, 0),
                            1,
                          )) *
                          100,
                      ),
                      color: threatColors[i % threatColors.length] || theme.colors.primary,
                    }))}
                    size={120}
                    theme={theme}
                  />
                  <View style={{ flex: 1, gap: 6 }}>
                    {analytics.appBreakdown.slice(0, 5).map((app, i) => (
                      <View
                        key={app.bundleId}
                        style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}
                      >
                        <View
                          style={{
                            width: 10,
                            height: 10,
                            borderRadius: 5,
                            backgroundColor: threatColors[i % threatColors.length],
                          }}
                        />
                        <Animated.Text
                          style={{
                            flex: 1,
                            fontSize: theme.typography.fontSize.sm,
                            color: theme.colors.foreground,
                            fontWeight: '500',
                          }}
                          numberOfLines={1}
                        >
                          {app.appName}
                        </Animated.Text>
                        <Animated.Text
                          style={{
                            fontSize: theme.typography.fontSize.xs,
                            color: theme.colors.mutedForeground,
                            fontVariant: ['tabular-nums'],
                          }}
                        >
                          {app.blockedCount.toLocaleString()}
                        </Animated.Text>
                      </View>
                    ))}
                  </View>
                </View>
              </CardContent>
            </Card>
          </Animated.View>
        )}

        {/* ── Threat Categories ───────────────────────────────── */}
        {analytics.threatStats.length > 0 && (
          <Animated.View
            entering={FadeInDown.duration(300).delay(250)}
            style={{ paddingHorizontal: theme.spacing.lg, paddingTop: theme.spacing.lg }}
          >
            <SectionHeader title="Threat Categories" />
            <Card padding="md" style={{ marginTop: theme.spacing.sm }}>
              <CardContent>
                <View style={{ gap: 12 }}>
                  {analytics.threatStats.map((stat, i) => (
                    <View key={stat.category}>
                      <View
                        style={{
                          flexDirection: 'row',
                          justifyContent: 'space-between',
                          marginBottom: 4,
                        }}
                      >
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                          <View
                            style={{
                              width: 10,
                              height: 10,
                              borderRadius: 5,
                              backgroundColor: threatColors[i % threatColors.length],
                            }}
                          />
                          <Animated.Text
                            style={{
                              fontSize: theme.typography.fontSize.sm,
                              color: theme.colors.foreground,
                              fontWeight: '500',
                            }}
                          >
                            {stat.category}
                          </Animated.Text>
                        </View>
                        <Animated.Text
                          style={{
                            fontSize: theme.typography.fontSize.sm,
                            color: theme.colors.mutedForeground,
                            fontVariant: ['tabular-nums'],
                          }}
                        >
                          {stat.count.toLocaleString()} ({stat.percentage}%)
                        </Animated.Text>
                      </View>
                      <ProgressBar
                        progress={stat.percentage / 100}
                        color={threatColors[i % threatColors.length]}
                        animated
                        height={6}
                      />
                    </View>
                  ))}
                </View>
              </CardContent>
            </Card>
          </Animated.View>
        )}

        {/* ── Bandwidth Saved Trend ───────────────────────────── */}
        <Animated.View
          entering={FadeInDown.duration(300).delay(300)}
          style={{ paddingHorizontal: theme.spacing.lg, paddingTop: theme.spacing.lg }}
        >
          <SectionHeader title="Bandwidth Saved Trend" />
          <Card padding="md" style={{ marginTop: theme.spacing.sm }}>
            <CardContent>
              <MiniChart
                data={analytics.chartData.map((d) => d.bytesSaved)}
                color={theme.colors.success}
                height={80}
                width={screenWidth - 64}
              />
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 }}>
                <Animated.Text
                  style={{
                    fontSize: theme.typography.fontSize.xs,
                    color: theme.colors.mutedForeground,
                  }}
                >
                  {analytics.timeRange === 'day'
                    ? '24h ago'
                    : analytics.timeRange === 'week'
                      ? '7d ago'
                      : analytics.timeRange === 'month'
                        ? '30d ago'
                        : '12m ago'}
                </Animated.Text>
                <Animated.Text
                  style={{
                    fontSize: theme.typography.fontSize.sm,
                    color: theme.colors.success,
                    fontWeight: '600',
                  }}
                >
                  {analytics.formattedBandwidthSaved} saved
                </Animated.Text>
              </View>
            </CardContent>
          </Card>
        </Animated.View>

        {/* ── Share/Export Button ─────────────────────────────── */}
        <Animated.View
          entering={FadeInDown.duration(300).delay(350)}
          style={{ paddingHorizontal: theme.spacing.lg, paddingTop: theme.spacing.xl }}
        >
          <Button
            variant="secondary"
            fullWidth
            onPress={handleShare}
            leftIcon={<Icon name="upload" size={16} color={theme.colors.textInverse} />}
          >
            Share Analytics
          </Button>
        </Animated.View>
      </ScrollView>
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
  timeRangeRow: {
    flexDirection: 'row',
    gap: 8,
    flexWrap: 'wrap',
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  statCard: {
    flex: 1,
    minWidth: '45%',
  },
});
