import React, { useEffect } from 'react';
import { View, StyleSheet, ViewStyle } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useTheme } from '@/presentation/theme/useTheme';

interface ProgressBarProps {
  progress: number; // 0-1
  color?: string;
  label?: string;
  animated?: boolean;
  height?: number;
  style?: ViewStyle;
  accessibilityLabel?: string;
}

export function ProgressBar({
  progress,
  color,
  label,
  animated = true,
  height = 8,
  style,
  accessibilityLabel,
}: ProgressBarProps) {
  const { theme } = useTheme();
  const animatedProgress = useSharedValue(0);

  useEffect(() => {
    const clampedProgress = Math.max(0, Math.min(1, progress));
    if (animated) {
      animatedProgress.value = withSpring(clampedProgress, {
        damping: 20,
        stiffness: 100,
      });
    } else {
      animatedProgress.value = withTiming(clampedProgress, { duration: 300 });
    }
  }, [progress, animated]);

  const barAnimatedStyle = useAnimatedStyle(() => ({
    width: `${animatedProgress.value * 100}%`,
  }));

  const fillColor = color || theme.colors.primary;

  return (
    <View
      style={[styles.container, style]}
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(progress * 100) }}
      accessibilityLabel={accessibilityLabel || label || `Progress: ${Math.round(progress * 100)}%`}
    >
      {label && (
        <View style={[styles.labelRow, { marginBottom: theme.spacing.xs }]}>
          <Animated.Text
            style={[
              styles.label,
              { color: theme.colors.text, fontSize: theme.typography.fontSize.sm, fontWeight: '500' },
            ]}
          >
            {label}
          </Animated.Text>
          <Animated.Text
            style={[
              styles.percentage,
              { color: theme.colors.textSecondary, fontSize: theme.typography.fontSize.sm },
            ]}
          >
            {Math.round(progress * 100)}%
          </Animated.Text>
        </View>
      )}
      <View
        style={[
          styles.track,
          {
            height,
            backgroundColor: theme.colors.surfaceTertiary,
            borderRadius: height / 2,
          },
        ]}
      >
        <Animated.View
          style={[
            styles.fill,
            {
              height,
              backgroundColor: fillColor,
              borderRadius: height / 2,
            },
            barAnimatedStyle,
          ]}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
  },
  labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  label: {},
  percentage: {
    fontVariant: ['tabular-nums'],
  },
  track: {
    overflow: 'hidden',
    width: '100%',
  },
  fill: {
    minWidth: 0,
  },
});
