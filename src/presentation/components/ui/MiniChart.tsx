import React, { useMemo } from 'react';
import { View, StyleSheet, ViewStyle } from 'react-native';
import Svg, { Path, Defs, LinearGradient, Stop } from 'react-native-svg';
import { useTheme } from '@/presentation/theme/useTheme';

interface MiniChartProps {
  data: number[];
  color?: string;
  height?: number;
  width?: number;
  fillGradient?: boolean;
  style?: ViewStyle;
  accessibilityLabel?: string;
}

export function MiniChart({
  data,
  color,
  height = 40,
  width,
  fillGradient = true,
  style,
  accessibilityLabel,
}: MiniChartProps) {
  const { theme } = useTheme();
  const strokeColor = color || theme.colors.primary;

  const chartData = useMemo(() => {
    if (!data || data.length < 2) return { line: '', area: '' };

    const min = Math.min(...data);
    const max = Math.max(...data);
    const range = max - min || 1;
    const chartWidth = width || 200;
    const chartHeight = height - 4; // padding
    const stepX = chartWidth / (data.length - 1);

    let linePath = '';
    let areaPath = '';

    data.forEach((value, index) => {
      const x = index * stepX;
      const y = 2 + chartHeight - ((value - min) / range) * chartHeight;

      if (index === 0) {
        linePath += `M${x} ${y}`;
        areaPath += `M${x} ${height} L${x} ${y}`;
      } else {
        // Smooth curve using cubic bezier
        const prevX = (index - 1) * stepX;
        const prevValue = data[index - 1] ?? 0;
        const prevY = 2 + chartHeight - ((prevValue - min) / range) * chartHeight;
        const cpx1 = prevX + stepX * 0.4;
        const cpx2 = x - stepX * 0.4;
        linePath += ` C${cpx1} ${prevY} ${cpx2} ${y} ${x} ${y}`;
        areaPath += ` C${cpx1} ${prevY} ${cpx2} ${y} ${x} ${y}`;
      }
    });

    // Close the area path
    const lastX = (data.length - 1) * stepX;
    areaPath += ` L${lastX} ${height} Z`;

    return { line: linePath, area: areaPath };
  }, [data, width, height]);

  if (!data || data.length < 2) {
    return (
      <View
        style={[
          styles.emptyContainer,
          {
            height,
            width: width || '100%',
            backgroundColor: theme.colors.surfaceTertiary,
            borderRadius: theme.borderRadius.sm,
          },
          style,
        ]}
        accessibilityRole="image"
        accessibilityLabel={accessibilityLabel || 'Empty chart'}
        importantForAccessibility="no-hide-descendants"
      />
    );
  }

  const chartWidth = width || 200;

  return (
    <View
      style={[{ height, width: chartWidth }, style]}
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel || 'Mini chart showing data trend'}
      importantForAccessibility="no-hide-descendants"
    >
      <Svg width={chartWidth} height={height}>
        {fillGradient && (
          <Defs>
            <LinearGradient id="miniChartGradient" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0%" stopColor={strokeColor} stopOpacity={0.3} />
              <Stop offset="100%" stopColor={strokeColor} stopOpacity={0.02} />
            </LinearGradient>
          </Defs>
        )}

        {/* Fill area */}
        {fillGradient && <Path d={chartData.area} fill="url(#miniChartGradient)" />}

        {/* Line */}
        <Path
          d={chartData.line}
          fill="none"
          stroke={strokeColor}
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  emptyContainer: {
    justifyContent: 'center',
    alignItems: 'center',
  },
});
