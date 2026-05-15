/**
 * Expo app configuration for AirShield.
 *
 * Configures:
 * - App metadata (name, bundle identifier, version)
 * - Android VPN service and foreground service permissions
 * - iOS Network Extension entitlement
 * - Splash screen theming
 * - Expo plugins (router, font, secure-store, notifications)
 * - EAS project ID placeholder
 */

import type { ExpoConfig } from 'expo/config';

const config: ExpoConfig = {
  name: 'AirShield',
  slug: 'AirShield',
  version: '1.0.0',
  orientation: 'portrait',
  icon: './assets/icon.png',
  userInterfaceStyle: 'automatic',

  scheme: 'airshield',

  splash: {
    image: './assets/splash-icon.png',
    resizeMode: 'contain',
    backgroundColor: '#10b981',
  },

  ios: {
    supportsTablet: true,
    bundleIdentifier: 'com.airshield.app',
    infoPlist: {
      UIBackgroundModes: ['network-auth'],
    },
    entitlements: {
      'com.apple.developer.networking.networkextension': [
        'packet-tunnel-provider',
      ],
    },
  },

  android: { 
    package: 'com.airshield.app',
    adaptiveIcon: {
      foregroundImage: './assets/adaptive-icon.png',
      backgroundColor: '#10b981',
    },
    intentFilters: [
      {
        action: 'android.net.VpnService',
        category: ['android.intent.category.DEFAULT'],
      },
    ],
    permissions: [
      'android.permission.FOREGROUND_SERVICE',
      'android.permission.FOREGROUND_SERVICE_SPECIAL_USE',
    ],
  },

  web: {
    favicon: './assets/favicon.png',
  },

  plugins: [
    'expo-router',
    'expo-font',
    'expo-secure-store',
    [
      'expo-notifications',
      {
        icon: './assets/icon.png',
        color: '#10b981',
      },
    ],
    [
      'expo-splash-screen',
      {
        backgroundColor: '#10b981',
        image: './assets/splash-icon.png',
        imageWidth: 200,
      },
    ],
    './modules/expo-vpn-local/plugin',
  ],

  extra: {
    eas: {
      projectId: process.env.EXPO_PUBLIC_EAS_PROJECT_ID || 'airshield-v3-prod',
    },
  },
};

export default config;
