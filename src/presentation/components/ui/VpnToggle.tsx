import React, { useCallback, useEffect } from 'react';
import { View, Pressable, StyleSheet, Dimensions } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withTiming,
  withSpring,
  withSequence,
  Easing,
  interpolateColor,
  FadeIn,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import Svg, { Circle, Defs, RadialGradient, Stop, Path } from 'react-native-svg';
import { useTheme } from '@/presentation/theme/useTheme';

interface VpnToggleProps {
  isActive: boolean;
  onToggle: () => void;
  isConnecting?: boolean;
  size?: number;
}

const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const AnimatedPath = Animated.createAnimatedComponent(Path);

export function VpnToggle({
  isActive,
  onToggle,
  isConnecting = false,
  size = 180,
}: VpnToggleProps) {
  const { theme } = useTheme();

  const pulseScale = useSharedValue(1);
  const glowOpacity = useSharedValue(0);
  const ringScale = useSharedValue(1);
  const buttonScale = useSharedValue(1);
  const rotation = useSharedValue(0);
  const progress = useSharedValue(isActive ? 1 : 0);

  useEffect(() => {
    progress.value = withSpring(isActive ? 1 : 0, { damping: 15, stiffness: 120 });
  }, [isActive]);

  useEffect(() => {
    if (isActive && !isConnecting) {
      // Pulse glow ring animation when active
      pulseScale.value = withRepeat(
        withSequence(
          withTiming(1.15, { duration: 2000, easing: Easing.inOut(Easing.ease) }),
          withTiming(1, { duration: 2000, easing: Easing.inOut(Easing.ease) }),
        ),
        -1,
        false,
      );
      glowOpacity.value = withRepeat(
        withSequence(
          withTiming(0.6, { duration: 2000, easing: Easing.inOut(Easing.ease) }),
          withTiming(0.2, { duration: 2000, easing: Easing.inOut(Easing.ease) }),
        ),
        -1,
        false,
      );
    } else if (isConnecting) {
      pulseScale.value = withRepeat(
        withSequence(
          withTiming(1.05, { duration: 800, easing: Easing.inOut(Easing.ease) }),
          withTiming(1, { duration: 800, easing: Easing.inOut(Easing.ease) }),
        ),
        -1,
        false,
      );
      glowOpacity.value = withTiming(0.4, { duration: 500 });
      rotation.value = withRepeat(
        withTiming(360, { duration: 3000, easing: Easing.linear }),
        -1,
        false,
      );
    } else {
      pulseScale.value = withSpring(1);
      glowOpacity.value = withTiming(0, { duration: 500 });
      rotation.value = withTiming(0, { duration: 500 });
    }
  }, [isActive, isConnecting]);

  const handleToggle = useCallback(() => {
    Haptics.notificationAsync(
      isActive
        ? Haptics.NotificationFeedbackType.Warning
        : Haptics.NotificationFeedbackType.Success,
    );
    buttonScale.value = withSpring(0.92, { damping: 10, stiffness: 300 }, (finished) => {
      if (finished) {
        buttonScale.value = withSpring(1, { damping: 12, stiffness: 200 });
      }
    });
    onToggle();
  }, [isActive, onToggle]);

  const buttonAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: buttonScale.value }],
  }));

  const glowAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pulseScale.value }],
    opacity: glowOpacity.value,
  }));

  const ringAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pulseScale.value * 1.05 }],
  }));

  const innerBgColor = isActive
    ? theme.colors.success
    : isConnecting
      ? theme.colors.warning
      : theme.colors.surfaceSecondary;
  const ringColor = isActive
    ? theme.colors.success
    : isConnecting
      ? theme.colors.warning
      : theme.colors.textTertiary;

  const strokeWidth = 4;
  const center = size / 2;
  const radius = (size - strokeWidth * 2) / 2;

  return (
    <View style={[styles.container, { width: size, height: size }]}>
      {/* Outer glow */}
      <Animated.View style={[StyleSheet.absoluteFill, glowAnimatedStyle]}>
        <Svg width={size} height={size}>
          <Defs>
            <RadialGradient id="vpnGlow" cx="50%" cy="50%" r="50%">
              <Stop offset="0%" stopColor={ringColor} stopOpacity={0.3} />
              <Stop offset="70%" stopColor={ringColor} stopOpacity={0.1} />
              <Stop offset="100%" stopColor={ringColor} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Circle cx={center} cy={center} r={size / 2} fill="url(#vpnGlow)" />
        </Svg>
      </Animated.View>

      {/* Ring */}
      <Animated.View style={[StyleSheet.absoluteFill, ringAnimatedStyle]}>
        <Svg width={size} height={size}>
          <Circle
            cx={center}
            cy={center}
            r={radius}
            fill="none"
            stroke={ringColor}
            strokeWidth={strokeWidth}
            strokeOpacity={isActive ? 0.4 : isConnecting ? 0.3 : 0.15}
          />
        </Svg>
      </Animated.View>

      {/* Main button */}
      <Pressable
        onPress={handleToggle}
        accessibilityRole="switch"
        accessibilityState={{ checked: isActive }}
        accessibilityLabel={
          isActive ? 'VPN is active. Tap to disconnect.' : 'VPN is inactive. Tap to connect.'
        }
        accessibilityHint={
          isActive ? 'Disconnect VPN and disable protection' : 'Connect VPN and enable protection'
        }
        style={StyleSheet.absoluteFill}
      >
        <Animated.View
          style={[
            styles.button,
            {
              width: size * 0.78,
              height: size * 0.78,
              borderRadius: (size * 0.78) / 2,
              backgroundColor: innerBgColor,
            },
            buttonAnimatedStyle,
          ]}
        >
          {/* Power icon */}
          <Svg width={size * 0.3} height={size * 0.3} viewBox="0 0 24 24">
            {/* Power button vertical line */}
            <AnimatedPath
              d="M12 2 L12 10"
              stroke={
                isActive || isConnecting ? theme.colors.textInverse : theme.colors.textSecondary
              }
              strokeWidth={2.5}
              strokeLinecap="round"
            />
            {/* Power button arc */}
            <AnimatedPath
              d="M7.5 5.5 C4.5 7.5 3 11 3 14.5 C3 19 7 22 12 22 C17 22 21 19 21 14.5 C21 11 19.5 7.5 16.5 5.5"
              fill="none"
              stroke={
                isActive || isConnecting ? theme.colors.textInverse : theme.colors.textSecondary
              }
              strokeWidth={2.5}
              strokeLinecap="round"
            />
          </Svg>
        </Animated.View>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  button: {
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: '0 4 12 rgba(0, 0, 0, 0.15)',
    elevation: 8,
  },
});
