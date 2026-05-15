/**
 * Root Layout - AirShield app entry point with Expo Router.
 *
 * Provider nesting order (outermost to innermost):
 * 1. SentryErrorBoundary - Catches unhandled React errors
 * 2. ServiceProvider - DI container for repositories
 * 3. QueryClientProvider - TanStack Query for server state
 * 4. ThemeProvider - Light/Dark/OLED theme management
 * 5. I18nextProvider - Internationalization
 * 6. VpnProvider - VPN state and control
 * 7. Stack Navigator - File-based routing
 *
 * Also handles:
 * - Onboarding redirect check
 * - Deep linking setup
 * - Splash screen hide
 * - Sentry initialization
 */

import React, { useEffect, useState } from 'react';
import { Stack, useRouter, useRootNavigationState } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import * as Linking from 'expo-linking';
import { I18nextProvider } from 'react-i18next';

// ── Infrastructure ───────────────────────────────────────────────────
import { SentryErrorBoundary, initSentry } from '@infrastructure/monitoring/SentryService';
import { ServiceProvider, useServiceContainer } from '@infrastructure/di/ServiceContext';
import { QueryClientProvider } from '@infrastructure/QueryClientProvider';
import { ThemeProvider, useTheme } from '@/presentation/theme/ThemeProvider';
import i18n from '@infrastructure/i18n/i18n';
import { VpnProvider, useVpn } from '@infrastructure/VpnProvider';
import { setRouter, handleDeepLink } from '@infrastructure/navigation/NavigationService';
import { StorageKeys } from '@shared/constants/AppConstants';
import { logger } from '@infrastructure/monitoring/Logger';
import { mmkvStorage } from '@/data/local/MmkvStorage';

// ── Keep splash screen visible until we're ready ─────────────────────

import { registerGlobalBackgroundTasks, initBackgroundFetch } from '@infrastructure/BackgroundTasks';

// Register background tasks at the top level
registerGlobalBackgroundTasks();

SplashScreen.preventAutoHideAsync();

// ── Inner App (needs providers context) ──────────────────────────────

function InnerApp() {
  const container = useServiceContainer();
  const router = useRouter();
  const { isDark } = useTheme();
  const [isReady, setIsReady] = useState(false);
  const rootNavigationState = useRootNavigationState();
  const navigationKey = rootNavigationState?.key;

  // ── Initialize and check onboarding ────────────────────────────────
  useEffect(() => {
    // Only run when navigation is mounted and ready
    if (!navigationKey) return;

    async function prepare() {
      try {
        // Set up the router reference for imperative navigation
        setRouter(router);

        // Initialize services (seed blocklists, etc.)
        await container.initializeServices();

        // Initialize background fetch for schedules
        await initBackgroundFetch();

        // Check onboarding status
        const onboardingCompleted = mmkvStorage.getString(StorageKeys.ONBOARDING_COMPLETED);
        if (onboardingCompleted !== 'true') {
          // Redirect to onboarding if not completed
          router.replace('/onboarding');
        }
      } catch (e) {
        logger.warn('RootLayout', 'Preparation error:', e);
      } finally {
        setIsReady(true);
        // Hide splash screen once we're ready
        await SplashScreen.hideAsync();
      }
    }

    prepare();
  }, [router, navigationKey]);

  // ── Handle deep links ──────────────────────────────────────────────
  useEffect(() => {
    const subscription = Linking.addEventListener('url', ({ url }) => {
      handleDeepLink(url);
    });

    // Check for initial deep link
    Linking.getInitialURL().then((url) => {
      if (url) {
        handleDeepLink(url);
      }
    });

    return () => {
      subscription.remove();
    };
  }, []);

  // ── Status bar style based on theme ────────────────────────────────
  const statusBarStyle = isDark ? 'light' : 'dark';

  return (
    <>
      <StatusBar style={statusBarStyle} />
      <Stack
        screenOptions={{
          headerShown: false,
          animation: 'slide_from_right',
          contentStyle: {
            backgroundColor: isDark ? '#0f172a' : '#ffffff',
          },
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen
          name="onboarding/index"
          options={{
            headerShown: false,
            animation: 'fade',
          }}
        />
        <Stack.Screen
          name="blocklist-detail"
          options={{
            headerShown: true,
            headerTitle: '',
            animation: 'slide_from_right',
          }}
        />
        <Stack.Screen
          name="filter-rule-edit"
          options={{
            headerShown: true,
            headerTitle: '',
            animation: 'slide_from_right',
            presentation: 'modal',
          }}
        />
        <Stack.Screen
          name="schedule-editor"
          options={{
            headerShown: true,
            headerTitle: '',
            animation: 'slide_from_right',
          }}
        />
        <Stack.Screen
          name="import-export"
          options={{
            headerShown: true,
            headerTitle: '',
            animation: 'slide_from_right',
          }}
        />
        <Stack.Screen
          name="about"
          options={{
            headerShown: true,
            headerTitle: '',
            animation: 'slide_from_right',
          }}
        />
        <Stack.Screen
          name="privacy-policy"
          options={{
            headerShown: true,
            headerTitle: '',
            animation: 'slide_from_right',
          }}
        />
        <Stack.Screen
          name="domain-editor"
          options={{
            headerShown: true,
            headerTitle: '',
            animation: 'slide_from_right',
          }}
        />
        <Stack.Screen
          name="add-source"
          options={{
            headerShown: true,
            headerTitle: '',
            animation: 'slide_from_right',
          }}
        />
      </Stack>
    </>
  );
}

// ── Root Layout Component ────────────────────────────────────────────

export default function RootLayout() {
  // Initialize Sentry early
  useEffect(() => {
    initSentry();
  }, []);

  // Initialize the ServiceContainer (repositories are lazily created)
  const [container] = useState(() => {
    const { getServiceContainer } = require('@infrastructure/di/ServiceContainer');
    return getServiceContainer();
  });

  return (
    <SentryErrorBoundary>
      <ServiceProvider container={container}>
        <QueryClientProvider storage={mmkvStorage}>
          <ThemeProvider storage={mmkvStorage}>
            <I18nextProvider i18n={i18n}>
              <VpnProvider>
                <InnerApp />
              </VpnProvider>
            </I18nextProvider>
          </ThemeProvider>
        </QueryClientProvider>
      </ServiceProvider>
    </SentryErrorBoundary>
  );
}
