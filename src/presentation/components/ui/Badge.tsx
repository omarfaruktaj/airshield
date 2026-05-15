import React from 'react';
import { View, StyleSheet, ViewStyle, TextStyle } from 'react-native';
import Animated, { FadeIn, useAnimatedStyle, withSpring } from 'react-native-reanimated';
import { useTheme } from '@/presentation/theme/useTheme';

type BadgeVariant = 'success' | 'warning' | 'error' | 'info' | 'default';
type BadgeSize = 'sm' | 'md' | 'lg';

interface BadgeProps {
  variant?: BadgeVariant;
  size?: BadgeSize;
  children: React.ReactNode;
  style?: ViewStyle;
  accessibilityLabel?: string;
}

export function Badge({
  variant = 'default',
  size = 'md',
  children,
  style,
  accessibilityLabel,
}: BadgeProps) {
  const { theme } = useTheme();

  const variantColorMap: Record<BadgeVariant, { bg: string; text: string }> = {
    success: { bg: theme.colors.successLight, text: theme.colors.success },
    warning: { bg: theme.colors.warningLight, text: theme.colors.warning },
    error: { bg: theme.colors.errorLight, text: theme.colors.error },
    info: { bg: theme.colors.infoLight, text: theme.colors.info },
    default: { bg: theme.colors.surfaceSecondary, text: theme.colors.textSecondary },
  };

  const sizeStyleMap: Record<BadgeSize, { container: ViewStyle; text: TextStyle }> = {
    sm: {
      container: {
        paddingVertical: theme.spacing.xs / 2,
        paddingHorizontal: theme.spacing.sm,
        borderRadius: theme.borderRadius.sm,
      },
      text: { fontSize: theme.typography.fontSize.xs, fontWeight: '600' },
    },
    md: {
      container: {
        paddingVertical: theme.spacing.xs,
        paddingHorizontal: theme.spacing.sm,
        borderRadius: theme.borderRadius.md,
      },
      text: { fontSize: theme.typography.fontSize.sm, fontWeight: '600' },
    },
    lg: {
      container: {
        paddingVertical: theme.spacing.sm,
        paddingHorizontal: theme.spacing.md,
        borderRadius: theme.borderRadius.md,
      },
      text: { fontSize: theme.typography.fontSize.md, fontWeight: '600' },
    },
  };

  const colors = variantColorMap[variant];
  const sizes = sizeStyleMap[size];

  return (
    <Animated.View
      entering={FadeIn.duration(200)}
      style={[styles.container, sizes.container, { backgroundColor: colors.bg }, style]}
      accessibilityRole="summary"
      accessibilityLabel={
        accessibilityLabel || (typeof children === 'string' ? children : undefined)
      }
    >
      <Animated.Text style={[sizes.text, { color: colors.text }]}>{children}</Animated.Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
  },
});
