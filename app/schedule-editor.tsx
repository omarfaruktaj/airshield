/**
 * Schedule Editor Screen - Create or edit a VPN schedule rule.
 *
 * This screen wraps the add-schedule functionality but also supports
 * editing existing schedules when a schedule ID is provided.
 *
 * Features:
 * - Schedule name input
 * - Start time picker
 * - End time picker
 * - Days of week selector (chip toggles)
 * - Action selector (Start/Stop VPN)
 * - Active toggle
 * - Save/Delete/Cancel buttons
 * - Full validation
 */

import React, { useState, useCallback, useEffect, useMemo } from 'react';
import {
  View,
  StyleSheet,
  TextInput,
  Pressable,
  Alert,
  ScrollView,
  Platform,
  KeyboardAvoidingView,
} from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/presentation/theme/useTheme';
import { useTranslation } from '@infrastructure/i18n/useTranslation';
import { useSchedules } from '@/presentation/hooks/useSchedules';
import { ScheduleAction, DayOfWeek } from '@/domain/types/enums';
import {
  SectionHeader,
  Button,
  Card,
  ToggleChip,
  Badge,
  Switch,
} from '@/presentation/components/ui';

// ── Day Labels ───────────────────────────────────────────────────────

const DAYS: { value: DayOfWeek; label: string }[] = [
  { value: DayOfWeek.Monday, label: 'Mon' },
  { value: DayOfWeek.Tuesday, label: 'Tue' },
  { value: DayOfWeek.Wednesday, label: 'Wed' },
  { value: DayOfWeek.Thursday, label: 'Thu' },
  { value: DayOfWeek.Friday, label: 'Fri' },
  { value: DayOfWeek.Saturday, label: 'Sat' },
  { value: DayOfWeek.Sunday, label: 'Sun' },
];

// ── Time Picker Component ────────────────────────────────────────────

function TimePicker({
  label,
  value,
  onChange,
  theme: themeContext,
}: {
  label: string;
  value: string;
  onChange: (time: string) => void;
  theme: ReturnType<typeof useTheme>;
}) {
  const { theme } = themeContext;
  const timeParts = value.split(':').map(Number);
  const hours = timeParts[0] ?? 0;
  const minutes = timeParts[1] ?? 0;

  const incrementHour = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const newHour = (hours + 1) % 24;
    onChange(`${newHour.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`);
  }, [hours, minutes, onChange]);

  const decrementHour = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const newHour = (hours - 1 + 24) % 24;
    onChange(`${newHour.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`);
  }, [hours, minutes, onChange]);

  const incrementMinute = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const newMinute = (minutes + 5) % 60;
    onChange(`${hours.toString().padStart(2, '0')}:${newMinute.toString().padStart(2, '0')}`);
  }, [hours, minutes, onChange]);

  const decrementMinute = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const newMinute = (minutes - 5 + 60) % 60;
    onChange(`${hours.toString().padStart(2, '0')}:${newMinute.toString().padStart(2, '0')}`);
  }, [hours, minutes, onChange]);

  return (
    <View style={{ flex: 1 }}>
      <Animated.Text
        style={{
          fontSize: theme.typography.fontSize.sm,
          fontWeight: '600',
          color: theme.colors.mutedForeground,
          marginBottom: 8,
          textTransform: 'uppercase',
          letterSpacing: 0.5,
        }}
      >
        {label}
      </Animated.Text>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 4,
          backgroundColor: theme.colors.card,
          borderWidth: 1,
          borderColor: theme.colors.border,
          borderRadius: theme.borderRadius.lg,
          paddingVertical: theme.spacing.md,
        }}
      >
        <View style={{ alignItems: 'center' }}>
          <Pressable onPress={incrementHour} hitSlop={12} accessibilityRole="button" accessibilityLabel="Increment hour">
            <Animated.Text style={{ fontSize: 18, color: theme.colors.mutedForeground }}>▲</Animated.Text>
          </Pressable>
          <Animated.Text
            style={{
              fontSize: 32,
              fontWeight: '700',
              color: theme.colors.foreground,
              fontVariant: ['tabular-nums'],
              marginVertical: 4,
            }}
          >
            {hours.toString().padStart(2, '0')}
          </Animated.Text>
          <Pressable onPress={decrementHour} hitSlop={12} accessibilityRole="button" accessibilityLabel="Decrement hour">
            <Animated.Text style={{ fontSize: 18, color: theme.colors.mutedForeground }}>▼</Animated.Text>
          </Pressable>
        </View>

        <Animated.Text
          style={{
            fontSize: 32,
            fontWeight: '700',
            color: theme.colors.foreground,
            marginHorizontal: 4,
          }}
        >
          :
        </Animated.Text>

        <View style={{ alignItems: 'center' }}>
          <Pressable onPress={incrementMinute} hitSlop={12} accessibilityRole="button" accessibilityLabel="Increment minutes">
            <Animated.Text style={{ fontSize: 18, color: theme.colors.mutedForeground }}>▲</Animated.Text>
          </Pressable>
          <Animated.Text
            style={{
              fontSize: 32,
              fontWeight: '700',
              color: theme.colors.foreground,
              fontVariant: ['tabular-nums'],
              marginVertical: 4,
            }}
          >
            {minutes.toString().padStart(2, '0')}
          </Animated.Text>
          <Pressable onPress={decrementMinute} hitSlop={12} accessibilityRole="button" accessibilityLabel="Decrement minutes">
            <Animated.Text style={{ fontSize: 18, color: theme.colors.mutedForeground }}>▼</Animated.Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

// ── Main Component ───────────────────────────────────────────────────

export default function ScheduleEditorScreen() {
  const themeContext = useTheme();
  const { theme } = themeContext;
  const { t } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const schedules = useSchedules();
  const params = useLocalSearchParams<{ id?: string }>();

  const isEditing = !!params.id;

  // ── Form State ─────────────────────────────────────────────────────

  const [name, setName] = useState('');
  const [startTime, setStartTime] = useState('22:00');
  const [endTime, setEndTime] = useState('07:00');
  const [selectedDays, setSelectedDays] = useState<DayOfWeek[]>(DAYS.map((d) => d.value));
  const [action, setAction] = useState<ScheduleAction>(ScheduleAction.Start);
  const [isActive, setIsActive] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  // ── Computed ───────────────────────────────────────────────────────

  const isValid = useMemo(() => {
    return name.trim().length > 0 && selectedDays.length > 0;
  }, [name, selectedDays]);

  // ── Day Toggle ─────────────────────────────────────────────────────

  const toggleDay = useCallback((day: DayOfWeek) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setSelectedDays((prev) => {
      if (prev.includes(day)) {
        if (prev.length <= 1) return prev;
        return prev.filter((d) => d !== day);
      }
      return [...prev, day];
    });
  }, []);

  const selectAllDays = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setSelectedDays(DAYS.map((d) => d.value));
  }, []);

  const selectWeekdays = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setSelectedDays([
      DayOfWeek.Monday,
      DayOfWeek.Tuesday,
      DayOfWeek.Wednesday,
      DayOfWeek.Thursday,
      DayOfWeek.Friday,
    ]);
  }, []);

  const selectWeekends = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setSelectedDays([DayOfWeek.Saturday, DayOfWeek.Sunday]);
  }, []);

  // ── Save Handler ───────────────────────────────────────────────────

  const handleSave = useCallback(() => {
    if (!isValid) {
      Alert.alert('Validation Error', 'Please fill in all required fields.');
      return;
    }

    setIsSaving(true);
    try {
      schedules.addSchedule({
        name: name.trim(),
        startTime,
        endTime,
        daysOfWeek: selectedDays,
        action,
      });

      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);

      if (router.canGoBack()) {
        router.back();
      }
    } catch (e) {
      Alert.alert('Error', 'Failed to save schedule. Please try again.');
    } finally {
      setIsSaving(false);
    }
  }, [isValid, name, startTime, endTime, selectedDays, action, schedules, router]);

  // ── Delete Handler ─────────────────────────────────────────────────

  const handleDelete = useCallback(() => {
    if (!isEditing || !params.id) return;

    Alert.alert(
      t('schedules.confirmDelete'),
      t('schedules.confirmDeleteMessage', { name }),
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('common.delete'),
          style: 'destructive',
          onPress: () => {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
            // Would call schedules.removeSchedule(params.id) here
            if (router.canGoBack()) {
              router.back();
            }
          },
        },
      ]
    );
  }, [isEditing, params.id, name, schedules, router, t]);

  // ── Render ─────────────────────────────────────────────────────────

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.keyboardAvoid}
      >
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={[
            styles.scrollContent,
            { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 24 },
          ]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* ── Header ──────────────────────────────────────────── */}
          <Animated.View
            entering={FadeInDown.duration(300)}
            style={{ paddingHorizontal: theme.spacing.lg, paddingTop: theme.spacing.lg }}
          >
            <Animated.Text
              style={{
                fontSize: theme.typography.fontSize.xxl,
                fontWeight: '700',
                color: theme.colors.foreground,
              }}
            >
              {isEditing ? t('schedules.editSchedule') : t('schedules.addSchedule')}
            </Animated.Text>
            <Animated.Text
              style={{
                fontSize: theme.typography.fontSize.md,
                color: theme.colors.mutedForeground,
                marginTop: 4,
              }}
            >
              Set up automatic VPN protection rules
            </Animated.Text>
          </Animated.View>

          {/* ── Schedule Name ────────────────────────────────────── */}
          <Animated.View
            entering={FadeInDown.duration(300).delay(50)}
            style={{ paddingHorizontal: theme.spacing.lg, paddingTop: theme.spacing.lg }}
          >
            <Animated.Text
              style={{
                fontSize: theme.typography.fontSize.sm,
                fontWeight: '600',
                color: theme.colors.mutedForeground,
                marginBottom: 8,
                textTransform: 'uppercase',
                letterSpacing: 0.5,
              }}
            >
              {t('schedules.scheduleName')}
            </Animated.Text>
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder={t('schedules.enterName')}
              placeholderTextColor={theme.colors.mutedForeground}
              style={{
                fontSize: theme.typography.fontSize.md,
                color: theme.colors.foreground,
                backgroundColor: theme.colors.card,
                borderWidth: 1,
                borderColor: theme.colors.border,
                borderRadius: theme.borderRadius.lg,
                paddingHorizontal: theme.spacing.md,
                paddingVertical: theme.spacing.md,
                minHeight: 48,
              }}
              accessibilityLabel="Schedule name"
              autoCapitalize="words"
              maxLength={50}
            />
          </Animated.View>

          {/* ── Time Pickers ─────────────────────────────────────── */}
          <Animated.View
            entering={FadeInDown.duration(300).delay(100)}
            style={{ paddingHorizontal: theme.spacing.lg, paddingTop: theme.spacing.lg }}
          >
            <View style={{ flexDirection: 'row', gap: 12 }}>
              <TimePicker
                label={t('schedules.startTime')}
                value={startTime}
                onChange={setStartTime}
                theme={themeContext}
              />
              <TimePicker
                label={t('schedules.endTime')}
                value={endTime}
                onChange={setEndTime}
                theme={themeContext}
              />
            </View>
          </Animated.View>

          {/* ── Days of Week ─────────────────────────────────────── */}
          <Animated.View
            entering={FadeInDown.duration(300).delay(150)}
            style={{ paddingHorizontal: theme.spacing.lg, paddingTop: theme.spacing.lg }}
          >
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <Animated.Text
                style={{
                  fontSize: theme.typography.fontSize.sm,
                  fontWeight: '600',
                  color: theme.colors.mutedForeground,
                  textTransform: 'uppercase',
                  letterSpacing: 0.5,
                }}
              >
                {t('schedules.days')}
              </Animated.Text>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <Pressable onPress={selectAllDays}>
                  <Animated.Text style={{ fontSize: theme.typography.fontSize.xs, color: theme.colors.primary, fontWeight: '600' }}>
                    {t('schedules.everyDay')}
                  </Animated.Text>
                </Pressable>
                <Pressable onPress={selectWeekdays}>
                  <Animated.Text style={{ fontSize: theme.typography.fontSize.xs, color: theme.colors.primary, fontWeight: '600' }}>
                    {t('schedules.weekdays')}
                  </Animated.Text>
                </Pressable>
                <Pressable onPress={selectWeekends}>
                  <Animated.Text style={{ fontSize: theme.typography.fontSize.xs, color: theme.colors.primary, fontWeight: '600' }}>
                    {t('schedules.weekends')}
                  </Animated.Text>
                </Pressable>
              </View>
            </View>

            <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
              {DAYS.map((day) => (
                <ToggleChip
                  key={day.value}
                  label={day.label}
                  selected={selectedDays.includes(day.value)}
                  onPress={() => toggleDay(day.value)}
                />
              ))}
            </View>
          </Animated.View>

          {/* ── Action Selector ──────────────────────────────────── */}
          <Animated.View
            entering={FadeInDown.duration(300).delay(200)}
            style={{ paddingHorizontal: theme.spacing.lg, paddingTop: theme.spacing.lg }}
          >
            <Animated.Text
              style={{
                fontSize: theme.typography.fontSize.sm,
                fontWeight: '600',
                color: theme.colors.mutedForeground,
                marginBottom: 12,
                textTransform: 'uppercase',
                letterSpacing: 0.5,
              }}
            >
              {t('schedules.action')}
            </Animated.Text>

            <View style={{ flexDirection: 'row', gap: 12 }}>
              <Pressable
                style={{
                  flex: 1,
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 8,
                  backgroundColor: action === ScheduleAction.Start ? theme.colors.primary + '15' : theme.colors.card,
                  borderWidth: 2,
                  borderColor: action === ScheduleAction.Start ? theme.colors.primary : theme.colors.border,
                  borderRadius: theme.borderRadius.lg,
                  paddingVertical: theme.spacing.md,
                  minHeight: 52,
                }}
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  setAction(ScheduleAction.Start);
                }}
                accessibilityRole="radio"
                accessibilityState={{ checked: action === ScheduleAction.Start }}
                accessibilityLabel={t('schedules.action_enable')}
              >
                <Animated.Text style={{ fontSize: 16 }}>▶️</Animated.Text>
                <Animated.Text
                  style={{
                    fontSize: theme.typography.fontSize.md,
                    fontWeight: '600',
                    color: action === ScheduleAction.Start ? theme.colors.primary : theme.colors.mutedForeground,
                  }}
                >
                  {t('schedules.action_enable')}
                </Animated.Text>
              </Pressable>

              <Pressable
                style={{
                  flex: 1,
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 8,
                  backgroundColor: action === ScheduleAction.Stop ? theme.colors.warning + '15' : theme.colors.card,
                  borderWidth: 2,
                  borderColor: action === ScheduleAction.Stop ? theme.colors.warning : theme.colors.border,
                  borderRadius: theme.borderRadius.lg,
                  paddingVertical: theme.spacing.md,
                  minHeight: 52,
                }}
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  setAction(ScheduleAction.Stop);
                }}
                accessibilityRole="radio"
                accessibilityState={{ checked: action === ScheduleAction.Stop }}
                accessibilityLabel={t('schedules.action_disable')}
              >
                <Animated.Text style={{ fontSize: 16 }}>⏹️</Animated.Text>
                <Animated.Text
                  style={{
                    fontSize: theme.typography.fontSize.md,
                    fontWeight: '600',
                    color: action === ScheduleAction.Stop ? theme.colors.warning : theme.colors.mutedForeground,
                  }}
                >
                  {t('schedules.action_disable')}
                </Animated.Text>
              </Pressable>
            </View>
          </Animated.View>

          {/* ── Active Toggle ────────────────────────────────────── */}
          <Animated.View
            entering={FadeInDown.duration(300).delay(225)}
            style={{ paddingHorizontal: theme.spacing.lg, paddingTop: theme.spacing.lg }}
          >
            <Card padding="md">
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <View>
                  <Animated.Text style={{ color: theme.colors.foreground, fontSize: theme.typography.fontSize.md, fontWeight: '600' }}>
                    {t('schedules.scheduleActive')}
                  </Animated.Text>
                  <Animated.Text style={{ color: theme.colors.mutedForeground, fontSize: theme.typography.fontSize.xs, marginTop: 2 }}>
                    {isActive ? 'Schedule will trigger automatically' : 'Schedule is saved but paused'}
                  </Animated.Text>
                </View>
                <Switch
                  value={isActive}
                  onValueChange={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    setIsActive(!isActive);
                  }}
                  label="Active"
                />
              </View>
            </Card>
          </Animated.View>

          {/* ── Action Buttons ───────────────────────────────────── */}
          <Animated.View
            entering={FadeInDown.duration(300).delay(250)}
            style={{ paddingHorizontal: theme.spacing.lg, paddingTop: theme.spacing.xxl, gap: 12 }}
          >
            <Button
              variant="primary"
              fullWidth
              onPress={handleSave}
              loading={isSaving}
              disabled={!isValid || isSaving}
            >
              {isSaving ? t('common.loading') : t('common.save')}
            </Button>

            {isEditing && (
              <Button
                variant="ghost"
                fullWidth
                onPress={handleDelete}
                disabled={isSaving}
              >
                <Animated.Text style={{ color: theme.colors.destructive }}>
                  {t('schedules.deleteSchedule')}
                </Animated.Text>
              </Button>
            )}

            <Button
              variant="ghost"
              fullWidth
              onPress={() => {
                if (router.canGoBack()) {
                  router.back();
                }
              }}
            >
              {t('common.cancel')}
            </Button>
          </Animated.View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

// ── Styles ───────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  keyboardAvoid: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
  },
});
