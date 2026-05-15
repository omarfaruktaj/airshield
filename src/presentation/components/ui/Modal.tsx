import React, { useCallback } from 'react';
import { View, Pressable, Modal as RNModal, StyleSheet, ViewStyle, Dimensions } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withTiming,
  FadeIn,
  FadeOut,
  runOnJS,
} from 'react-native-reanimated';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import { useTheme } from '@/presentation/theme/useTheme';

interface ModalProps {
  visible: boolean;
  onClose: () => void;
  title?: string;
  children: React.ReactNode;
  snapPoints?: number[]; // percentages of screen height, e.g. [0.5, 0.8]
  style?: ViewStyle;
}

const { height: SCREEN_HEIGHT } = Dimensions.get('window');

export function Modal({
  visible,
  onClose,
  title,
  children,
  snapPoints = [0.6],
  style,
}: ModalProps) {
  const { theme } = useTheme();
  const translateY = useSharedValue(0);
  const backdropOpacity = useSharedValue(0);
  const sheetOpacity = useSharedValue(0);

  const maxSnap = snapPoints[snapPoints.length - 1] || 0.6;
  const sheetHeight = SCREEN_HEIGHT * maxSnap;

  React.useEffect(() => {
    if (visible) {
      backdropOpacity.value = withTiming(1, { duration: 300 });
      sheetOpacity.value = withSpring(1, { damping: 20, stiffness: 150 });
      translateY.value = withSpring(0, { damping: 20, stiffness: 150 });
    } else {
      backdropOpacity.value = withTiming(0, { duration: 200 });
      translateY.value = withTiming(sheetHeight, { duration: 200 });
    }
  }, [visible]);

  const backdropAnimatedStyle = useAnimatedStyle(() => ({
    opacity: backdropOpacity.value,
  }));

  const sheetAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }],
    opacity: sheetOpacity.value,
  }));

  const gesture = Gesture.Pan()
    .onUpdate((event) => {
      if (event.translationY > 0) {
        translateY.value = event.translationY;
      }
    })
    .onEnd((event) => {
      if (event.translationY > 100 || event.velocityY > 500) {
        translateY.value = withTiming(sheetHeight, { duration: 200 }, (finished) => {
          if (finished) {
            runOnJS(onClose)();
          }
        });
      } else {
        translateY.value = withSpring(0, { damping: 20, stiffness: 150 });
      }
    });

  return (
    <RNModal
      visible={visible}
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <GestureHandlerRootView style={StyleSheet.absoluteFill}>
        {/* Backdrop */}
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Close modal"
          accessibilityHint="Tap to close this dialog"
        >
          <Animated.View
            style={[
              StyleSheet.absoluteFill,
              { backgroundColor: theme.colors.overlay },
              backdropAnimatedStyle,
            ]}
          />
        </Pressable>

        {/* Sheet */}
        <View style={styles.sheetContainer}>
          <GestureDetector gesture={gesture}>
            <Animated.View
              style={[
                styles.sheet,
                {
                  height: sheetHeight,
                  backgroundColor: theme.colors.background,
                  borderTopLeftRadius: theme.borderRadius.xl,
                  borderTopRightRadius: theme.borderRadius.xl,
                },
                sheetAnimatedStyle,
                style,
              ]}
            >
              {/* Drag handle */}
              <View style={styles.handleContainer}>
                <View
                  style={[
                    styles.handle,
                    {
                      backgroundColor: theme.colors.textTertiary,
                      borderRadius: 3,
                    },
                  ]}
                />
              </View>

              {/* Title */}
              {title && (
                <View
                  style={[
                    styles.titleContainer,
                    {
                      borderBottomColor: theme.colors.borderLight,
                      paddingVertical: theme.spacing.md,
                      paddingHorizontal: theme.spacing.lg,
                    },
                  ]}
                >
                  <Animated.Text
                    style={[
                      styles.title,
                      {
                        color: theme.colors.text,
                        fontSize: theme.typography.fontSize.lg,
                      },
                    ]}
                  >
                    {title}
                  </Animated.Text>
                </View>
              )}

              {/* Content */}
              <View style={[styles.content, { paddingHorizontal: theme.spacing.lg }]}>
                {children}
              </View>
            </Animated.View>
          </GestureDetector>
        </View>
      </GestureHandlerRootView>
    </RNModal>
  );
}

const styles = StyleSheet.create({
  sheetContainer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
  },
  sheet: {
    width: '100%',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 16,
  },
  handleContainer: {
    alignItems: 'center',
    paddingVertical: 12,
  },
  handle: {
    width: 36,
    height: 5,
  },
  titleContainer: {
    borderBottomWidth: 1,
  },
  title: {
    fontWeight: '700',
  },
  content: {
    flex: 1,
  },
});
