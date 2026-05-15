/**
 * 404 - Unmatched route handler for AirShield.
 *
 * Displayed when the user navigates to a route that doesn't exist.
 * Provides a friendly message and a button to navigate back to the home screen.
 */

import React from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { useTheme } from '@/presentation/theme/ThemeProvider';
import { useTranslation } from '@infrastructure/i18n/useTranslation';

export default function UnmatchedScreen() {
  const router = useRouter();
  const { theme } = useTheme();
  const { t } = useTranslation();

  const handleGoHome = () => {
    Haptics.selectionAsync();
    router.replace('/');
  };

  return (
    <View
      style={[
        styles.container,
        { backgroundColor: theme.colors.background },
      ]}
    >
      {/* 404 illustration */}
      <View style={styles.illustration}>
        <Text style={[styles.errorCode, { color: theme.colors.primary }]}>
          404
        </Text>
      </View>

      <Text
        style={[styles.title, { color: theme.colors.foreground }]}
      >
        Page Not Found
      </Text>

      <Text
        style={[styles.message, { color: theme.colors.mutedForeground }]}
      >
        The page you're looking for doesn't exist or has been moved.
      </Text>

      <Pressable
        style={({ pressed }) => [
          styles.button,
          {
            backgroundColor: pressed
              ? theme.colors.primary
              : theme.colors.primary,
            opacity: pressed ? 0.8 : 1,
          },
        ]}
        onPress={handleGoHome}
        android_ripple={{ color: theme.colors.primaryForeground }}
        accessibilityRole="button"
        accessibilityLabel="Go to home screen"
      >
        <Text style={[styles.buttonText, { color: theme.colors.primaryForeground }]}>
          Go Home
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  illustration: {
    marginBottom: 24,
  },
  errorCode: {
    fontSize: 72,
    fontWeight: '800',
    opacity: 0.6,
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    marginBottom: 8,
    textAlign: 'center',
  },
  message: {
    fontSize: 15,
    textAlign: 'center',
    marginBottom: 32,
    lineHeight: 22,
    maxWidth: 300,
  },
  button: {
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 12,
  },
  buttonText: {
    fontSize: 16,
    fontWeight: '600',
  },
});
