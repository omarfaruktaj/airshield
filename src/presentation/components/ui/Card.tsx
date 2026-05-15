import React from 'react';
import { View, StyleSheet, ViewStyle } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useTheme } from '@/presentation/theme/useTheme';

interface CardProps {
  children: React.ReactNode;
  style?: ViewStyle;
  padding?: 'none' | 'sm' | 'md' | 'lg';
  animated?: boolean;
}

interface CardHeaderProps {
  children: React.ReactNode;
  style?: ViewStyle;
}

interface CardTitleProps {
  children: React.ReactNode;
  style?: ViewStyle;
}

interface CardDescriptionProps {
  children: React.ReactNode;
  style?: ViewStyle;
}

interface CardContentProps {
  children: React.ReactNode;
  style?: ViewStyle;
}

interface CardFooterProps {
  children: React.ReactNode;
  style?: ViewStyle;
}

function Card({ children, style, padding = 'md', animated = true }: CardProps) {
  const { theme } = useTheme();

  const paddingMap = {
    none: 0,
    sm: theme.spacing.sm,
    md: theme.spacing.md,
    lg: theme.spacing.lg,
  };

  const Wrapper = animated ? Animated.View : View;

  return (
    <Wrapper
      entering={animated ? FadeInDown.duration(300).springify() : undefined}
      style={[
        styles.card,
        {
          backgroundColor: theme.colors.surface,
          borderColor: theme.colors.border,
          borderRadius: theme.borderRadius.lg,
          padding: paddingMap[padding],
        },
        style,
      ]}
      accessibilityRole="none"
    >
      {children}
    </Wrapper>
  );
}

function CardHeader({ children, style }: CardHeaderProps) {
  const { theme } = useTheme();
  return (
    <View
      style={[
        styles.header,
        {
          marginBottom: theme.spacing.sm,
          paddingBottom: theme.spacing.sm,
          borderBottomColor: theme.colors.borderLight,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

function CardTitle({ children, style }: CardTitleProps) {
  const { theme } = useTheme();
  return (
    <Animated.Text
      style={[
        styles.title,
        {
          color: theme.colors.text,
          fontSize: theme.typography.fontSize.lg,
        },
        style,
      ]}
      accessibilityRole="header"
    >
      {children}
    </Animated.Text>
  );
}

function CardDescription({ children, style }: CardDescriptionProps) {
  const { theme } = useTheme();
  return (
    <Animated.Text
      style={[
        styles.description,
        {
          color: theme.colors.textSecondary,
          fontSize: theme.typography.fontSize.sm,
        },
        style,
      ]}
    >
      {children}
    </Animated.Text>
  );
}

function CardContent({ children, style }: CardContentProps) {
  return <View style={[styles.content, style]}>{children}</View>;
}

function CardFooter({ children, style }: CardFooterProps) {
  const { theme } = useTheme();
  return (
    <View
      style={[
        styles.footer,
        {
          marginTop: theme.spacing.sm,
          paddingTop: theme.spacing.sm,
          borderTopColor: theme.colors.borderLight,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

Card.Header = CardHeader;
Card.Title = CardTitle;
Card.Description = CardDescription;
Card.Content = CardContent;
Card.Footer = CardFooter;

export { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter };

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    overflow: 'hidden',
  },
  header: {
    borderBottomWidth: 1,
  },
  title: {
    fontWeight: '600',
  },
  description: {
    marginTop: 2,
  },
  content: {},
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: 1,
  },
});
