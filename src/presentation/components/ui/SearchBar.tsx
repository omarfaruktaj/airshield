import React, { useCallback, useRef } from 'react';
import { View, TextInput, Pressable, StyleSheet, ViewStyle, TextInputProps } from 'react-native';
import Animated, {
  FadeIn,
  useSharedValue,
  useAnimatedStyle,
  withSpring,
} from 'react-native-reanimated';
import { useTheme } from '@/presentation/theme/useTheme';

interface SearchBarProps extends Omit<TextInputProps, 'value' | 'onChangeText'> {
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  onFocus?: () => void;
  onBlur?: () => void;
  style?: ViewStyle;
}

export function SearchBar({
  value,
  onChangeText,
  placeholder = 'Search...',
  onFocus,
  onBlur,
  style,
  ...rest
}: SearchBarProps) {
  const { theme } = useTheme();
  const inputRef = useRef<TextInput>(null);
  const isFocused = useSharedValue(0);

  const handleFocus = useCallback(() => {
    isFocused.value = withSpring(1, { damping: 15, stiffness: 200 });
    onFocus?.();
  }, [onFocus]);

  const handleBlur = useCallback(() => {
    isFocused.value = withSpring(0, { damping: 15, stiffness: 200 });
    onBlur?.();
  }, [onBlur]);

  const handleClear = useCallback(() => {
    onChangeText('');
    inputRef.current?.focus();
  }, [onChangeText]);

  const borderAnimatedStyle = useAnimatedStyle(() => ({
    borderColor: isFocused.value ? theme.colors.primary : theme.colors.border,
    borderWidth: 1 + isFocused.value * 1,
  }));

  return (
    <Animated.View
      entering={FadeIn.duration(200)}
      style={[
        styles.container,
        {
          backgroundColor: theme.colors.surfaceSecondary,
          borderRadius: theme.borderRadius.lg,
        },
        borderAnimatedStyle,
        style,
      ]}
    >
      {/* Search icon */}
      <View style={[styles.iconContainer, { paddingLeft: theme.spacing.md }]}>
        <Animated.Text style={{ color: theme.colors.textTertiary, fontSize: 16 }}>🔍</Animated.Text>
      </View>

      <TextInput
        ref={inputRef}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={theme.colors.textTertiary}
        onFocus={handleFocus}
        onBlur={handleBlur}
        style={[
          styles.input,
          {
            color: theme.colors.text,
            fontSize: theme.typography.fontSize.md,
            paddingVertical: theme.spacing.md,
            paddingHorizontal: theme.spacing.sm,
          },
        ]}
        accessibilityRole="search"
        accessibilityLabel={placeholder}
        returnKeyType="search"
        autoCorrect={false}
        autoCapitalize="none"
        {...rest}
      />

      {/* Clear button */}
      {value.length > 0 && (
        <Pressable
          onPress={handleClear}
          style={[styles.clearButton, { paddingRight: theme.spacing.md }]}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Clear search"
          accessibilityHint="Remove search text"
        >
          <Animated.Text style={{ color: theme.colors.textTertiary, fontSize: 16 }}>
            ✕
          </Animated.Text>
        </Pressable>
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 48,
  },
  iconContainer: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  input: {
    flex: 1,
  },
  clearButton: {
    justifyContent: 'center',
    alignItems: 'center',
    minWidth: 32,
    minHeight: 32,
  },
});
