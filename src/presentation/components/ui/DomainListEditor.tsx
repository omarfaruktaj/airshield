import React, { useCallback, useState, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  Pressable,
  FlatList,
  StyleSheet,
  ViewStyle,
  LayoutAnimation,
  Alert,
} from 'react-native';
import Animated, {
  FadeIn,
  FadeOut,
  Layout,
  SlideInRight,
  SlideOutRight,
  useSharedValue,
  useAnimatedStyle,
  withSpring,
} from 'react-native-reanimated';
import { GestureDetector, Gesture, GestureHandlerRootView } from 'react-native-gesture-handler';
import * as Haptics from 'expo-haptics';
import { useTheme } from '@/presentation/theme/useTheme';

interface DomainListEditorProps {
  domains: string[];
  onAdd: (domain: string) => void;
  onRemove: (domain: string) => void;
  onEdit?: (oldDomain: string, newDomain: string) => void;
  style?: ViewStyle;
}

import { ThemeTokens } from '@/presentation/theme/useTheme';

interface DomainItemProps {
  domain: string;
  onRemove: (d: string) => void;
  onEdit?: (old: string, newStr: string) => void;
  theme: ThemeTokens;
}

function DomainItem({
  domain,
  onRemove,
  onEdit,
  theme,
}: DomainItemProps) {
  const translateX = useSharedValue(0);
  const itemScale = useSharedValue(1);

  const panGesture = Gesture.Pan()
    .activeOffsetX([-10, 10])
    .onUpdate((event) => {
      if (event.translationX < 0) {
        translateX.value = Math.max(event.translationX, -120);
      }
    })
    .onEnd(() => {
      if (translateX.value < -60) {
        translateX.value = withSpring(-80, { damping: 15, stiffness: 200 });
      } else {
        translateX.value = withSpring(0, { damping: 15, stiffness: 200 });
      }
    });

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }, { scale: itemScale.value }],
  }));

  const deleteButtonStyle = useAnimatedStyle(() => ({
    opacity: translateX.value < -20 ? 1 : 0,
    transform: [{ translateX: translateX.value < -20 ? 0 : 20 }],
  }));

  const handleDelete = useCallback(() => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    onRemove(domain);
  }, [domain, onRemove]);

  return (
    <View style={styles.domainItemWrapper}>
      {/* Delete button behind */}
      <Animated.View
        style={[styles.deleteButton, { backgroundColor: theme.colors.error }, deleteButtonStyle]}
      >
        <Pressable
          onPress={handleDelete}
          style={styles.deleteButtonInner}
          accessibilityRole="button"
          accessibilityLabel={`Remove ${domain}`}
          accessibilityHint={`Delete ${domain} from the list`}
        >
          <Text style={[styles.deleteButtonText, { color: theme.colors.textInverse }]}>Delete</Text>
        </Pressable>
      </Animated.View>

      {/* Main item */}
      <GestureDetector gesture={panGesture}>
        <Animated.View
          entering={SlideInRight.duration(300)}
          exiting={SlideOutRight.duration(300)}
          layout={Layout.springify()}
          style={[
            styles.domainItem,
            {
              backgroundColor: theme.colors.surface,
              borderColor: theme.colors.border,
              borderRadius: theme.borderRadius.md,
              paddingVertical: theme.spacing.md,
              paddingHorizontal: theme.spacing.md,
            },
            animatedStyle,
          ]}
        >
          <Animated.Text
            style={[
              styles.domainText,
              {
                color: theme.colors.text,
                fontSize: theme.typography.fontSize.md,
              },
            ]}
            numberOfLines={1}
          >
            {domain}
          </Animated.Text>
        </Animated.View>
      </GestureDetector>
    </View>
  );
}

export function DomainListEditor({
  domains,
  onAdd,
  onRemove,
  onEdit,
  style,
}: DomainListEditorProps) {
  const { theme } = useTheme();
  const [newDomain, setNewDomain] = useState('');
  const inputRef = useRef<TextInput>(null);

  const handleAdd = useCallback(() => {
    const trimmed = newDomain.trim().toLowerCase();
    if (!trimmed) return;

    // Basic domain validation
    const domainRegex = /^([a-z0-9]+(-[a-z0-9]+)*\.)+[a-z]{2,}$/;
    if (!domainRegex.test(trimmed) && trimmed !== '*') {
      Alert.alert('Invalid Domain', 'Please enter a valid domain name (e.g., example.com)');
      return;
    }

    if (domains.includes(trimmed)) {
      Alert.alert('Duplicate', 'This domain already exists in the list.');
      return;
    }

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    onAdd(trimmed);
    setNewDomain('');
    inputRef.current?.focus();
  }, [newDomain, domains, onAdd]);

  const renderItem = useCallback(
    ({ item }: { item: string }) => (
      <DomainItem domain={item} onRemove={onRemove} onEdit={onEdit} theme={theme} />
    ),
    [onRemove, onEdit, theme],
  );

  return (
    <GestureHandlerRootView style={[styles.container, style]}>
      {/* Input row */}
      <View
        style={[
          styles.inputRow,
          {
            marginBottom: theme.spacing.md,
            gap: theme.spacing.sm,
          },
        ]}
      >
        <TextInput
          ref={inputRef}
          value={newDomain}
          onChangeText={setNewDomain}
          placeholder="Enter domain (e.g., example.com)"
          placeholderTextColor={theme.colors.textTertiary}
          onSubmitEditing={handleAdd}
          returnKeyType="done"
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
          style={[
            styles.input,
            {
              flex: 1,
              color: theme.colors.text,
              fontSize: theme.typography.fontSize.md,
              backgroundColor: theme.colors.surfaceSecondary,
              borderRadius: theme.borderRadius.md,
              paddingHorizontal: theme.spacing.md,
              paddingVertical: theme.spacing.md,
              borderWidth: 1,
              borderColor: theme.colors.border,
              minHeight: 48,
            },
          ]}
          accessibilityLabel="New domain input"
        />
        <Pressable
          onPress={handleAdd}
          style={[
            styles.addButton,
            {
              backgroundColor: theme.colors.primary,
              borderRadius: theme.borderRadius.md,
              paddingHorizontal: theme.spacing.md,
              minHeight: 48,
              minWidth: 48,
            },
          ]}
          accessibilityRole="button"
          accessibilityLabel="Add domain"
          accessibilityHint="Add the entered domain to the list"
        >
          <Text
            style={[
              styles.addButtonText,
              { color: theme.colors.textInverse, fontSize: theme.typography.fontSize.lg, fontWeight: '700' },
            ]}
          >
            +
          </Text>
        </Pressable>
      </View>

      {/* Domain list */}
      <FlatList
        data={domains}
        keyExtractor={(item) => item}
        renderItem={renderItem}
        ItemSeparatorComponent={() => <View style={{ height: 4 }} />}
        scrollEnabled={false}
        ListEmptyComponent={
          <View style={[styles.emptyContainer, { paddingVertical: theme.spacing.xl }]}>
            <Animated.Text
              style={[
                styles.emptyText,
                { color: theme.colors.textTertiary, fontSize: theme.typography.fontSize.sm },
              ]}
            >
              No domains added yet
            </Animated.Text>
          </View>
        }
      />
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  container: {},
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  input: {},
  addButton: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  addButtonText: {},
  domainItemWrapper: {
    position: 'relative',
    overflow: 'hidden',
  },
  deleteButton: {
    position: 'absolute',
    right: 0,
    top: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
    width: 80,
    borderTopRightRadius: 8,
    borderBottomRightRadius: 8,
  },
  deleteButtonInner: {
    justifyContent: 'center',
    alignItems: 'center',
    width: '100%',
    height: '100%',
  },
  deleteButtonText: {
    fontWeight: '600',
    fontSize: 13,
  },
  domainItem: {
    borderWidth: 1,
    minHeight: 48,
    justifyContent: 'center',
  },
  domainText: {
    fontWeight: '500',
  },
  emptyContainer: {
    alignItems: 'center',
  },
  emptyText: {
    fontWeight: '400',
  },
});
