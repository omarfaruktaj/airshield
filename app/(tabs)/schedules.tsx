/**
 * Schedules Screen - Schedule management with CRUD operations.
 *
 * Features:
 * - List of schedule rules with name, time range, days
 * - Enable/disable toggle per schedule
 * - Add schedule FAB
 * - Edit schedule via modal navigation
 * - Swipe to delete
 * - Empty state
 */

import React, { useCallback, useState } from 'react';
import {
  ScrollView,
  View,
  StyleSheet,
  FlatList,
  Pressable,
  Alert,
  StatusBar,
} from 'react-native';
import Animated, { FadeInDown, FadeIn, SlideInRight, SlideOutRight, Layout } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import { useTheme, ThemeTokens } from '@/presentation/theme/useTheme';
import { useTranslation } from '@/infrastructure/i18n/useTranslation';
import { useSchedules } from '@/presentation/hooks/useSchedules';
import { ScheduleRule } from '@/domain/entities/ScheduleRule';
import { ScheduleAction, DayOfWeek } from '@/domain/types/enums';
import {
  SectionHeader,
  ListItem,
  Switch,
  Badge,
  Button,
  Card,
  CardContent,
  Modal,
  EmptyState,
  LoadingSkeleton,
  SkeletonGroup,
  ToggleChip,
} from '@/presentation/components/ui';

// ── Day Labels Map ───────────────────────────────────────────────────

const DAY_LABELS: Record<number, string> = {
  [DayOfWeek.Monday]: 'Mon',
  [DayOfWeek.Tuesday]: 'Tue',
  [DayOfWeek.Wednesday]: 'Wed',
  [DayOfWeek.Thursday]: 'Thu',
  [DayOfWeek.Friday]: 'Fri',
  [DayOfWeek.Saturday]: 'Sat',
  [DayOfWeek.Sunday]: 'Sun',
};

const DAY_ORDER = [1, 2, 3, 4, 5, 6, 0]; // Mon-Sun display order

// ── Schedule Card Component ──────────────────────────────────────────

function ScheduleCard({
  schedule,
  onToggle,
  onEdit,
  onDelete,
  theme,
}: {
  schedule: ScheduleRule;
  onToggle: (id: string) => void;
  onEdit: (id: string) => void;
  onDelete: (id: string) => void;
  theme: ThemeTokens;
}) {
  const actionLabel =
    schedule.action === ScheduleAction.Start ? 'Start VPN' : 'Stop VPN';

  const daysText = schedule.daysLabel;

  const handleDelete = useCallback(() => {
    Alert.alert(
      'Delete Schedule',
      `Are you sure you want to delete "${schedule.name}"?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
            onDelete(schedule.id);
          },
        },
      ]
    );
  }, [schedule.id, schedule.name, onDelete]);

  return (
    <Animated.View
      entering={SlideInRight.duration(300)}
      exiting={SlideOutRight.duration(300)}
      layout={Layout.springify()}
    >
      <Card padding="md" style={{ opacity: schedule.isEnabled ? 1 : 0.6 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <View style={{ flex: 1 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 }}>
              <Animated.Text
                style={{
                  fontSize: theme.typography.fontSize.lg,
                  fontWeight: '600',
                  color: theme.colors.foreground,
                }}
              >
                {schedule.name}
              </Animated.Text>
              <Badge variant={schedule.isEnabled ? 'success' : 'default'} size="sm">
                {schedule.isEnabled ? 'Active' : 'Inactive'}
              </Badge>
            </View>

            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 }}>
              <Animated.Text style={{ fontSize: 12, color: theme.colors.mutedForeground }}>⏰</Animated.Text>
              <Animated.Text
                style={{
                  fontSize: theme.typography.fontSize.sm,
                  color: theme.colors.mutedForeground,
                  fontVariant: ['tabular-nums'],
                }}
              >
                {schedule.startTime} – {schedule.endTime}
              </Animated.Text>
            </View>

            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 }}>
              <Animated.Text style={{ fontSize: 12, color: theme.colors.mutedForeground }}>📅</Animated.Text>
              <Animated.Text
                style={{
                  fontSize: theme.typography.fontSize.sm,
                  color: theme.colors.mutedForeground,
                }}
              >
                {daysText}
              </Animated.Text>
            </View>

            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 }}>
              <Animated.Text style={{ fontSize: 12, color: theme.colors.mutedForeground }}>⚡</Animated.Text>
              <Animated.Text
                style={{
                  fontSize: theme.typography.fontSize.sm,
                  color: schedule.action === ScheduleAction.Start ? theme.colors.success : theme.colors.warning,
                }}
              >
                {actionLabel}
              </Animated.Text>
            </View>
          </View>

          <View style={{ alignItems: 'flex-end', gap: 8 }}>
            <Switch
              value={schedule.isEnabled}
              onValueChange={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                onToggle(schedule.id);
              }}
              label={`Toggle ${schedule.name}`}
            />
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Pressable
                onPress={() => onEdit(schedule.id)}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel={`Edit ${schedule.name}`}
              >
                <Animated.Text style={{ fontSize: 14, color: theme.colors.primary, fontWeight: '600' }}>
                  Edit
                </Animated.Text>
              </Pressable>
              <Pressable
                onPress={handleDelete}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel={`Delete ${schedule.name}`}
              >
                <Animated.Text style={{ fontSize: 14, color: theme.colors.destructive, fontWeight: '600' }}>
                  Delete
                </Animated.Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Card>
    </Animated.View>
  );
}

// ── Main Component ───────────────────────────────────────────────────

export default function SchedulesScreen() {
  const { theme } = useTheme();
  const { t } = useTranslation();
  const schedules = useSchedules();
  const [showAddModal, setShowAddModal] = useState(false);

  // ── Handlers ───────────────────────────────────────────────────────

  const handleToggle = useCallback(
    (id: string) => {
      schedules.toggleSchedule(id);
    },
    [schedules]
  );

  const router = useRouter();

  const handleEdit = useCallback(
    (id: string) => {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      router.push(`/schedule-editor?scheduleId=${id}`);
    },
    [schedules, router]
  );

  const handleDelete = useCallback(
    (id: string) => {
      schedules.removeSchedule(id);
    },
    [schedules]
  );

  const handleAddSchedule = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setShowAddModal(true);
  }, []);

  // ── Loading State ──────────────────────────────────────────────────

  if (schedules.isLoading) {
    return (
      <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
        <View style={{ padding: theme.spacing.lg }}>
          <SkeletonGroup>
            <LoadingSkeleton variant="card" height={120} />
            <LoadingSkeleton variant="card" height={120} />
            <LoadingSkeleton variant="card" height={120} />
          </SkeletonGroup>
        </View>
      </View>
    );
  }

  // ── Render ─────────────────────────────────────────────────────────

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      {/* ── Schedule List ──────────────────────────────────────── */}
      {schedules.schedules.length === 0 ? (
        <EmptyState
          icon={<Animated.Text style={{ fontSize: 48 }}>⏰</Animated.Text>}
          title="No Schedules"
          description="Create a schedule to automatically manage your VPN protection"
          actionLabel="Add Schedule"
          onAction={handleAddSchedule}
        />
      ) : (
        <FlatList
          data={schedules.schedules}
          keyExtractor={(item) => item.id}
          renderItem={({ item, index }) => (
            <Animated.View
              entering={FadeInDown.duration(300).delay(index * 50)}
              style={{
                paddingHorizontal: theme.spacing.lg,
                marginBottom: theme.spacing.sm,
              }}
            >
              <ScheduleCard
                schedule={item}
                onToggle={handleToggle}
                onEdit={handleEdit}
                onDelete={handleDelete}
                theme={theme}
              />
            </Animated.View>
          )}
          contentContainerStyle={{
            paddingTop: theme.spacing.lg,
            paddingBottom: 100,
          }}
          showsVerticalScrollIndicator={false}
        />
      )}

      {/* ── FAB (Add Schedule) ─────────────────────────────────── */}
      <Pressable
        style={[
          styles.fab,
          {
            backgroundColor: theme.colors.primary,
            borderRadius: 28,
            shadowColor: '#000',
            shadowOffset: { width: 0, height: 4 },
            shadowOpacity: 0.2,
            shadowRadius: 8,
            elevation: 8,
          },
        ]}
        onPress={handleAddSchedule}
        accessibilityRole="button"
        accessibilityLabel="Add new schedule"
      >
        <Animated.Text style={{ color: theme.colors.primaryForeground, fontSize: 28, fontWeight: '300' }}>
          +
        </Animated.Text>
      </Pressable>
    </View>
  );
}

// ── Styles ───────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  fab: {
    position: 'absolute',
    right: 20,
    bottom: 20,
    width: 56,
    height: 56,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
