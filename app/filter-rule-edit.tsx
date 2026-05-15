/**
 * Filter Rule Edit Screen - Create or edit a custom filter rule.
 *
 * Features:
 * - Edit existing rule (domain, type, source)
 * - Add new rule form
 * - Delete rule with confirmation
 * - Domain validation
 * - Block/Allow toggle
 * - Source assignment
 */

import React, { useCallback, useState, useMemo, useEffect } from 'react';
import {
  View,
  ScrollView,
  StyleSheet,
  TextInput,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
} from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/presentation/theme/useTheme';
import { useTranslation } from '@infrastructure/i18n/useTranslation';
import { useFilterRuleStore } from '@/presentation/view-models/useFilterRuleStore';
import { FilterRuleType } from '@/domain/types/enums';
import {
  Card,
  SectionHeader,
  Button,
  Badge,
  ToggleChip,
  Switch,
  EmptyState,
} from '@/presentation/components/ui';

// ── Domain Validation ────────────────────────────────────────────────

function isValidDomain(domain: string): boolean {
  if (!domain || domain.trim().length === 0) return false;
  // Allow wildcards like *.example.com
  const pattern = /^(\*\.)?[a-z0-9]+(-[a-z0-9]+)*(\.[a-z0-9]+(-[a-z0-9]+)*)+\.[a-z]{2,}$/i;
  return pattern.test(domain.trim());
}

// ── Main Component ───────────────────────────────────────────────────

export default function FilterRuleEditScreen() {
  const { theme } = useTheme();
  const { t } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ id?: string; domain?: string; type?: string }>();

  const store = useFilterRuleStore();

  // Form state
  const [domain, setDomain] = useState(params.domain || '');
  const [ruleType, setRuleType] = useState<FilterRuleType>(
    params.type === 'allow' ? FilterRuleType.Allow : FilterRuleType.Block
  );
  const [isActive, setIsActive] = useState(true);
  const [source, setSource] = useState('custom');
  const [isSaving, setIsSaving] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  const isEditing = !!params.id;

  // Find existing rule if editing
  const existingRule = useMemo(() => {
    if (!params.id) return null;
    return store.customRules.find((r) => r.id === params.id) || null;
  }, [params.id, store.customRules]);

  // Populate form from existing rule
  useEffect(() => {
    if (existingRule) {
      setDomain(existingRule.domain);
      setRuleType(existingRule.type);
      setIsActive(existingRule.isActive);
      setSource(existingRule.source);
    }
  }, [existingRule]);

  // Validate domain on change
  useEffect(() => {
    if (domain.trim().length === 0) {
      setValidationError(null);
      return;
    }
    if (!isValidDomain(domain)) {
      setValidationError(t('filterRules.invalidDomain'));
    } else {
      // Check for duplicate (excluding current rule if editing)
      const isDuplicate = store.customRules.some(
        (r) => r.domain.toLowerCase() === domain.trim().toLowerCase() && r.id !== params.id
      );
      if (isDuplicate) {
        setValidationError(t('filterRules.domainExists'));
      } else {
        setValidationError(null);
      }
    }
  }, [domain, params.id, store.customRules, t]);

  const isFormValid = useMemo(() => {
    return domain.trim().length > 0 && isValidDomain(domain) && !validationError;
  }, [domain, validationError]);

  // ── Save Handler ────────────────────────────────────────────────

  const handleSave = useCallback(() => {
    if (!isFormValid) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      return;
    }

    setIsSaving(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    try {
      if (isEditing && existingRule) {
        // Remove old rule and add updated one
        store.removeRule(existingRule.id);
      }

      store.addRule(domain.trim().toLowerCase(), ruleType);

      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);

      // Navigate back
      if (router.canGoBack()) {
        router.back();
      }
    } catch (error) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert(t('common.error'), 'Failed to save rule. Please try again.');
    } finally {
      setIsSaving(false);
    }
  }, [isFormValid, isEditing, existingRule, domain, ruleType, source, store, router, t]);

  // ── Delete Handler ──────────────────────────────────────────────

  const handleDelete = useCallback(() => {
    if (!existingRule) return;

    Alert.alert(
      t('filterRules.confirmDelete'),
      t('filterRules.confirmDeleteMessage', { domain: existingRule.domain }),
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('common.delete'),
          style: 'destructive',
          onPress: () => {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
            store.removeRule(existingRule.id);
            if (router.canGoBack()) {
              router.back();
            }
          },
        },
      ]
    );
  }, [existingRule, store, router, t]);

  // ── Render ──────────────────────────────────────────────────────

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.keyboardAvoid}
      >
        <ScrollView
          contentContainerStyle={[
            styles.scrollContent,
            { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 24 },
          ]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* ── Header ─────────────────────────────────────────── */}
          <Animated.View
            entering={FadeInDown.duration(400)}
            style={{ paddingHorizontal: theme.spacing.lg, paddingTop: theme.spacing.lg }}
          >
            <Animated.Text
              style={{
                color: theme.colors.text,
                fontSize: theme.typography.fontSize.xxl,
                fontWeight: '700',
              }}
            >
              {isEditing ? t('filterRules.editRule') : t('filterRules.addRule')}
            </Animated.Text>
            <Animated.Text
              style={{
                color: theme.colors.textSecondary,
                fontSize: theme.typography.fontSize.md,
                marginTop: theme.spacing.xs,
              }}
            >
              {isEditing
                ? `Edit rule for ${existingRule?.domain || domain}`
                : t('filterRules.wildcardSupported')}
            </Animated.Text>
          </Animated.View>

          {/* ── Domain Input ───────────────────────────────────── */}
          <Animated.View
            entering={FadeInDown.duration(400).delay(100)}
            style={{ paddingHorizontal: theme.spacing.lg, marginTop: theme.spacing.lg }}
          >
            <SectionHeader title={t('filterRules.enterDomain')} />

            <Card padding="md" style={{ marginTop: theme.spacing.sm }}>
              <TextInput
                value={domain}
                onChangeText={setDomain}
                placeholder="e.g., ads.example.com or *.tracker.com"
                placeholderTextColor={theme.colors.textTertiary}
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="url"
                style={{
                  color: theme.colors.text,
                  backgroundColor: theme.colors.surfaceSecondary,
                  borderColor: validationError ? theme.colors.error : theme.colors.border,
                  borderWidth: 1,
                  borderRadius: theme.borderRadius.md,
                  fontSize: theme.typography.fontSize.md,
                  paddingVertical: theme.spacing.md,
                  paddingHorizontal: theme.spacing.md,
                  minHeight: 48,
                }}
                accessibilityLabel="Domain name"
                editable={!isEditing}
              />

              {/* Validation Error */}
              {validationError && (
                <Animated.View entering={FadeInDown.duration(200)} style={{ marginTop: theme.spacing.sm }}>
                  <Animated.Text
                    style={{
                      color: theme.colors.error,
                      fontSize: theme.typography.fontSize.xs,
                    }}
                  >
                    {validationError}
                  </Animated.Text>
                </Animated.View>
              )}

              {/* Domain Preview */}
              {domain.trim().length > 0 && !validationError && (
                <View style={{ marginTop: theme.spacing.sm, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Animated.Text style={{ color: theme.colors.textTertiary, fontSize: theme.typography.fontSize.xs }}>
                    Will {ruleType === FilterRuleType.Block ? 'block' : 'allow'}:
                  </Animated.Text>
                  <Badge variant={ruleType === FilterRuleType.Block ? 'error' : 'success'} size="sm">
                    {domain.trim().toLowerCase()}
                  </Badge>
                </View>
              )}
            </Card>
          </Animated.View>

          {/* ── Rule Type ──────────────────────────────────────── */}
          <Animated.View
            entering={FadeInDown.duration(400).delay(200)}
            style={{ paddingHorizontal: theme.spacing.lg, marginTop: theme.spacing.lg }}
          >
            <SectionHeader title={t('filterRules.action_block') + ' / ' + t('filterRules.action_allow')} />

            <Card padding="md" style={{ marginTop: theme.spacing.sm }}>
              <View style={{ flexDirection: 'row', gap: theme.spacing.md }}>
                <Pressable
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    setRuleType(FilterRuleType.Block);
                  }}
                  style={{
                    flex: 1,
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 8,
                    backgroundColor: ruleType === FilterRuleType.Block ? theme.colors.error + '15' : theme.colors.surfaceSecondary,
                    borderWidth: 2,
                    borderColor: ruleType === FilterRuleType.Block ? theme.colors.error : theme.colors.border,
                    borderRadius: theme.borderRadius.lg,
                    paddingVertical: theme.spacing.md,
                    minHeight: 52,
                  }}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: ruleType === FilterRuleType.Block }}
                  accessibilityLabel={t('filterRules.action_block')}
                >
                  <Animated.Text style={{ fontSize: 18 }}>🚫</Animated.Text>
                  <Animated.Text
                    style={{
                      fontSize: theme.typography.fontSize.md,
                      fontWeight: '600',
                      color: ruleType === FilterRuleType.Block ? theme.colors.error : theme.colors.textSecondary,
                    }}
                  >
                    {t('filterRules.action_block')}
                  </Animated.Text>
                </Pressable>

                <Pressable
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    setRuleType(FilterRuleType.Allow);
                  }}
                  style={{
                    flex: 1,
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 8,
                    backgroundColor: ruleType === FilterRuleType.Allow ? theme.colors.success + '15' : theme.colors.surfaceSecondary,
                    borderWidth: 2,
                    borderColor: ruleType === FilterRuleType.Allow ? theme.colors.success : theme.colors.border,
                    borderRadius: theme.borderRadius.lg,
                    paddingVertical: theme.spacing.md,
                    minHeight: 52,
                  }}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: ruleType === FilterRuleType.Allow }}
                  accessibilityLabel={t('filterRules.action_allow')}
                >
                  <Animated.Text style={{ fontSize: 18 }}>✅</Animated.Text>
                  <Animated.Text
                    style={{
                      fontSize: theme.typography.fontSize.md,
                      fontWeight: '600',
                      color: ruleType === FilterRuleType.Allow ? theme.colors.success : theme.colors.textSecondary,
                    }}
                  >
                    {t('filterRules.action_allow')}
                  </Animated.Text>
                </Pressable>
              </View>
            </Card>
          </Animated.View>

          {/* ── Active Toggle ──────────────────────────────────── */}
          <Animated.View
            entering={FadeInDown.duration(400).delay(250)}
            style={{ paddingHorizontal: theme.spacing.lg, marginTop: theme.spacing.lg }}
          >
            <Card padding="md">
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <View>
                  <Animated.Text style={{ color: theme.colors.text, fontSize: theme.typography.fontSize.md, fontWeight: '600' }}>
                    {t('common.enabled')}
                  </Animated.Text>
                  <Animated.Text style={{ color: theme.colors.textSecondary, fontSize: theme.typography.fontSize.xs, marginTop: 2 }}>
                    {isActive ? 'Rule will be applied when active' : 'Rule will be saved but not applied'}
                  </Animated.Text>
                </View>
                <Switch
                  value={isActive}
                  onValueChange={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    setIsActive(!isActive);
                  }}
                  label="Active"
                />
              </View>
            </Card>
          </Animated.View>

          {/* ── Action Buttons ─────────────────────────────────── */}
          <Animated.View
            entering={FadeInDown.duration(400).delay(300)}
            style={{ paddingHorizontal: theme.spacing.lg, marginTop: theme.spacing.xl, gap: 12 }}
          >
            <Button
              variant="primary"
              fullWidth
              onPress={handleSave}
              loading={isSaving}
              disabled={!isFormValid || isSaving}
            >
              {isEditing ? t('common.save') : t('filterRules.addRule')}
            </Button>

            {isEditing && (
              <Button
                variant="ghost"
                fullWidth
                onPress={handleDelete}
                disabled={isSaving}
              >
                <Animated.Text style={{ color: theme.colors.error }}>
                  {t('filterRules.deleteRule')}
                </Animated.Text>
              </Button>
            )}

            <Button
              variant="ghost"
              fullWidth
              onPress={() => {
                if (router.canGoBack()) {
                  router.back();
                }
              }}
            >
              {t('common.cancel')}
            </Button>
          </Animated.View>

          {/* Bottom Spacer */}
          <View style={{ height: 24 }} />
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

// ── Styles ───────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  keyboardAvoid: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
  },
});
