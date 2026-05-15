import React from 'react';
import { View, StyleSheet, ViewStyle } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useTheme } from '@/presentation/theme/useTheme';
import { Button } from './Button';

interface EmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
  style?: ViewStyle;
}

export function EmptyState({
  icon,
  title,
  description,
  actionLabel,
  onAction,
  style,
}: EmptyStateProps) {
  const { theme } = useTheme();

  return (
    <Animated.View
      entering={FadeIn.duration(400)}
      style={[
        styles.container,
        {
          padding: theme.spacing.xl,
        },
        style,
      ]}
      accessibilityRole="summary"
      accessibilityLabel={title}
    >
      {icon && (
        <View style={[styles.iconContainer, { marginBottom: theme.spacing.lg }]}>{icon}</View>
      )}

      <Animated.Text
        style={[
          styles.title,
          {
            color: theme.colors.text,
            fontSize: theme.typography.fontSize.xl,
            marginBottom: description ? theme.spacing.sm : 0,
          },
        ]}
      >
        {title}
      </Animated.Text>

      {description && (
        <Animated.Text
          style={[
            styles.description,
            {
              color: theme.colors.textSecondary,
              fontSize: theme.typography.fontSize.md,
              marginBottom: actionLabel ? theme.spacing.lg : 0,
              lineHeight: theme.typography.fontSize.md * 1.5,
              textAlign: 'center' as const,
            },
          ]}
        >
          {description}
        </Animated.Text>
      )}

      {actionLabel && onAction && (
        <Button variant="primary" onPress={onAction} size="md">
          {actionLabel}
        </Button>
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconContainer: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontWeight: '700',
    textAlign: 'center',
  },
  description: {
    fontWeight: '400',
    textAlign: 'center',
    maxWidth: 280,
  },
});
