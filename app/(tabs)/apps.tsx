/**
 * Apps Screen - Per-app VPN control screen.
 *
 * Features:
 * - Search bar for filtering apps
 * - Filter chips: All / Protected / Bypassed
 * - List of installed apps with toggle and profile selector
 * - Batch actions: Protect All, Bypass None
 * - Loading state while scanning apps
 * - Empty state when no apps found
 */

import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Alert,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import Animated, { FadeIn, FadeInDown, Layout, SlideInRight } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { useTheme } from '@/presentation/theme/useTheme';
import { useTranslation } from '@/infrastructure/i18n/useTranslation';
import { useAppProfiles } from '@/presentation/hooks/useAppProfiles';
import { AppInfo } from '@/presentation/view-models/useAppProfileStore';
import { FilterProfile } from '@/domain/types/enums';
import {
  SearchBar,
  ToggleChip,
  Switch,
  Badge,
  Button,
  EmptyState,
  LoadingSkeleton,
  SkeletonGroup,
  Card,
  SectionHeader,
} from '@/presentation/components/ui';
import { Icon } from '@/presentation/components/ui/Icon';

// ── Profile Config ─────────────────────────────────────────────────────

const profileConfig: Record<FilterProfile, { label: string; color: string; icon: 'shield' | 'lock' | 'unlock' }> = {
  [FilterProfile.Default]: { label: 'Default', color: '#10b981', icon: 'shield' },
  [FilterProfile.Strict]: { label: 'Strict', color: '#f59e0b', icon: 'lock' },
  [FilterProfile.None]: { label: 'Bypass', color: '#6b7280', icon: 'unlock' },
};

// ── App Item Component ─────────────────────────────────────────────────

function AppItem({
  app,
  onToggleBypass,
  onSetProfile,
}: {
  app: AppInfo;
  onToggleBypass: () => void;
  onSetProfile: (profile: FilterProfile) => void;
}) {
  const { theme } = useTheme();
  const [showProfiles, setShowProfiles] = useState(false);
  const config = profileConfig[app.filterProfile];

  const isBypassed = app.filterProfile === FilterProfile.None;

  return (
    <Animated.View entering={FadeInDown.duration(250).springify()} layout={Layout.springify()}>
      <Card padding="md" style={{ marginBottom: theme.spacing.xs }}>
        <View style={styles.appItem}>
          {/* App Icon */}
          <View
            style={[
              styles.appIconContainer,
              {
                backgroundColor: isBypassed ? theme.colors.surfaceTertiary : config?.color + '20',
                borderRadius: theme.borderRadius.lg,
              },
            ]}
          >
            <Animated.Text style={{ fontSize: 24 }}>{app.icon}</Animated.Text>
          </View>

          {/* App Info */}
          <View style={styles.appInfo}>
            <Animated.Text
              style={[
                styles.appName,
                {
                  color: isBypassed ? theme.colors.textTertiary : theme.colors.text,
                  fontSize: theme.typography.fontSize.md,
                },
              ]}
              numberOfLines={1}
            >
              {app.appName}
            </Animated.Text>
            <View style={styles.appMeta}>
              <Animated.Text
                style={{ color: theme.colors.textTertiary, fontSize: theme.typography.fontSize.xs }}
                numberOfLines={1}
              >
                {app.bundleId}
              </Animated.Text>

              <Badge
                variant={
                  isBypassed
                    ? 'default'
                    : app.filterProfile === FilterProfile.Strict
                      ? 'warning'
                      : 'success'
                }
                size="sm"
              >
                <Icon name={config.icon} size={14} color={config.color} strokeWidth={2.5} /> {config.label}
              </Badge>
            </View>
          </View>

          {/* Toggle */}
          <Switch
            value={!isBypassed}
            onValueChange={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              onToggleBypass();
            }}
            label=""
            color={config?.color || theme.colors.primary}
          />
        </View>

        {/* Expandable Profile Selector */}
        {showProfiles && (
          <Animated.View
            entering={FadeIn.duration(200)}
            style={[styles.profileSelector, { marginTop: theme.spacing.sm, gap: theme.spacing.sm }]}
          >
            {Object.entries(profileConfig).map(([key, cfg]) => {
              const profile = key as FilterProfile;
              const isSelected = app.filterProfile === profile;
              return (
                <Pressable
                  key={key}
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    onSetProfile(profile);
                    setShowProfiles(false);
                  }}
                  style={[
                    styles.profileOption,
                    {
                      backgroundColor: isSelected
                        ? cfg.color + '20'
                        : theme.colors.surfaceSecondary,
                      borderColor: isSelected ? cfg.color : theme.colors.border,
                      borderRadius: theme.borderRadius.md,
                      paddingVertical: theme.spacing.sm,
                      paddingHorizontal: theme.spacing.md,
                    },
                  ]}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: isSelected }}
                  accessibilityLabel={cfg.label}
                >
                  <Icon name={cfg.icon} size={20} color={isSelected ? cfg.color : theme.colors.textSecondary} />
                  <Animated.Text
                    style={{
                      color: isSelected ? cfg.color : theme.colors.textSecondary,
                      fontSize: theme.typography.fontSize.sm,
                      fontWeight: isSelected ? '600' : '400',
                      marginLeft: 6,
                    }}
                  >
                    {cfg.label}
                  </Animated.Text>
                </Pressable>
              );
            })}
          </Animated.View>
        )}

        {/* Quick Profile Toggle Row */}
        <View style={[styles.quickProfileRow, { marginTop: theme.spacing.sm }]}>
          <Pressable
            onPress={() => setShowProfiles(!showProfiles)}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Set filter profile"
          >
            <Animated.Text
              style={{
                color: theme.colors.primary,
                fontSize: theme.typography.fontSize.xs,
                fontWeight: '600',
              }}
            >
              {showProfiles ? '▲ Hide Profiles' : '▼ Set Profile'}
            </Animated.Text>
          </Pressable>
        </View>
      </Card>
    </Animated.View>
  );
}

// ── Loading Skeleton ───────────────────────────────────────────────────

function AppListSkeleton() {
  return (
    <SkeletonGroup>
      {[1, 2, 3, 4, 5, 6].map((i) => (
        <LoadingSkeleton key={i} variant="card" height={88} style={{ marginBottom: 4 }} />
      ))}
    </SkeletonGroup>
  );
}

// ── Main Screen ────────────────────────────────────────────────────────

export default function AppsScreen() {
  const { theme } = useTheme();
  const { t } = useTranslation();
  const apps = useAppProfiles();

  const [refreshing, setRefreshing] = useState(false);

  // Fetch apps on mount
  useEffect(() => {
    apps.fetchApps();
  }, []);

  // Pull-to-refresh
  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await apps.fetchApps();
    setRefreshing(false);
  }, [apps.fetchApps]);

  // Handle toggle bypass
  const handleToggleBypass = useCallback(
    (bundleId: string) => {
      apps.toggleAppBypass(bundleId);
    },
    [apps.toggleAppBypass],
  );

  // Handle set profile
  const handleSetProfile = useCallback(
    (bundleId: string, profile: FilterProfile) => {
      apps.setFilterProfile(bundleId, profile);
    },
    [apps.setFilterProfile],
  );

  // Batch protect all
  const handleProtectAll = useCallback(() => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    apps.protectAll();
    Alert.alert('Success', 'All apps are now protected.');
  }, [apps.protectAll]);

  // Batch bypass none
  const handleBypassNone = useCallback(() => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    apps.bypassNone();
    Alert.alert('Success', 'All bypasses removed.');
  }, [apps.bypassNone]);

  // Render each app item
  const renderAppItem = useCallback(
    ({ item }: { item: AppInfo }) => (
      <AppItem
        app={item}
        onToggleBypass={() => handleToggleBypass(item.bundleId)}
        onSetProfile={(profile) => handleSetProfile(item.bundleId, profile)}
      />
    ),
    [handleToggleBypass, handleSetProfile],
  );

  // Key extractor
  const keyExtractor = useCallback((item: AppInfo) => item.bundleId, []);

  // Filter options
  const filterOptions: { mode: 'all' | 'protected' | 'bypassed'; label: string; count: number }[] =
    [
      { mode: 'all', label: 'All', count: apps.apps.length },
      { mode: 'protected', label: 'Protected', count: apps.protectedCount },
      { mode: 'bypassed', label: 'Bypassed', count: apps.bypassedCount },
    ];

  // ── Loading State ──────────────────────────────────────────────────
  if (apps.isLoading && apps.apps.length === 0) {
    return (
      <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
        {/* Header */}
        <View
          style={[
            styles.header,
            {
              paddingHorizontal: theme.spacing.lg,
              paddingTop: theme.spacing.md,
              paddingBottom: theme.spacing.sm,
            },
          ]}
        >
          <Animated.Text
            entering={FadeIn.duration(300)}
            style={{ color: theme.colors.text, fontSize: theme.typography.fontSize.xxl, fontWeight: '700' }}
          >
            App Control
          </Animated.Text>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: theme.spacing.sm,
              marginTop: theme.spacing.xs,
            }}
          >
            <ActivityIndicator size="small" color={theme.colors.primary} />
            <Animated.Text
              style={{ color: theme.colors.textSecondary, fontSize: theme.typography.fontSize.sm }}
            >
              Scanning installed apps...
            </Animated.Text>
          </View>
        </View>

        <View style={{ flex: 1, paddingHorizontal: theme.spacing.lg }}>
          <AppListSkeleton />
        </View>
      </View>
    );
  }

  // ── Main Render ─────────────────────────────────────────────────────
  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      {/* Header */}
      <View
        style={[
          styles.header,
          {
            paddingHorizontal: theme.spacing.lg,
            paddingTop: theme.spacing.md,
            paddingBottom: theme.spacing.sm,
          },
        ]}
      >
        <Animated.Text
          entering={FadeIn.duration(300)}
          style={{ color: theme.colors.text, fontSize: theme.typography.fontSize.xxl, fontWeight: '700' }}
        >
          App Control
        </Animated.Text>
        <Animated.Text
          entering={FadeIn.duration(300).delay(100)}
          style={{ color: theme.colors.textSecondary, fontSize: theme.typography.fontSize.sm }}
        >
          Manage per-app VPN protection
        </Animated.Text>
      </View>

      {/* Search Bar */}
      <View style={{ paddingHorizontal: theme.spacing.lg, marginBottom: theme.spacing.sm }}>
        <SearchBar
          value={apps.searchQuery}
          onChangeText={apps.searchApps}
          placeholder="Search apps..."
        />
      </View>

      {/* Stats Summary */}
      <View
        style={[
          styles.statsRow,
          {
            paddingHorizontal: theme.spacing.lg,
            gap: theme.spacing.sm,
            marginBottom: theme.spacing.sm,
          },
        ]}
      >
        <View
          style={[
            styles.statCard,
            {
              backgroundColor: theme.colors.surface,
              borderColor: theme.colors.border,
              borderRadius: theme.borderRadius.md,
            },
          ]}
        >
          <Animated.Text
            style={{ color: theme.colors.primary, fontSize: theme.typography.fontSize.lg, fontWeight: '700' }}
          >
            {apps.protectedCount}
          </Animated.Text>
          <Animated.Text style={{ color: theme.colors.textSecondary, fontSize: theme.typography.fontSize.xs }}>
            Protected
          </Animated.Text>
        </View>
        <View
          style={[
            styles.statCard,
            {
              backgroundColor: theme.colors.surface,
              borderColor: theme.colors.border,
              borderRadius: theme.borderRadius.md,
            },
          ]}
        >
          <Animated.Text
            style={{
              color: theme.colors.textTertiary,
              fontSize: theme.typography.fontSize.lg,
              fontWeight: '700',
            }}
          >
            {apps.bypassedCount}
          </Animated.Text>
          <Animated.Text style={{ color: theme.colors.textSecondary, fontSize: theme.typography.fontSize.xs }}>
            Bypassed
          </Animated.Text>
        </View>
        <View
          style={[
            styles.statCard,
            {
              backgroundColor: theme.colors.surface,
              borderColor: theme.colors.border,
              borderRadius: theme.borderRadius.md,
            },
          ]}
        >
          <Animated.Text
            style={{ color: theme.colors.text, fontSize: theme.typography.fontSize.lg, fontWeight: '700' }}
          >
            {apps.apps.length}
          </Animated.Text>
          <Animated.Text style={{ color: theme.colors.textSecondary, fontSize: theme.typography.fontSize.xs }}>
            Total
          </Animated.Text>
        </View>
      </View>

      {/* Filter Chips */}
      <View
        style={[
          styles.filterChips,
          {
            paddingHorizontal: theme.spacing.lg,
            gap: theme.spacing.sm,
            marginBottom: theme.spacing.sm,
          },
        ]}
      >
        {filterOptions.map((opt) => (
          <ToggleChip
            key={opt.mode}
            label={`${opt.label} (${opt.count})`}
            selected={apps.filterMode === opt.mode}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              apps.setFilterMode(opt.mode);
            }}
          />
        ))}
      </View>

      {/* Batch Actions */}
      <View
        style={[
          styles.batchActions,
          {
            paddingHorizontal: theme.spacing.lg,
            gap: theme.spacing.sm,
            marginBottom: theme.spacing.sm,
          },
        ]}
      >
        <Button variant="outline" size="sm" onPress={handleProtectAll} style={{ flex: 1 }}>
          🛡️ Protect All
        </Button>
        <Button variant="outline" size="sm" onPress={handleBypassNone} style={{ flex: 1 }}>
          🔓 Bypass None
        </Button>
      </View>

      {/* App List */}
      <View style={{ flex: 1, paddingHorizontal: theme.spacing.lg }}>
        {apps.filteredApps.length === 0 ? (
          <EmptyState
            icon={<Animated.Text style={{ fontSize: 48 }}>📱</Animated.Text>}
            title="No apps found"
            description={
              apps.searchQuery ? 'No installed apps match your search' : 'No apps to display'
            }
          />
        ) : (
          <FlatList
            data={apps.filteredApps}
            keyExtractor={keyExtractor}
            renderItem={renderAppItem}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingBottom: 40 }}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={onRefresh}
                tintColor={theme.colors.primary}
              />
            }
            ItemSeparatorComponent={() => <View style={{ height: 2 }} />}
          />
        )}
      </View>
    </View>
  );
}

// ── Styles ─────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {},
  statsRow: {
    flexDirection: 'row',
  },
  statCard: {
    flex: 1,
    alignItems: 'center',
    borderWidth: 1,
    paddingVertical: 10,
    paddingHorizontal: 8,
  },
  filterChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  batchActions: {
    flexDirection: 'row',
  },
  appItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  appIconContainer: {
    width: 48,
    height: 48,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  appInfo: {
    flex: 1,
    justifyContent: 'center',
  },
  appName: {
    fontWeight: '600',
  },
  appMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 2,
  },
  profileSelector: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  profileOption: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
  },
  quickProfileRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
});
