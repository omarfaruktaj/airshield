import React, { useCallback } from 'react';
import { Pressable, View, StyleSheet, ViewStyle } from 'react-native';
import Animated, {
  FadeIn,
  useSharedValue,
  useAnimatedStyle,
  withSpring,
} from 'react-native-reanimated';
import { useTheme } from '@/presentation/theme/useTheme';

interface ListItemProps {
  icon?: React.ReactNode;
  title: string;
  subtitle?: string;
  trailing?: React.ReactNode;
  onPress?: () => void;
  chevron?: boolean;
  destructive?: boolean;
  style?: ViewStyle;
}

export function ListItem({
  icon,
  title,
  subtitle,
  trailing,
  onPress,
  chevron = false,
  destructive = false,
  style,
}: ListItemProps) {
  const { theme } = useTheme();
  const pressed = useSharedValue(0);

  const handlePressIn = useCallback(() => {
    pressed.value = withSpring(1, { damping: 20, stiffness: 400 });
  }, []);

  const handlePressOut = useCallback(() => {
    pressed.value = withSpring(0, { damping: 20, stiffness: 400 });
  }, []);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: 1 - pressed.value * 0.02 }],
    opacity: 1 - pressed.value * 0.1,
  }));

  const content = (
    <Animated.View
      style={[
        styles.container,
        {
          backgroundColor: theme.colors.surface,
          borderColor: theme.colors.border,
          borderRadius: theme.borderRadius.md,
          paddingVertical: theme.spacing.md,
          paddingHorizontal: theme.spacing.md,
        },
        animatedStyle,
        style,
      ]}
    >
      {icon && (
        <View style={[styles.iconContainer, { marginRight: theme.spacing.md }]}>{icon}</View>
      )}

      <View style={styles.textContainer}>
        <Animated.Text
          style={[
            styles.title,
            {
              color: destructive ? theme.colors.destructive : theme.colors.text,
              fontSize: theme.typography.fontSize.md,
            },
          ]}
          numberOfLines={1}
        >
          {title}
        </Animated.Text>
        {subtitle && (
          <Animated.Text
            style={[
              styles.subtitle,
              {
                color: destructive ? theme.colors.destructive + '99' : theme.colors.textSecondary,
                fontSize: theme.typography.fontSize.sm,
                marginTop: 2,
              },
            ]}
            numberOfLines={2}
          >
            {subtitle}
          </Animated.Text>
        )}
      </View>

      {(trailing || chevron) && (
        <View style={styles.trailingContainer}>
          {trailing}
          {chevron && (
            <Animated.Text
              style={[
                styles.chevron,
                {
                  color: theme.colors.textTertiary,
                  marginLeft: theme.spacing.sm,
                },
              ]}
            >
              ›
            </Animated.Text>
          )}
        </View>
      )}
    </Animated.View>
  );

  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        accessibilityRole="button"
        accessibilityLabel={title}
        accessibilityHint={subtitle || undefined}
      >
        {content}
      </Pressable>
    );
  }

  return content;
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    minHeight: 48,
  },
  iconContainer: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  textContainer: {
    flex: 1,
    justifyContent: 'center',
  },
  title: {
    fontWeight: '500',
  },
  subtitle: {
    fontWeight: '400',
  },
  trailingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  chevron: {
    fontSize: 20,
    fontWeight: '600',
  },
});
