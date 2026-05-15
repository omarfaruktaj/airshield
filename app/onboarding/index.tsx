/**
 * Onboarding Screen - Multi-step wizard for first-time setup.
 *
 * Steps:
 * 1. Welcome screen with app description and features
 * 2. Why we need VPN permission (explainer)
 * 3. System VPN permission dialog handler
 * 4. Choose your blocklists (pre-selected defaults)
 * 5. All set! → Dashboard
 *
 * Features:
 * - Skip option at each step
 * - Progress dots at bottom
 * - Clean animations between steps using react-native-reanimated
 * - Fully accessible
 */

import React, { useCallback, useEffect, useRef } from 'react';
import {
  View,
  ScrollView,
  Pressable,
  StyleSheet,
  Dimensions,
} from 'react-native';
import Animated, {
  FadeIn,
  FadeInDown,
  FadeInRight,
  FadeOutLeft,
  SlideInRight,
  SlideOutLeft,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
  Easing,
  runOnJS,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { useTheme } from '@/presentation/theme/useTheme';
import { useTranslation } from '@infrastructure/i18n/useTranslation';
import { useOnboarding, ONBOARDING_STEPS } from '@/presentation/hooks/useOnboarding';
import {
  Button,
  Card,
  CardContent,
  ShieldIcon,
  Badge,
  ToggleChip,
} from '@/presentation/components/ui';
import { PREDEFINED_BLOCKLISTS } from '@shared/constants/AppConstants';

// ── Onboarding Screen ─────────────────────────────────────────────────

export default function OnboardingScreen() {
  const { theme } = useTheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();

  const {
    currentStep,
    currentStepName,
    totalSteps,
    isCompleted,
    isAnimating,
    goNext,
    goPrevious,
    skip,
    complete,
    setAnimating,
    canGoBack,
    canGoForward,
    progress,
    selectedBlocklists,
    toggleBlocklist,
  } = useOnboarding();

  // Navigate to the dashboard when onboarding is completed.
  // Uses a ref to ensure navigation only fires once.
  const hasNavigated = useRef(false);
  useEffect(() => {
    if (isCompleted && !hasNavigated.current) {
      hasNavigated.current = true;
      router.replace('/(tabs)');
    }
  }, [isCompleted]);

  const handleNext = useCallback(() => {
    if (currentStep === totalSteps - 1) {
      complete();
    } else {
      goNext();
    }
  }, [currentStep, totalSteps, goNext, complete]);

  // Animation completion handler
  const handleAnimationEnd = useCallback(() => {
    setAnimating(false);
  }, [setAnimating]);

  const screenWidth = Dimensions.get('window').width;

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingTop: insets.top + 16,
            paddingBottom: insets.bottom + 16,
          },
        ]}
        showsVerticalScrollIndicator={false}
        scrollEnabled={false}
      >
        {/* ── Skip Button ──────────────────────────────────────── */}
        <View style={[styles.skipContainer, { paddingHorizontal: theme.spacing.lg }]}>
          {currentStep < totalSteps - 1 && (
            <Pressable
              onPress={skip}
              accessibilityRole="button"
              accessibilityLabel={t('onboarding.skip')}
              hitSlop={12}
            >
              <Animated.Text
                entering={FadeIn.duration(300)}
                style={{
                  color: theme.colors.textTertiary,
                  fontSize: theme.typography.fontSize.md,
                  fontWeight: '500',
                }}
              >
                {t('onboarding.skip')}
              </Animated.Text>
            </Pressable>
          )}
        </View>

        {/* ── Step Content ─────────────────────────────────────── */}
        <View style={styles.stepContainer}>
          {currentStepName === 'welcome' && (
            <WelcomeStep key="welcome" onAnimationEnd={handleAnimationEnd} />
          )}
          {currentStepName === 'whyVpn' && (
            <WhyVpnStep key="whyVpn" onAnimationEnd={handleAnimationEnd} />
          )}
          {currentStepName === 'vpnPermission' && (
            <VpnPermissionStep key="vpnPermission" onAnimationEnd={handleAnimationEnd} />
          )}
          {currentStepName === 'blocklists' && (
            <BlocklistsStep
              key="blocklists"
              selectedBlocklists={selectedBlocklists}
              toggleBlocklist={toggleBlocklist}
              onAnimationEnd={handleAnimationEnd}
            />
          )}
          {currentStepName === 'complete' && (
            <CompleteStep key="complete" onAnimationEnd={handleAnimationEnd} />
          )}
        </View>

        {/* ── Progress Dots ────────────────────────────────────── */}
        <ProgressDots
          currentStep={currentStep}
          totalSteps={totalSteps}
        />

        {/* ── Navigation Buttons ───────────────────────────────── */}
        <View
          style={[
            styles.navButtons,
            {
              paddingHorizontal: theme.spacing.lg,
              paddingBottom: theme.spacing.lg,
            },
          ]}
        >
          {canGoBack && (
            <Button
              variant="ghost"
              size="md"
              onPress={goPrevious}
            >
              {t('onboarding.previous')}
            </Button>
          )}

          <View style={{ flex: 1 }} />

          <Button
            variant="primary"
            size="lg"
            onPress={handleNext}
            disabled={isAnimating}
          >
            {currentStep === totalSteps - 1
              ? t('onboarding.getStarted')
              : t('onboarding.next')}
          </Button>
        </View>
      </ScrollView>
    </View>
  );
}

// ── Step 1: Welcome ───────────────────────────────────────────────────

interface StepProps {
  onAnimationEnd: () => void;
}

function WelcomeStep({ onAnimationEnd }: StepProps) {
  const { theme } = useTheme();
  const { t } = useTranslation();

  const features = [
    { icon: '🛡️', title: t('app.name'), desc: t('app.description') },
    { icon: '🔒', title: t('onboarding.privacyTitle'), desc: t('onboarding.privacyDescription') },
    { icon: '⚡', title: t('onboarding.howItWorksTitle'), desc: t('onboarding.howItWorksDescription') },
  ];

  return (
    <Animated.View
      entering={FadeInRight.duration(400).easing(Easing.bezier(0.25, 0.1, 0.25, 1))}
      style={styles.stepContent}
    >
      {/* Shield Hero */}
      <View style={styles.heroContainer}>
        <ShieldIcon state="unprotected" size={96} animated={true} />
      </View>

      {/* Title */}
      <Animated.Text
        entering={FadeInDown.duration(400).delay(100)}
        style={[
          styles.stepTitle,
          {
            color: theme.colors.text,
            fontSize: theme.typography.fontSize.xxxl,
          },
        ]}
      >
        {t('onboarding.welcome')}
      </Animated.Text>

      <Animated.Text
        entering={FadeInDown.duration(400).delay(200)}
        style={[
          styles.stepDescription,
          {
            color: theme.colors.textSecondary,
            fontSize: theme.typography.fontSize.md,
          },
        ]}
      >
        {t('onboarding.welcomeDescription')}
      </Animated.Text>

      {/* Feature Cards */}
      <View style={[styles.featureCards, { gap: theme.spacing.md, marginTop: theme.spacing.xl }]}>
        {features.map((feature, index) => (
          <Animated.View
            key={feature.title}
            entering={FadeInDown.duration(400).delay(300 + index * 100)}
          >
            <Card padding="md">
              <CardContent>
                <View style={styles.featureRow}>
                  <Animated.Text style={{ fontSize: 28 }}>{feature.icon}</Animated.Text>
                  <View style={styles.featureText}>
                    <Animated.Text
                      style={{
                        color: theme.colors.text,
                        fontSize: theme.typography.fontSize.lg,
                        fontWeight: '600',
                      }}
                    >
                      {feature.title}
                    </Animated.Text>
                    <Animated.Text
                      style={{
                        color: theme.colors.textSecondary,
                        fontSize: theme.typography.fontSize.sm,
                        marginTop: 4,
                        lineHeight: 18,
                      }}
                    >
                      {feature.desc}
                    </Animated.Text>
                  </View>
                </View>
              </CardContent>
            </Card>
          </Animated.View>
        ))}
      </View>
    </Animated.View>
  );
}

// ── Step 2: Why VPN Permission ────────────────────────────────────────

function WhyVpnStep({ onAnimationEnd }: StepProps) {
  const { theme } = useTheme();
  const { t } = useTranslation();

  const reasons = [
    {
      icon: '🌐',
      title: 'DNS Filtering',
      description:
        'AirShield creates a local VPN to filter DNS requests on your device. This is how it blocks ads and trackers before they load.',
    },
    {
      icon: '🔒',
      title: 'No Data Leaves Your Device',
      description:
        'The VPN connection is entirely local. No browsing data, DNS queries, or personal information is sent to any server.',
    },
    {
      icon: '✅',
      title: 'Standard Android/iOS Feature',
      description:
        'VPN permission is a standard OS feature used by trusted apps like DNS changers and ad blockers. It is safe and expected.',
    },
  ];

  return (
    <Animated.View
      entering={FadeInRight.duration(400).easing(Easing.bezier(0.25, 0.1, 0.25, 1))}
      style={styles.stepContent}
    >
      {/* Icon */}
      <View style={styles.heroContainer}>
        <View
          style={[
            styles.permissionIconContainer,
            {
              backgroundColor: theme.colors.infoLight,
              borderRadius: theme.borderRadius.full,
            },
          ]}
        >
          <Animated.Text style={{ fontSize: 48 }}>🔐</Animated.Text>
        </View>
      </View>

      {/* Title */}
      <Animated.Text
        entering={FadeInDown.duration(400).delay(100)}
        style={[
          styles.stepTitle,
          {
            color: theme.colors.text,
            fontSize: theme.typography.fontSize.xxxl,
          },
        ]}
      >
        {t('onboarding.permissionsTitle')}
      </Animated.Text>

      <Animated.Text
        entering={FadeInDown.duration(400).delay(200)}
        style={[
          styles.stepDescription,
          {
            color: theme.colors.textSecondary,
            fontSize: theme.typography.fontSize.md,
          },
        ]}
      >
        {t('onboarding.permissionsDescription')}
      </Animated.Text>

      {/* Reason Cards */}
      <View style={[styles.featureCards, { gap: theme.spacing.md, marginTop: theme.spacing.xl }]}>
        {reasons.map((reason, index) => (
          <Animated.View
            key={reason.title}
            entering={FadeInDown.duration(400).delay(300 + index * 100)}
          >
            <Card padding="md">
              <CardContent>
                <View style={styles.featureRow}>
                  <Animated.Text style={{ fontSize: 24 }}>{reason.icon}</Animated.Text>
                  <View style={styles.featureText}>
                    <Animated.Text
                      style={{
                        color: theme.colors.text,
                        fontSize: theme.typography.fontSize.md,
                        fontWeight: '600',
                      }}
                    >
                      {reason.title}
                    </Animated.Text>
                    <Animated.Text
                      style={{
                        color: theme.colors.textSecondary,
                        fontSize: theme.typography.fontSize.sm,
                        marginTop: 4,
                        lineHeight: 18,
                      }}
                    >
                      {reason.description}
                    </Animated.Text>
                  </View>
                </View>
              </CardContent>
            </Card>
          </Animated.View>
        ))}
      </View>
    </Animated.View>
  );
}

// ── Step 3: VPN Permission Dialog Handler ──────────────────────────────

function VpnPermissionStep({ onAnimationEnd }: StepProps) {
  const { theme } = useTheme();
  const { t } = useTranslation();

  return (
    <Animated.View
      entering={FadeInRight.duration(400).easing(Easing.bezier(0.25, 0.1, 0.25, 1))}
      style={styles.stepContent}
    >
      {/* Shield Animation */}
      <View style={styles.heroContainer}>
        <ShieldIcon state="connecting" size={96} animated={true} />
      </View>

      {/* Title */}
      <Animated.Text
        entering={FadeInDown.duration(400).delay(100)}
        style={[
          styles.stepTitle,
          {
            color: theme.colors.text,
            fontSize: theme.typography.fontSize.xxxl,
          },
        ]}
      >
        {t('onboarding.grantVpnPermission')}
      </Animated.Text>

      <Animated.Text
        entering={FadeInDown.duration(400).delay(200)}
        style={[
          styles.stepDescription,
          {
            color: theme.colors.textSecondary,
            fontSize: theme.typography.fontSize.md,
          },
        ]}
      >
        {t('onboarding.grantVpnDescription')}
      </Animated.Text>

      {/* Visual Guide */}
      <Animated.View
        entering={FadeInDown.duration(400).delay(300)}
        style={{ marginTop: theme.spacing.xl }}
      >
        <Card padding="lg">
          <CardContent>
            <View style={styles.permissionGuide}>
              <View
                style={[
                  styles.guideStep,
                  {
                    marginBottom: theme.spacing.md,
                  },
                ]}
              >
                <View
                  style={[
                    styles.guideNumber,
                    {
                      backgroundColor: theme.colors.primary,
                      borderRadius: theme.borderRadius.full,
                    },
                  ]}
                >
                  <Animated.Text
                    style={{
                      color: theme.colors.textInverse,
                      fontSize: theme.typography.fontSize.md,
                      fontWeight: '700',
                    }}
                  >
                    1
                  </Animated.Text>
                </View>
                <Animated.Text
                  style={{
                    color: theme.colors.text,
                    fontSize: theme.typography.fontSize.md,
                    flex: 1,
                    marginLeft: theme.spacing.sm,
                  }}
                >
                  {t('onboarding.guideStep1')}
                </Animated.Text>
              </View>

              <View
                style={[
                  styles.guideStep,
                  {
                    marginBottom: theme.spacing.md,
                  },
                ]}
              >
                <View
                  style={[
                    styles.guideNumber,
                    {
                      backgroundColor: theme.colors.primary,
                      borderRadius: theme.borderRadius.full,
                    },
                  ]}
                >
                  <Animated.Text
                    style={{
                      color: theme.colors.textInverse,
                      fontSize: theme.typography.fontSize.md,
                      fontWeight: '700',
                    }}
                  >
                    2
                  </Animated.Text>
                </View>
                <Animated.Text
                  style={{
                    color: theme.colors.text,
                    fontSize: theme.typography.fontSize.md,
                    flex: 1,
                    marginLeft: theme.spacing.sm,
                  }}
                >
                  {t('onboarding.guideStep2')}
                </Animated.Text>
              </View>

              <View style={styles.guideStep}>
                <View
                  style={[
                    styles.guideNumber,
                    {
                      backgroundColor: theme.colors.success,
                      borderRadius: theme.borderRadius.full,
                    },
                  ]}
                >
                  <Animated.Text
                    style={{
                      color: theme.colors.textInverse,
                      fontSize: theme.typography.fontSize.md,
                      fontWeight: '700',
                    }}
                  >
                    3
                  </Animated.Text>
                </View>
                <Animated.Text
                  style={{
                    color: theme.colors.text,
                    fontSize: theme.typography.fontSize.md,
                    flex: 1,
                    marginLeft: theme.spacing.sm,
                  }}
                >
                  {t('onboarding.guideStep3')}
                </Animated.Text>
              </View>
            </View>
          </CardContent>
        </Card>
      </Animated.View>

      {/* Warning Note */}
      <Animated.View
        entering={FadeInDown.duration(400).delay(400)}
        style={{
          marginTop: theme.spacing.md,
          paddingHorizontal: theme.spacing.sm,
        }}
      >
        <Animated.Text
          style={{
            color: theme.colors.textTertiary,
            fontSize: theme.typography.fontSize.xs,
            textAlign: 'center',
            lineHeight: 16,
          }}
        >
          ⚠️ {t('onboarding.denyWarning')}
        </Animated.Text>
      </Animated.View>
    </Animated.View>
  );
}

// ── Step 4: Choose Blocklists ─────────────────────────────────────────

interface BlocklistsStepProps extends StepProps {
  selectedBlocklists: string[];
  toggleBlocklist: (id: string) => void;
}

function BlocklistsStep({
  selectedBlocklists,
  toggleBlocklist,
  onAnimationEnd,
}: BlocklistsStepProps) {
  const { theme } = useTheme();
  const { t } = useTranslation();

  const recommendedLists = PREDEFINED_BLOCKLISTS.filter((bl) => bl.recommended);
  const otherLists = PREDEFINED_BLOCKLISTS.filter((bl) => !bl.recommended);

  const categoryIcons: Record<string, string> = {
    ads: '🚫',
    trackers: '👁️',
    malware: '🦠',
    social: '💬',
    gambling: '🎰',
    general: '📋',
  };

  return (
    <Animated.View
      entering={FadeInRight.duration(400).easing(Easing.bezier(0.25, 0.1, 0.25, 1))}
      style={styles.stepContent}
    >
      {/* Icon */}
      <View style={styles.heroContainer}>
        <Animated.Text style={{ fontSize: 48 }}>📋</Animated.Text>
      </View>

      {/* Title */}
      <Animated.Text
        entering={FadeInDown.duration(400).delay(100)}
        style={[
          styles.stepTitle,
          {
            color: theme.colors.text,
            fontSize: theme.typography.fontSize.xxxl,
          },
        ]}
      >
        {t('onboarding.chooseBlocklists')}
      </Animated.Text>

      <Animated.Text
        entering={FadeInDown.duration(400).delay(200)}
        style={[
          styles.stepDescription,
          {
            color: theme.colors.textSecondary,
            fontSize: theme.typography.fontSize.md,
          },
        ]}
      >
        {t('onboarding.chooseBlocklistsDescription')}
      </Animated.Text>

      {/* Blocklist Selection */}
      <ScrollView
        style={{ maxHeight: 380, marginTop: theme.spacing.lg }}
        showsVerticalScrollIndicator={true}
      >
        {/* Recommended */}
        <Animated.Text
          entering={FadeInDown.duration(300).delay(300)}
          style={{
            color: theme.colors.textSecondary,
            fontSize: theme.typography.fontSize.sm,
            fontWeight: '600',
            textTransform: 'uppercase',
            marginBottom: theme.spacing.sm,
          }}
        >
          {t('blocklists.predefinedLists')}
        </Animated.Text>

        {recommendedLists.map((bl, index) => (
          <Animated.View
            key={bl.id}
            entering={FadeInDown.duration(300).delay(350 + index * 60)}
          >
            <BlocklistItem
              id={bl.id}
              name={bl.name}
              description={bl.description}
              category={bl.category}
              estimatedEntries={bl.estimatedEntries}
              icon={categoryIcons[bl.category] || '📋'}
              isSelected={selectedBlocklists.includes(bl.id)}
              onToggle={() => toggleBlocklist(bl.id)}
            />
          </Animated.View>
        ))}

        {/* Other lists */}
        {otherLists.length > 0 && (
          <>
            <Animated.Text
              entering={FadeInDown.duration(300).delay(600)}
              style={{
                color: theme.colors.textSecondary,
                fontSize: theme.typography.fontSize.sm,
                fontWeight: '600',
                textTransform: 'uppercase',
                marginTop: theme.spacing.md,
                marginBottom: theme.spacing.sm,
              }}
            >
              {t('blocklists.customLists')}
            </Animated.Text>

            {otherLists.map((bl, index) => (
              <Animated.View
                key={bl.id}
                entering={FadeInDown.duration(300).delay(650 + index * 60)}
              >
                <BlocklistItem
                  id={bl.id}
                  name={bl.name}
                  description={bl.description}
                  category={bl.category}
                  estimatedEntries={bl.estimatedEntries}
                  icon={categoryIcons[bl.category] || '📋'}
                  isSelected={selectedBlocklists.includes(bl.id)}
                  onToggle={() => toggleBlocklist(bl.id)}
                />
              </Animated.View>
            ))}
          </>
        )}
      </ScrollView>
    </Animated.View>
  );
}

// ── Blocklist Item Component ──────────────────────────────────────────

interface BlocklistItemProps {
  id: string;
  name: string;
  description: string;
  category: string;
  estimatedEntries: number;
  icon: string;
  isSelected: boolean;
  onToggle: () => void;
}

function BlocklistItem({
  id,
  name,
  description,
  category,
  estimatedEntries,
  icon,
  isSelected,
  onToggle,
}: BlocklistItemProps) {
  const { theme } = useTheme();
  const { t } = useTranslation();

  return (
    <Pressable
      onPress={onToggle}
      accessibilityRole="switch"
      accessibilityState={{ checked: isSelected }}
      accessibilityLabel={`${name}: ${isSelected ? 'enabled' : 'disabled'}`}
      style={[
        styles.blocklistItem,
        {
          backgroundColor: isSelected ? theme.colors.successLight : theme.colors.surfaceSecondary,
          borderRadius: theme.borderRadius.lg,
          padding: theme.spacing.md,
          marginBottom: theme.spacing.sm,
          borderWidth: 1,
          borderColor: isSelected ? theme.colors.success + '40' : 'transparent',
        },
      ]}
    >
      <View style={styles.blocklistRow}>
        <Animated.Text style={{ fontSize: 24 }}>{icon}</Animated.Text>

        <View style={styles.blocklistText}>
          <Animated.Text
            style={{
              color: theme.colors.text,
              fontSize: theme.typography.fontSize.md,
              fontWeight: '600',
            }}
          >
            {name}
          </Animated.Text>
          <Animated.Text
            style={{
              color: theme.colors.textTertiary,
              fontSize: theme.typography.fontSize.xs,
              marginTop: 2,
            }}
            numberOfLines={2}
          >
            {description}
          </Animated.Text>
          <Badge variant="default" size="sm">
            {t('blocklists.totalDomains', { count: estimatedEntries.toLocaleString() })}
          </Badge>
        </View>

        <View
          style={[
            styles.blocklistCheck,
            {
              backgroundColor: isSelected ? theme.colors.success : 'transparent',
              borderRadius: theme.borderRadius.full,
              borderWidth: 2,
              borderColor: isSelected ? theme.colors.success : theme.colors.textTertiary,
            },
          ]}
        >
          {isSelected && (
            <Animated.Text
              entering={FadeIn.duration(200)}
              style={{
                color: theme.colors.textInverse,
                fontSize: 12,
                fontWeight: '700',
              }}
            >
              ✓
            </Animated.Text>
          )}
        </View>
      </View>
    </Pressable>
  );
}

// ── Step 5: Complete ──────────────────────────────────────────────────

function CompleteStep({ onAnimationEnd }: StepProps) {
  const { theme } = useTheme();
  const { t } = useTranslation();

  return (
    <Animated.View
      entering={FadeInRight.duration(400).easing(Easing.bezier(0.25, 0.1, 0.25, 1))}
      style={[styles.stepContent, styles.completeStep]}
    >
      {/* Shield with green glow */}
      <View style={styles.heroContainer}>
        <ShieldIcon state="protected" size={120} animated={true} />
      </View>

      {/* Title */}
      <Animated.Text
        entering={FadeInDown.duration(400).delay(100)}
        style={[
          styles.stepTitle,
          {
            color: theme.colors.success,
            fontSize: theme.typography.fontSize.xxxl,
          },
        ]}
      >
        {t('onboarding.allSet')}
      </Animated.Text>

      <Animated.Text
        entering={FadeInDown.duration(400).delay(200)}
        style={[
          styles.stepDescription,
          {
            color: theme.colors.textSecondary,
            fontSize: theme.typography.fontSize.lg,
          },
        ]}
      >
        {t('onboarding.allSetDescription')}
      </Animated.Text>

      {/* Summary Card */}
      <Animated.View
        entering={FadeInDown.duration(400).delay(300)}
        style={{ marginTop: theme.spacing.xl, width: '100%' }}
      >
        <Card padding="lg">
          <CardContent>
            <View style={styles.summaryRow}>
              <Animated.Text
                style={{
                  color: theme.colors.textTertiary,
                  fontSize: theme.typography.fontSize.sm,
                }}
              >
                {t('shield.title')}
              </Animated.Text>
              <Badge variant="success" size="sm">
                {t('common.enabled')}
              </Badge>
            </View>

            <View
              style={[
                styles.summaryRow,
                {
                  marginTop: theme.spacing.sm,
                  borderTopWidth: 1,
                  borderTopColor: theme.colors.borderLight,
                  paddingTop: theme.spacing.sm,
                },
              ]}
            >
              <Animated.Text
                style={{
                  color: theme.colors.textTertiary,
                  fontSize: theme.typography.fontSize.sm,
                }}
              >
                {t('blocklists.title')}
              </Animated.Text>
              <Animated.Text
                style={{
                  color: theme.colors.text,
                  fontSize: theme.typography.fontSize.sm,
                  fontWeight: '600',
                }}
              >
                {t('common.enabled')}
              </Animated.Text>
            </View>

            <View
              style={[
                styles.summaryRow,
                {
                  marginTop: theme.spacing.sm,
                  borderTopWidth: 1,
                  borderTopColor: theme.colors.borderLight,
                  paddingTop: theme.spacing.sm,
                },
              ]}
            >
              <Animated.Text
                style={{
                  color: theme.colors.textTertiary,
                  fontSize: theme.typography.fontSize.sm,
                }}
              >
                {t('dns.dnsOverHttps')}
              </Animated.Text>
              <Badge variant="default" size="sm">
                {t('common.disabled')}
              </Badge>
            </View>
          </CardContent>
        </Card>
      </Animated.View>
    </Animated.View>
  );
}

// ── Progress Dots Component ───────────────────────────────────────────

interface ProgressDotsProps {
  currentStep: number;
  totalSteps: number;
}

function ProgressDots({ currentStep, totalSteps }: ProgressDotsProps) {
  const { theme } = useTheme();

  return (
    <View style={styles.progressDotsContainer}>
      {Array.from({ length: totalSteps }, (_, index) => {
        const isActive = index === currentStep;
        const isCompleted = index < currentStep;

        return (
          <Animated.View
            key={index}
            style={[
              styles.progressDot,
              {
                backgroundColor: isActive
                  ? theme.colors.primary
                  : isCompleted
                  ? theme.colors.success
                  : theme.colors.surfaceTertiary,
                width: isActive ? 24 : 8,
                borderRadius: theme.borderRadius.full,
              },
            ]}
          />
        );
      })}
    </View>
  );
}

// ── Styles ────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'space-between',
  },
  skipContainer: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
  stepContainer: {
    flex: 1,
    justifyContent: 'center',
  },
  stepContent: {
    paddingHorizontal: 24,
    alignItems: 'center',
  },
  completeStep: {
    justifyContent: 'center',
  },
  heroContainer: {
    alignItems: 'center',
    marginBottom: 24,
  },
  stepTitle: {
    fontWeight: '700',
    textAlign: 'center',
  },
  stepDescription: {
    fontWeight: '400',
    textAlign: 'center',
    maxWidth: 320,
    lineHeight: 22,
  },
  featureCards: {
    width: '100%',
  },
  featureRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  featureText: {
    flex: 1,
    marginLeft: 12,
  },
  permissionIconContainer: {
    width: 96,
    height: 96,
    alignItems: 'center',
    justifyContent: 'center',
  },
  permissionGuide: {
    width: '100%',
  },
  guideStep: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  guideNumber: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  blocklistItem: {
    width: '100%',
  },
  blocklistRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  blocklistText: {
    flex: 1,
    marginLeft: 10,
  },
  blocklistCheck: {
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  progressDotsContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 16,
  },
  progressDot: {
    height: 8,
  },
  navButtons: {
    flexDirection: 'row',
    alignItems: 'center',
  },
});
