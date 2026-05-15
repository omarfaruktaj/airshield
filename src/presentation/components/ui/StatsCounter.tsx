import React, { useEffect, useState } from 'react';
import { View, StyleSheet, ViewStyle } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
} from 'react-native-reanimated';
import { useTheme } from '@/presentation/theme/useTheme';

export interface StatsCounterProps {
  value: number;
  label: string;
  icon?: React.ReactNode;
  color?: string;
  animateOnChange?: boolean;
  style?: ViewStyle;
  /** Optional formatter for displaying the value (e.g. bytes → '1.2 MB') */
  formatter?: (value: number) => string;
}

export function StatsCounter({
  value,
  label,
  icon,
  color,
  animateOnChange = true,
  style,
  formatter,
}: StatsCounterProps) {
  const { theme } = useTheme();
  const [displayValue, setDisplayValue] = useState(value);
  const scale = useSharedValue(1);

  useEffect(() => {
    if (animateOnChange) {
      // Simple animation for the value
      setDisplayValue(value);
      scale.value = withSpring(1.05, { damping: 10, stiffness: 200 }, (finished) => {
        if (finished) {
          scale.value = withSpring(1, { damping: 15, stiffness: 200 });
        }
      });
    } else {
      setDisplayValue(value);
    }
  }, [value, animateOnChange]);

  const containerAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const displayColor = color || theme.colors.primary;

  return (
    <Animated.View
      style={[
        styles.container,
        {
          backgroundColor: theme.colors.surface,
          borderColor: theme.colors.border,
          borderRadius: theme.borderRadius.lg,
          padding: theme.spacing.md,
          minHeight: 48,
        },
        containerAnimatedStyle,
        style,
      ]}
      accessibilityRole="summary"
      accessibilityLabel={`${label}: ${value}`}
    >
      {icon && (
        <View style={[styles.iconContainer, { marginBottom: theme.spacing.xs }]}>{icon}</View>
      )}
      <Animated.Text
        style={[
          styles.value,
          {
            color: displayColor,
            fontSize: theme.typography.fontSize.xxl,
          },
        ]}
      >
        {formatter ? formatter(displayValue) : displayValue.toLocaleString()}
      </Animated.Text>
      <Animated.Text
        style={[
          styles.label,
          {
            color: theme.colors.textSecondary,
            fontSize: theme.typography.fontSize.sm,
            marginTop: theme.spacing.xs,
          },
        ]}
      >
        {label}
      </Animated.Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    minWidth: 100,
  },
  iconContainer: {
    alignItems: 'center',
  },
  value: {
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  label: {
    fontWeight: '500',
  },
});
