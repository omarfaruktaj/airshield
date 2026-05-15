import React, { useEffect } from 'react';
import { View, StyleSheet, ViewStyle } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withTiming,
  Easing,
} from 'react-native-reanimated';
import { useTheme } from '@/presentation/theme/useTheme';

type SkeletonVariant = 'text' | 'circle' | 'rectangle' | 'card';

interface LoadingSkeletonProps {
  variant?: SkeletonVariant;
  width?: number | string;
  height?: number;
  borderRadius?: number;
  style?: ViewStyle;
}

export function LoadingSkeleton({
  variant = 'text',
  width,
  height,
  borderRadius,
  style,
}: LoadingSkeletonProps) {
  const { theme } = useTheme();
  const shimmer = useSharedValue(0);

  useEffect(() => {
    shimmer.value = withRepeat(
      withTiming(1, {
        duration: 1500,
        easing: Easing.inOut(Easing.ease),
      }),
      -1,
      false,
    );
  }, []);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: 0.3 + shimmer.value * 0.4,
  }));

  const variantStyles: Record<SkeletonVariant, ViewStyle> = {
    text: {
      width: (width || '100%') as ViewStyle['width'],
      height: (height || 16) as ViewStyle['height'],
      borderRadius: borderRadius || theme.borderRadius.sm,
    },
    circle: {
      width: (width || 48) as ViewStyle['width'],
      height: (height || 48) as ViewStyle['height'],
      borderRadius: borderRadius || 24,
    },
    rectangle: {
      width: (width || '100%') as ViewStyle['width'],
      height: (height || 100) as ViewStyle['height'],
      borderRadius: borderRadius || theme.borderRadius.md,
    },
    card: {
      width: (width || '100%') as ViewStyle['width'],
      height: (height || 160) as ViewStyle['height'],
      borderRadius: borderRadius || theme.borderRadius.lg,
    },
  };

  return (
    <Animated.View
      style={[
        styles.skeleton,
        variantStyles[variant],
        { backgroundColor: theme.colors.surfaceTertiary },
        animatedStyle,
        style,
      ]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    />
  );
}

interface SkeletonGroupProps {
  children: React.ReactNode;
  style?: ViewStyle;
}

export function SkeletonGroup({ children, style }: SkeletonGroupProps) {
  return (
    <View
      style={[styles.group, style]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  skeleton: {},
  group: {
    gap: 8,
  },
});
