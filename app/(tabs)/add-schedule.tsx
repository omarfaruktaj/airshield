/**
 * Add/Edit Schedule Screen - Modal for creating or modifying a schedule.
 *
 * Features:
 * - Schedule name input
 * - Start time picker
 * - End time picker
 * - Days of week selector (chip toggles)
 * - Action selector (Start/Stop VPN)
 * - Save/Cancel buttons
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
} from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { useTheme } from '@/presentation/theme/useTheme';
import { useTranslation } from '@infrastructure/i18n/useTranslation';
import { useSchedules } from '@/presentation/hooks/useSchedules';
import { ScheduleAction, DayOfWeek } from '@/domain/types/enums';
import {
  SectionHeader,
  Button,
  Card,
  CardContent,
  ToggleChip,
  Badge,
  Switch,
} from '@/presentation/components/ui';
import { ThemeTokens } from '@/presentation/theme/themes';

// ── Day Labels ───────────────────────────────────────────────────────

const DAY_ORDER = [1, 2, 3, 4, 5, 6, 0]; // Mon-Sun display order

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
  theme,
}: {
  label: string;
  value: string;
  onChange: (time: string) => void;
  theme: ThemeTokens;
}) {
  const parts = value.split(':').map(Number);
  const hours = parts[0] ?? 0;
  const minutes = parts[1] ?? 0;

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
        {/* Hours */}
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

        {/* Minutes */}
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

export default function AddScheduleScreen() {
  const { theme } = useTheme();
  const { t } = useTranslation();
  const schedules = useSchedules();

  // ── Form State ─────────────────────────────────────────────────────

  const [name, setName] = useState('');
  const [startTime, setStartTime] = useState('22:00');
  const [endTime, setEndTime] = useState('07:00');
  const [selectedDays, setSelectedDays] = useState<DayOfWeek[]>([...DAY_ORDER as DayOfWeek[]]);
  const [action, setAction] = useState<ScheduleAction>(ScheduleAction.Start);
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
        if (prev.length <= 1) return prev; // Must have at least one day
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

      // Reset form
      setName('');
      setStartTime('22:00');
      setEndTime('07:00');
      setSelectedDays(DAYS.map((d) => d.value));
      setAction(ScheduleAction.Start);

      // Navigate back or close modal
    } catch (e) {
      Alert.alert('Error', 'Failed to save schedule. Please try again.');
    } finally {
      setIsSaving(false);
    }
  }, [isValid, name, startTime, endTime, selectedDays, action, schedules]);

  // ── Render ─────────────────────────────────────────────────────────

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: theme.spacing.xxl }]}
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
            New Schedule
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
            Schedule Name
          </Animated.Text>
          <TextInput
            value={name}
            onChangeText={setName}
            placeholder="e.g., Night Protection"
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
              label="Start Time"
              value={startTime}
              onChange={setStartTime}
              theme={theme}
            />
            <TimePicker
              label="End Time"
              value={endTime}
              onChange={setEndTime}
              theme={theme}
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
              Days
            </Animated.Text>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Pressable onPress={selectAllDays}>
                <Animated.Text style={{ fontSize: theme.typography.fontSize.xs, color: theme.colors.primary, fontWeight: '600' }}>
                  All
                </Animated.Text>
              </Pressable>
              <Pressable onPress={selectWeekdays}>
                <Animated.Text style={{ fontSize: theme.typography.fontSize.xs, color: theme.colors.primary, fontWeight: '600' }}>
                  Weekdays
                </Animated.Text>
              </Pressable>
              <Pressable onPress={selectWeekends}>
                <Animated.Text style={{ fontSize: theme.typography.fontSize.xs, color: theme.colors.primary, fontWeight: '600' }}>
                  Weekends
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
            Action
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
              accessibilityLabel="Start VPN at scheduled time"
            >
              <Animated.Text style={{ fontSize: 16 }}>▶️</Animated.Text>
              <Animated.Text
                style={{
                  fontSize: theme.typography.fontSize.md,
                  fontWeight: '600',
                  color: action === ScheduleAction.Start ? theme.colors.primary : theme.colors.mutedForeground,
                }}
              >
                Start VPN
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
              accessibilityLabel="Stop VPN at scheduled time"
            >
              <Animated.Text style={{ fontSize: 16 }}>⏹️</Animated.Text>
              <Animated.Text
                style={{
                  fontSize: theme.typography.fontSize.md,
                  fontWeight: '600',
                  color: action === ScheduleAction.Stop ? theme.colors.warning : theme.colors.mutedForeground,
                }}
              >
                Stop VPN
              </Animated.Text>
            </Pressable>
          </View>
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
            disabled={!isValid}
          >
            Save Schedule
          </Button>

          <Button
            variant="ghost"
            fullWidth
            onPress={() => {
              // Navigate back
            }}
          >
            Cancel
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
});
