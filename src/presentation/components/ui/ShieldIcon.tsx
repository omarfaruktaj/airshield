import React, { useEffect } from 'react';
import { StyleSheet } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedProps,
  withRepeat,
  withTiming,
  withSequence,
  Easing,
  useAnimatedStyle,
} from 'react-native-reanimated';
import Svg, { Path, Defs, RadialGradient, Stop } from 'react-native-svg';
import { useTheme } from '@/presentation/theme/useTheme';

type ShieldState = 'protected' | 'unprotected' | 'connecting';

interface ShieldIconProps {
  state?: ShieldState;
  size?: number;
  animated?: boolean;
  accessibilityLabel?: string;
}

const AnimatedSvg = Animated.createAnimatedComponent(Svg);

export function ShieldIcon({
  state = 'unprotected',
  size = 48,
  animated = true,
  accessibilityLabel,
}: ShieldIconProps) {
  const { theme } = useTheme();
  const pulseValue = useSharedValue(0);
  const rotateValue = useSharedValue(0);
  const colorProgress = useSharedValue(
    state === 'protected' ? 1 : state === 'connecting' ? 0.5 : 0,
  );

  useEffect(() => {
    if (state === 'protected' && animated) {
      pulseValue.value = withRepeat(
        withSequence(
          withTiming(1, { duration: 1500, easing: Easing.inOut(Easing.ease) }),
          withTiming(0, { duration: 1500, easing: Easing.inOut(Easing.ease) }),
        ),
        -1,
        false,
      );
    } else {
      pulseValue.value = withTiming(0, { duration: 300 });
    }

    if (state === 'connecting' && animated) {
      rotateValue.value = withRepeat(
        withTiming(360, { duration: 2000, easing: Easing.linear }),
        -1,
        false,
      );
    } else {
      rotateValue.value = withTiming(0, { duration: 300 });
    }

    const target = state === 'protected' ? 1 : state === 'connecting' ? 0.5 : 0;
    colorProgress.value = withTiming(target, { duration: 500 });
  }, [state, animated]);

  const animatedContainerStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: state === 'connecting' ? `${rotateValue.value}deg` : '0deg' }],
  }));

  const stateColors = {
    protected: theme.colors.success,
    unprotected: theme.colors.textTertiary,
    connecting: theme.colors.warning,
  };

  const fillColor = stateColors[state];

  // Shield SVG path
  const shieldPath = `M${size / 2} ${size * 0.08}
    L${size * 0.88} ${size * 0.22}
    L${size * 0.88} ${size * 0.52}
    Q${size * 0.88} ${size * 0.82} ${size / 2} ${size * 0.94}
    Q${size * 0.12} ${size * 0.82} ${size * 0.12} ${size * 0.52}
    L${size * 0.12} ${size * 0.22}
    Z`;

  // Checkmark path inside shield
  const checkPath = `M${size * 0.35} ${size * 0.5}
    L${size * 0.45} ${size * 0.6}
    L${size * 0.65} ${size * 0.38}`;

  return (
    <AnimatedSvg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel || `Shield: ${state}`}
      aria-busy={state === 'connecting'}
      style={[animatedContainerStyle]}
    >
      {/* Glow effect for protected state */}
      {state === 'protected' && animated && (
        <Defs>
          <RadialGradient id="shieldGlow" cx="50%" cy="50%" r="50%">
            <Stop offset="0%" stopColor={fillColor} stopOpacity={0.3 + pulseValue.value * 0.2} />
            <Stop offset="100%" stopColor={fillColor} stopOpacity={0} />
          </RadialGradient>
        </Defs>
      )}

      {/* Glow background circle */}
      {state === 'protected' && animated && (
        <Path
          d={`M${size / 2} ${size * 0.5} m${-size * 0.45} 0 a${size * 0.45} ${size * 0.45} 0 1 0 ${size * 0.9} 0 a${size * 0.45} ${size * 0.45} 0 1 0 ${-size * 0.9} 0`}
          fill="url(#shieldGlow)"
        />
      )}

      {/* Shield outline */}
      <Path d={shieldPath} fill={fillColor} fillOpacity={0.15} stroke={fillColor} strokeWidth={2} />

      {/* Shield fill */}
      <Path d={shieldPath} fill={fillColor} fillOpacity={0.1 + (state === 'protected' ? 0.1 : 0)} />

      {/* Checkmark (protected) or X (unprotected) */}
      {state === 'protected' && (
        <Path
          d={checkPath}
          fill="none"
          stroke={fillColor}
          strokeWidth={2.5}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}

      {/* Loading dots for connecting */}
      {state === 'connecting' && (
        <>
          <Path
            d={`M${size * 0.38} ${size * 0.5} a${size * 0.03} ${size * 0.03} 0 1 0 ${size * 0.06} 0 a${size * 0.03} ${size * 0.03} 0 1 0 ${-size * 0.06} 0`}
            fill={fillColor}
          />
          <Path
            d={`M${size * 0.47} ${size * 0.5} a${size * 0.03} ${size * 0.03} 0 1 0 ${size * 0.06} 0 a${size * 0.03} ${size * 0.03} 0 1 0 ${-size * 0.06} 0`}
            fill={fillColor}
          />
          <Path
            d={`M${size * 0.56} ${size * 0.5} a${size * 0.03} ${size * 0.03} 0 1 0 ${size * 0.06} 0 a${size * 0.03} ${size * 0.03} 0 1 0 ${-size * 0.06} 0`}
            fill={fillColor}
          />
        </>
      )}
    </AnimatedSvg>
  );
}

const styles = StyleSheet.create({});
