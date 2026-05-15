/**
 * Tab Navigation Layout for AirShield.
 *
 * Bottom tabs:
 * - Dashboard (shield icon) - Main protection dashboard
 * - Blocklists (list icon) - Blocklist management
 * - Apps (grid icon) - Per-app VPN profiles
 * - Settings (gear icon) - App settings
 *
 * Features:
 * - Custom tab bar with haptic feedback
 * - Active tab indicator with animation
 * - Badge on Dashboard tab showing blocked count
 * - Tab press scrolls to top
 */

import React, { useCallback, useRef } from 'react';
import { Tabs, useRouter, usePathname } from 'expo-router';
import { View, Pressable, Text, StyleSheet, Platform } from 'react-native';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { useTheme } from '@/presentation/theme/ThemeProvider';
import { useVpn } from '@infrastructure/VpnProvider';
import { useTranslation } from '@infrastructure/i18n/useTranslation';

// ── Tab Configuration ────────────────────────────────────────────────

interface TabConfig {
  name: string;
  title: string;
  icon: React.ComponentType<{ color: string; size: number }>;
  testID: string;
}

// ── SVG Icons (inline to avoid additional dependencies) ──────────────

function ShieldTabIcon({ color, size }: { color: string; size: number }) {
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{
        width: size * 0.7,
        height: size * 0.85,
        borderRadius: size * 0.15,
        borderWidth: 2,
        borderColor: color,
        alignItems: 'center',
        justifyContent: 'center',
      }}>
        <View style={{
          width: size * 0.2,
          height: size * 0.3,
          borderLeftWidth: 2,
          borderBottomWidth: 2,
          borderColor: color,
          transform: [{ rotate: '-45deg' }],
          marginTop: -size * 0.05,
        }} />
      </View>
    </View>
  );
}

function ListTabIcon({ color, size }: { color: string; size: number }) {
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      {[0, 1, 2].map((i) => (
        <View key={i} style={{
          flexDirection: 'row',
          alignItems: 'center',
          marginBottom: i < 2 ? size * 0.12 : 0,
        }}>
          <View style={{
            width: size * 0.15,
            height: size * 0.15,
            borderRadius: size * 0.075,
            backgroundColor: color,
            marginRight: size * 0.12,
          }} />
          <View style={{
            width: size * 0.45,
            height: size * 0.08,
            borderRadius: size * 0.04,
            backgroundColor: color,
          }} />
        </View>
      ))}
    </View>
  );
}

function GridTabIcon({ color, size }: { color: string; size: number }) {
  return (
    <View style={{
      width: size * 0.7,
      height: size * 0.7,
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      justifyContent: 'center',
      gap: size * 0.08,
    }}>
      {[0, 1, 2, 3].map((i) => (
        <View key={i} style={{
          width: size * 0.25,
          height: size * 0.25,
          borderRadius: size * 0.06,
          backgroundColor: color,
        }} />
      ))}
    </View>
  );
}

function GearTabIcon({ color, size }: { color: string; size: number }) {
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{
        width: size * 0.4,
        height: size * 0.4,
        borderRadius: size * 0.2,
        borderWidth: 2.5,
        borderColor: color,
        alignItems: 'center',
        justifyContent: 'center',
      }}>
        <View style={{
          width: size * 0.15,
          height: size * 0.15,
          borderRadius: size * 0.075,
          backgroundColor: color,
        }} />
      </View>
      {/* Gear teeth */}
      {[0, 45, 90, 135].map((deg) => (
        <View key={deg} style={{
          position: 'absolute',
          width: size * 0.1,
          height: size * 0.15,
          borderRadius: size * 0.03,
          backgroundColor: color,
          transform: [{ rotate: `${deg}deg` }, { translateY: -size * 0.3 }],
        }} />
      ))}
    </View>
  );
}

// ── Tab Badge Component ──────────────────────────────────────────────

function TabBadge({ count, color }: { count: number; color: string }) {
  if (count <= 0) return null;

  const displayCount = count >= 1000 ? `${Math.floor(count / 1000)}k` : count >= 100 ? '99+' : String(count);

  return (
    <View style={[styles.badge, { backgroundColor: color }]}>
      <Text style={styles.badgeText}>{displayCount}</Text>
    </View>
  );
}

// ── Animated Tab Indicator ───────────────────────────────────────────

function TabIndicator({ isActive, color }: { isActive: boolean; color: string }) {
  const scale = useSharedValue(isActive ? 1 : 0);

  // Update on isActive change
  React.useEffect(() => {
    scale.value = withSpring(isActive ? 1 : 0, {
      damping: 15,
      stiffness: 150,
    });
  }, [isActive, scale]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scaleX: scale.value }],
    opacity: scale.value,
  }));

  return (
    <Animated.View
      style={[
        styles.indicator,
        { backgroundColor: color },
        animatedStyle,
      ]}
    />
  );
}

// ── Custom Tab Bar Component ─────────────────────────────────────────

function CustomTabBar({ state, descriptors, navigation }: BottomTabBarProps) {
  const { theme } = useTheme();
  const { blockedCount } = useVpn();

  const onTabPress = useCallback(
    (route: { key: string; name: string; params?: object }, isFocused: boolean) => {
      // Haptic feedback
      Haptics.selectionAsync();

      const event = navigation.emit({
        type: 'tabPress',
        target: route.key,
        canPreventDefault: true,
      });

      if (!isFocused && !event.defaultPrevented) {
        navigation.navigate(route.name, route.params);
      }
    },
    [navigation],
  );

  const onTabLongPress = useCallback(
    (route: { key: string; name: string }) => {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      navigation.emit({
        type: 'tabLongPress',
        target: route.key,
      });
    },
    [navigation],
  );

  return (
    <View
      style={[
        styles.tabBar,
        {
          backgroundColor: theme.colors.card,
          borderTopColor: theme.colors.border,
        },
      ]}
    >
      {state.routes.map((route: { key: string; name: string; params?: object }, index: number) => {
        const descriptor = descriptors[route.key];
        if (!descriptor) return null;
        
        const { options } = descriptor;
        const isFocused = state.index === index;
        const label = options.title ?? route.name;

        // Determine icon
        let IconComponent = ShieldTabIcon;
        let showBadge = false;
        switch (route.name) {
          case 'index':
            IconComponent = ShieldTabIcon;
            showBadge = true;
            break;
          case 'blocklists':
            IconComponent = ListTabIcon;
            break;
          case 'apps':
            IconComponent = GridTabIcon;
            break;
          case 'settings':
            IconComponent = GearTabIcon;
            break;
        }

        const iconColor = isFocused
          ? theme.colors.primary
          : theme.colors.mutedForeground;

        return (
          <Pressable
            key={route.key}
            onPress={() => onTabPress(route, isFocused)}
            onLongPress={() => onTabLongPress(route)}
            style={styles.tabItem}
            accessibilityRole="button"
            accessibilityState={isFocused ? { selected: true } : {}}
            accessibilityLabel={label}
            testID={`tab-${route.name}`}
            android_ripple={{ color: theme.colors.muted, borderless: true }}
          >
            <View style={styles.tabContent}>
              <View>
                <IconComponent color={iconColor} size={24} />
                {showBadge && <TabBadge count={blockedCount} color={theme.colors.destructive} />}
              </View>
              <Text
                style={[
                  styles.tabLabel,
                  {
                    color: iconColor,
                    fontWeight: isFocused ? '600' : '400',
                  },
                ]}
                numberOfLines={1}
              >
                {label}
              </Text>
              <TabIndicator isActive={isFocused} color={theme.colors.primary} />
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

// ── Tab Layout Component ─────────────────────────────────────────────

export default function TabLayout() {
  const { theme } = useTheme();
  const { t } = useTranslation();

  return (
    <Tabs
      tabBar={(props) => <CustomTabBar {...props} />}
      screenOptions={{
        headerShown: false,
        animation: 'shift',
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: t('shield.title'),
        }}
      />
      <Tabs.Screen
        name="blocklists"
        options={{
          title: t('blocklists.title'),
        }}
      />
      <Tabs.Screen
        name="apps"
        options={{
          title: t('apps.title'),
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: t('settings.title'),
        }}
      />
      {/* Hidden tab screens - accessible via navigation but not in tab bar */}
      <Tabs.Screen
        name="analytics"
        options={{
          title: 'Analytics',
          href: null,
        }}
      />
      <Tabs.Screen
        name="schedules"
        options={{
          title: 'Schedules',
          href: null,
        }}
      />
      <Tabs.Screen
        name="add-schedule"
        options={{
          title: 'Add Schedule',
          href: null,
        }}
      />
    </Tabs>
  );
}

// ── Styles ───────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  tabBar: {
    flexDirection: 'row',
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingBottom: Platform.select({ ios: 20, android: 8 }),
    paddingTop: 6,
    height: Platform.select({ ios: 80, android: 60 }),
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabContent: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  tabLabel: {
    fontSize: 10,
    marginTop: 2,
  },
  badge: {
    position: 'absolute',
    top: -4,
    right: -8,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  badgeText: {
    color: '#ffffff',
    fontSize: 9,
    fontWeight: '700',
  },
  indicator: {
    width: 16,
    height: 3,
    borderRadius: 1.5,
    marginTop: 2,
  },
});
