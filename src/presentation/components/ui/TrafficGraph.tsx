import React, { useEffect, useMemo } from 'react';
import { View, StyleSheet, ViewStyle, Dimensions, I18nManager } from 'react-native';
import Svg, { Path, Defs, LinearGradient, Stop, Line, Text as SvgText, G } from 'react-native-svg';
import Animated, {
  useSharedValue,
  withTiming,
  Easing,
} from 'react-native-reanimated';
import { useTheme } from '@/presentation/theme/useTheme';

interface TrafficDataPoint {
  timestamp: number;
  blocked: number;
  allowed: number;
}

interface TrafficGraphProps {
  data: TrafficDataPoint[];
  height?: number;
  width?: number;
  animated?: boolean;
  style?: ViewStyle;
  accessibilityLabel?: string;
}

export function TrafficGraph({
  data,
  height = 200,
  width,
  animated = true,
  style,
  accessibilityLabel,
}: TrafficGraphProps) {
  const { theme } = useTheme();
  const drawProgress = useSharedValue(0);
  const isRTL = I18nManager.isRTL;

  useEffect(() => {
    if (animated && data.length > 1) {
      drawProgress.value = withTiming(1, {
        duration: 1500,
        easing: Easing.bezier(0.25, 0.1, 0.25, 1),
      });
    } else {
      drawProgress.value = 1;
    }
  }, [data, animated]);

  const chartWidth = width || Dimensions.get('window').width - 48;
  const padding = { top: 20, right: 16, bottom: 30, left: 40 };
  const graphWidth = chartWidth - padding.left - padding.right;
  const graphHeight = height - padding.top - padding.bottom;

  const { blockedLine, allowedLine, blockedArea, allowedArea, yLabels, maxVal } = useMemo(() => {
    if (!data || data.length < 2) {
      return {
        blockedLine: '',
        allowedLine: '',
        blockedArea: '',
        allowedArea: '',
        yLabels: [],
        maxVal: 100,
      };
    }

    const allValues = data.flatMap((d) => [d.blocked, d.allowed]);
    const max = Math.max(...allValues, 1);
    const niceMax = Math.ceil(max / 10) * 10;

    const stepX = graphWidth / (data.length - 1);

    function getX(i: number) {
      const x = padding.left + i * stepX;
      return isRTL ? chartWidth - x + (padding.left - padding.right) : x;
    }

    // Build line paths using smooth curves
    function buildLinePath(key: 'blocked' | 'allowed') {
      let path = '';
      data.forEach((point, i) => {
        const x = getX(i);
        const y = padding.top + graphHeight - (point[key] / niceMax) * graphHeight;
        if (i === 0) {
          path += `M${x} ${y}`;
        } else {
          const prevX = getX(i - 1);
          const prevDataPoint = data[i - 1];
          if (!prevDataPoint) return;
          const prevVal = prevDataPoint[key];
          const prevY = padding.top + graphHeight - (prevVal / niceMax) * graphHeight;
          const cpx1 = isRTL ? prevX - stepX * 0.35 : prevX + stepX * 0.35;
          const cpx2 = isRTL ? x + stepX * 0.35 : x - stepX * 0.35;
          path += ` C${cpx1} ${prevY} ${cpx2} ${y} ${x} ${y}`;
        }
      });
      return path;
    }

    function buildAreaPath(key: 'blocked' | 'allowed') {
      const linePath = buildLinePath(key);
      const lastX = getX(data.length - 1);
      const firstX = getX(0);
      return `${linePath} L${lastX} ${padding.top + graphHeight} L${firstX} ${padding.top + graphHeight} Z`;
    }

    // Y-axis labels
    const labels = [];
    const labelCount = 4;
    for (let i = 0; i <= labelCount; i++) {
      const value = Math.round((niceMax / labelCount) * i);
      const y = padding.top + graphHeight - (i / labelCount) * graphHeight;
      labels.push({ value, y });
    }

    return {
      blockedLine: buildLinePath('blocked'),
      allowedLine: buildLinePath('allowed'),
      blockedArea: buildAreaPath('blocked'),
      allowedArea: buildAreaPath('allowed'),
      yLabels: labels,
      maxVal: niceMax,
    };
  }, [data, graphWidth, graphHeight, padding.left, padding.top, isRTL, chartWidth]);

  if (!data || data.length < 2) {
    return (
      <View
        style={[
          styles.empty,
          {
            height,
            width: chartWidth,
            backgroundColor: theme.colors.surface,
            borderRadius: theme.borderRadius.lg,
          },
          style,
        ]}
        accessibilityRole="image"
        accessibilityLabel={accessibilityLabel || 'Empty traffic graph'}
        importantForAccessibility="no-hide-descendants"
      />
    );
  }

  return (
    <View
      style={[{ height, width: chartWidth }, style]}
      accessibilityRole="image"
      accessibilityLabel={
        accessibilityLabel || 'Traffic graph showing blocked and allowed requests over time'
      }
      importantForAccessibility="no-hide-descendants"
    >
      <Svg width={chartWidth} height={height}>
        <Defs>
          <LinearGradient id="blockedGradient" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0%" stopColor={theme.colors.error} stopOpacity={0.25} />
            <Stop offset="100%" stopColor={theme.colors.error} stopOpacity={0.02} />
          </LinearGradient>
          <LinearGradient id="allowedGradient" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0%" stopColor={theme.colors.success} stopOpacity={0.2} />
            <Stop offset="100%" stopColor={theme.colors.success} stopOpacity={0.02} />
          </LinearGradient>
        </Defs>

        {/* Grid lines */}
        {yLabels.map((label, i) => (
          <G key={i}>
            <Line
              x1={isRTL ? padding.right : padding.left}
              y1={label.y}
              x2={isRTL ? chartWidth - padding.left : chartWidth - padding.right}
              y2={label.y}
              stroke={theme.colors.borderLight}
              strokeWidth={1}
            />
            <SvgText
              x={isRTL ? chartWidth - padding.left + 8 : padding.left - 8}
              y={label.y + 4}
              textAnchor={isRTL ? "start" : "end"}
              fill={theme.colors.textTertiary}
              fontSize={10}
            >
              {label.value}
            </SvgText>
          </G>
        ))}

        {/* Allowed area */}
        <Path d={allowedArea} fill="url(#allowedGradient)" />

        {/* Blocked area */}
        <Path d={blockedArea} fill="url(#blockedGradient)" />

        {/* Allowed line */}
        <Path
          d={allowedLine}
          fill="none"
          stroke={theme.colors.success}
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Blocked line */}
        <Path
          d={blockedLine}
          fill="none"
          stroke={theme.colors.error}
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Legend */}
        <G transform={`translate(${isRTL ? chartWidth - padding.left - 150 : padding.left}, ${height - 8})`}>
          <Line x1={0} y1={0} x2={12} y2={0} stroke={theme.colors.success} strokeWidth={2} />
          <SvgText x={16} y={4} fill={theme.colors.textSecondary} fontSize={10}>
            Allowed
          </SvgText>
          <Line x1={70} y1={0} x2={82} y2={0} stroke={theme.colors.error} strokeWidth={2} />
          <SvgText x={86} y={4} fill={theme.colors.textSecondary} fontSize={10}>
            Blocked
          </SvgText>
        </G>
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  empty: {
    justifyContent: 'center',
    alignItems: 'center',
  },
});
