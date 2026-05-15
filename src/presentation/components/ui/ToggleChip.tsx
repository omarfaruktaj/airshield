import React, { useCallback } from 'react';
import { Pressable, StyleSheet, ViewStyle } from 'react-native';
import Animated, {
  FadeIn,
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  interpolateColor,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { useTheme } from '@/presentation/theme/useTheme';

interface ToggleChipProps {
  label: string;
  selected: boolean;
  onPress: () => void;
  color?: string;
  style?: ViewStyle;
}

export function ToggleChip({ label, selected, onPress, color, style }: ToggleChipProps) {
  const { theme } = useTheme();
  const progress = useSharedValue(selected ? 1 : 0);
  const scale = useSharedValue(1);

  React.useEffect(() => {
    progress.value = withSpring(selected ? 1 : 0, { damping: 15, stiffness: 200 });
  }, [selected]);

  const handlePress = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    scale.value = withSpring(0.95, { damping: 15, stiffness: 400 }, (finished) => {
      if (finished) {
        scale.value = withSpring(1, { damping: 15, stiffness: 400 });
      }
    });
    onPress();
  }, [onPress]);

  const chipColor = color || theme.colors.primary;

  const animatedStyle = useAnimatedStyle(() => {
    const backgroundColor = interpolateColor(
      progress.value,
      [0, 1],
      [theme.colors.surfaceSecondary, chipColor],
    );
    const borderColor = interpolateColor(progress.value, [0, 1], [theme.colors.border, chipColor]);
    return {
      backgroundColor,
      borderColor,
      transform: [{ scale: scale.value }],
    };
  });

  const textStyle = useAnimatedStyle(() => {
    const textColor = interpolateColor(
      progress.value,
      [0, 1],
      [theme.colors.textSecondary, theme.colors.textInverse],
    );
    return { color: textColor };
  });

  return (
    <Pressable
      onPress={handlePress}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: selected }}
      accessibilityLabel={label}
    >
      <Animated.View
        entering={FadeIn.duration(200)}
        style={[
          styles.chip,
          {
            borderRadius: theme.borderRadius.full,
            paddingVertical: theme.spacing.sm,
            paddingHorizontal: theme.spacing.md,
            borderWidth: 1,
          },
          animatedStyle,
          style,
        ]}
      >
        <Animated.Text
          style={[styles.text, { fontSize: theme.typography.fontSize.sm, fontWeight: '600' }, textStyle]}
        >
          {label}
        </Animated.Text>
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    minHeight: 48,
    minWidth: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: {},
});
