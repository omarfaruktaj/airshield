import React, { useCallback } from 'react';
import { View, Pressable, StyleSheet, ViewStyle } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withTiming,
  interpolateColor,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { useTheme } from '@/presentation/theme/useTheme';

interface SwitchProps {
  value: boolean;
  onValueChange: (value: boolean) => void;
  label?: string;
  disabled?: boolean;
  color?: string;
  style?: ViewStyle;
}

export function Switch({
  value,
  onValueChange,
  label,
  disabled = false,
  color,
  style,
}: SwitchProps) {
  const { theme } = useTheme();

  const trackColor = color || theme.colors.primary;
  const progress = useSharedValue(value ? 1 : 0);

  const handleToggle = useCallback(() => {
    if (disabled) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const newValue = !value;
    progress.value = withSpring(newValue ? 1 : 0, {
      damping: 15,
      stiffness: 200,
      mass: 0.5,
    });
    onValueChange(newValue);
  }, [disabled, value, onValueChange]);

  // Update progress when value prop changes externally
  React.useEffect(() => {
    progress.value = withSpring(value ? 1 : 0, {
      damping: 15,
      stiffness: 200,
      mass: 0.5,
    });
  }, [value]);

  const trackAnimatedStyle = useAnimatedStyle(() => {
    const backgroundColor = interpolateColor(
      progress.value,
      [0, 1],
      [theme.colors.surfaceTertiary, trackColor],
    );
    return { backgroundColor };
  });

  const thumbAnimatedStyle = useAnimatedStyle(() => {
    const thumbSize = 24;
    const trackWidth = 52;
    const padding = 2;
    const translateX = progress.value * (trackWidth - thumbSize - padding * 2);
    return {
      transform: [{ translateX }],
    };
  });

  return (
    <Pressable
      onPress={handleToggle}
      disabled={disabled}
      accessibilityRole="switch"
      accessibilityState={{ checked: value, disabled }}
      accessibilityLabel={label}
      style={[styles.container, disabled && styles.disabled, style]}
    >
      <Animated.View
        style={[
          styles.track,
          {
            backgroundColor: theme.colors.surfaceTertiary,
            width: 52,
            height: 30,
            borderRadius: 15,
            padding: 2,
          },
          trackAnimatedStyle,
        ]}
      >
        <Animated.View
          style={[
            styles.thumb,
            {
              width: 24,
              height: 24,
              borderRadius: 12,
              backgroundColor: '#FFFFFF',
            },
            thumbAnimatedStyle,
          ]}
        />
      </Animated.View>
      {label && (
        <Animated.Text
          style={[
            styles.label,
            {
              color: disabled ? theme.colors.textTertiary : theme.colors.text,
              fontSize: theme.typography.fontSize.md,
              marginLeft: theme.spacing.sm,
            },
          ]}
        >
          {label}
        </Animated.Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 48,
  },
  disabled: {
    opacity: 0.5,
  },
  track: {
    justifyContent: 'center',
  },
  thumb: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.2,
    shadowRadius: 2,
    elevation: 3,
  },
  label: {
    fontWeight: '500',
  },
});
