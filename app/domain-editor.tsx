/**
 * Domain Editor Screen - Modal for editing domain rules.
 *
 * Features:
 * - Search bar for filtering domains
 * - Bulk import textarea
 * - Toggle between Block/Allow for each domain
 * - Swipe-to-delete using DomainListEditor
 * - Export button
 * - Full accessibility support
 */

import React, { useCallback, useState } from 'react';
import {
  View,
  ScrollView,
  TextInput,
  Pressable,
  StyleSheet,
  Alert,
  Share,
} from 'react-native';
import Animated, { FadeIn, FadeInDown, Layout, SlideInRight } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { useTheme } from '@/presentation/theme/useTheme';
import { useTranslation } from '@infrastructure/i18n/useTranslation';
import { useFilterRuleStore } from '@/presentation/view-models/useFilterRuleStore';
import { FilterRuleType } from '@/domain/types/enums';
import {
  Button,
  ToggleChip,
  Badge,
  Card,
  SearchBar,
  EmptyState,
  DomainListEditor,
  Switch,
  SectionHeader,
} from '@/presentation/components/ui';

// ── Component ──────────────────────────────────────────────────────────

export default function DomainEditorScreen() {
  const { theme } = useTheme();
  const { t } = useTranslation();

  // Store selectors
  const customRules = useFilterRuleStore((s) => s.customRules);
  const whitelist = useFilterRuleStore((s) => s.whitelist);
  const blacklist = useFilterRuleStore((s) => s.blacklist);
  const addRule = useFilterRuleStore((s) => s.addRule);
  const removeRule = useFilterRuleStore((s) => s.removeRule);
  const removeRuleByDomain = useFilterRuleStore((s) => s.removeRuleByDomain);
  const toggleRule = useFilterRuleStore((s) => s.toggleRule);
  const importRules = useFilterRuleStore((s) => s.importRules);
  const exportRules = useFilterRuleStore((s) => s.exportRules);
  const addWhitelist = useFilterRuleStore((s) => s.addWhitelist);
  const removeWhitelist = useFilterRuleStore((s) => s.removeWhitelist);
  const addBlacklist = useFilterRuleStore((s) => s.addBlacklist);
  const removeBlacklist = useFilterRuleStore((s) => s.removeBlacklist);
  const searchRules = useFilterRuleStore((s) => s.searchRules);
  const setFilterMode = useFilterRuleStore((s) => s.setFilterMode);
  const filterMode = useFilterRuleStore((s) => s.filterMode);
  const filteredRules = useFilterRuleStore((s) => s.filteredRules);

  // Local state
  const [searchQuery, setSearchQuery] = useState('');
  const [bulkImportText, setBulkImportText] = useState('');
  const [bulkImportType, setBulkImportType] = useState<FilterRuleType>(FilterRuleType.Block);
  const [activeSection, setActiveSection] = useState<'rules' | 'import' | 'whitelist' | 'blacklist'>('rules');

  // Filtered rules for search
  const displayRules = searchQuery.trim()
    ? filteredRules.filter((r) =>
        r.domain.toLowerCase().includes(searchQuery.toLowerCase().trim())
      )
    : filteredRules;

  // Handle bulk import
  const handleBulkImport = useCallback(() => {
    const domains = bulkImportText
      .split('\n')
      .map((d) => d.trim().toLowerCase())
      .filter((d) => d.length > 0);

    if (domains.length === 0) {
      Alert.alert('No Domains', 'Please enter at least one domain to import.');
      return;
    }

    const imported = importRules(domains, bulkImportType, 'bulk_import');
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setBulkImportText('');
    Alert.alert('Import Complete', `${imported} domains imported successfully.`);
  }, [bulkImportText, bulkImportType, importRules]);

  // Handle export
  const handleExport = useCallback(async () => {
    const exported = exportRules();
    try {
      await Share.share({
        message: exported,
        title: 'AirShield Filter Rules',
      });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch {
      Alert.alert('Export Complete', 'Rules exported successfully.');
    }
  }, [exportRules]);

  // Toggle rule type (block <-> allow)
  const handleToggleRuleType = useCallback(
    (ruleId: string, currentType: FilterRuleType) => {
      const rule = customRules.find((r) => r.id === ruleId);
      if (!rule) return;

      // Remove old rule and add new one with different type
      removeRule(ruleId);
      addRule(rule.domain, currentType === FilterRuleType.Block ? FilterRuleType.Allow : FilterRuleType.Block);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    },
    [customRules, removeRule, addRule]
  );

  // Section tabs
  const sections = [
    { key: 'rules' as const, label: `Rules (${customRules.length})` },
    { key: 'import' as const, label: 'Import' },
    { key: 'whitelist' as const, label: `Whitelist (${whitelist.length})` },
    { key: 'blacklist' as const, label: `Blacklist (${blacklist.length})` },
  ];

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      {/* Header */}
      <View style={[styles.header, { paddingHorizontal: theme.spacing.lg, paddingTop: theme.spacing.lg, paddingBottom: theme.spacing.md }]}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Animated.Text
            entering={FadeIn.duration(300)}
            style={{ color: theme.colors.text, fontSize: theme.typography.fontSize.xxl, fontWeight: '700' }}
          >
            Domain Rules Editor
          </Animated.Text>
          <Button variant="ghost" size="sm" onPress={handleExport}>
            ↗ Export
          </Button>
        </View>
        <Animated.Text
          entering={FadeIn.duration(300).delay(100)}
          style={{ color: theme.colors.textSecondary, fontSize: theme.typography.fontSize.sm, marginTop: 4 }}
        >
          Manage domain blocking and allowlisting rules
        </Animated.Text>
      </View>

      {/* Section Tabs */}
      <View style={[styles.sectionTabs, { paddingHorizontal: theme.spacing.lg, gap: theme.spacing.sm, marginBottom: theme.spacing.md }]}>
        {sections.map((section) => (
          <ToggleChip
            key={section.key}
            label={section.label}
            selected={activeSection === section.key}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              setActiveSection(section.key);
            }}
          />
        ))}
      </View>

      {/* Search Bar */}
      {activeSection === 'rules' && (
        <View style={{ paddingHorizontal: theme.spacing.lg, marginBottom: theme.spacing.sm }}>
          <SearchBar
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Search domains..."
          />
        </View>
      )}

      {/* Content */}
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: theme.spacing.lg, paddingBottom: 100 }}
      >
        {/* Rules Section */}
        {activeSection === 'rules' && (
          <View>
            {/* Rule filter chips */}
            <View style={{ flexDirection: 'row', gap: theme.spacing.sm, marginBottom: theme.spacing.md }}>
              {[
                { mode: 'all' as const, label: `All (${customRules.length})` },
                { mode: 'block' as const, label: `Block (${customRules.filter((r) => r.type === FilterRuleType.Block).length})` },
                { mode: 'allow' as const, label: `Allow (${customRules.filter((r) => r.type === FilterRuleType.Allow).length})` },
              ].map((chip) => (
                <ToggleChip
                  key={chip.mode}
                  label={chip.label}
                  selected={filterMode === chip.mode}
                  onPress={() => setFilterMode(chip.mode)}
                />
              ))}
            </View>

            {displayRules.length === 0 ? (
              <EmptyState
                icon={<Animated.Text style={{ fontSize: 48 }}>📋</Animated.Text>}
                title="No filter rules configured"
                description="Add rules to block or allow specific domains"
                actionLabel="Import Domains"
                onAction={() => setActiveSection('import')}
              />
            ) : (
              displayRules.map((rule) => (
                <Animated.View
                  key={rule.id}
                  entering={SlideInRight.duration(250)}
                  layout={Layout.springify()}
                >
                  <Card padding="sm" style={{ marginBottom: theme.spacing.xs }}>
                    <View style={styles.ruleRow}>
                      {/* Domain */}
                      <View style={styles.ruleDomain}>
                        <Animated.Text
                          style={{
                            color: rule.isActive ? theme.colors.text : theme.colors.textTertiary,
                            fontSize: theme.typography.fontSize.md,
                            fontWeight: '500',
                            textDecorationLine: rule.isActive ? 'none' : 'line-through',
                          }}
                          numberOfLines={1}
                        >
                          {rule.domain}
                        </Animated.Text>
                      </View>

                      {/* Block/Allow Toggle */}
                      <Pressable
                        onPress={() => handleToggleRuleType(rule.id, rule.type)}
                        style={[
                          styles.typeToggle,
                          {
                            backgroundColor:
                              rule.type === FilterRuleType.Block
                                ? theme.colors.destructive + '20'
                                : theme.colors.success + '20',
                            borderRadius: theme.borderRadius.md,
                            paddingHorizontal: theme.spacing.sm,
                            paddingVertical: 4,
                          },
                        ]}
                        accessibilityRole="button"
                        accessibilityLabel={`Toggle ${rule.domain} between block and allow`}
                      >
                        <Animated.Text
                          style={{
                            color: rule.type === FilterRuleType.Block ? theme.colors.destructive : theme.colors.success,
                            fontSize: theme.typography.fontSize.xs,
                            fontWeight: '600',
                          }}
                        >
                          {rule.type === FilterRuleType.Block ? 'Block' : 'Allow'}
                        </Animated.Text>
                      </Pressable>

                      {/* Active Toggle */}
                      <Switch
                        value={rule.isActive}
                        onValueChange={() => toggleRule(rule.id)}
                        label=""
                      />

                      {/* Delete */}
                      <Pressable
                        onPress={() => {
                          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
                          removeRule(rule.id);
                        }}
                        hitSlop={8}
                        accessibilityRole="button"
                        accessibilityLabel={`Remove ${rule.domain}`}
                        style={{ marginLeft: theme.spacing.xs }}
                      >
                        <Animated.Text style={{ color: theme.colors.destructive, fontSize: 16 }}>
                          ✕
                        </Animated.Text>
                      </Pressable>
                    </View>
                  </Card>
                </Animated.View>
              ))
            )}
          </View>
        )}

        {/* Import Section */}
        {activeSection === 'import' && (
          <Animated.View entering={FadeIn.duration(300)}>
            <Card padding="md" style={{ marginBottom: theme.spacing.md }}>
              <SectionHeader title="Bulk Import" />

              {/* Type Selection */}
              <View style={{ flexDirection: 'row', gap: theme.spacing.sm, marginBottom: theme.spacing.md }}>
                <ToggleChip
                  label="Block"
                  selected={bulkImportType === FilterRuleType.Block}
                  onPress={() => setBulkImportType(FilterRuleType.Block)}
                  color={theme.colors.destructive}
                />
                <ToggleChip
                  label="Allow"
                  selected={bulkImportType === FilterRuleType.Allow}
                  onPress={() => setBulkImportType(FilterRuleType.Allow)}
                  color={theme.colors.success}
                />
              </View>

              {/* Import Text Area */}
              <TextInput
                value={bulkImportText}
                onChangeText={setBulkImportText}
                placeholder="Enter domains, one per line...&#10;example.com&#10;*.tracker.net&#10;ad-server.org"
                placeholderTextColor={theme.colors.textTertiary}
                multiline
                numberOfLines={8}
                style={[
                  styles.bulkInput,
                  {
                    color: theme.colors.text,
                    backgroundColor: theme.colors.surfaceSecondary,
                    borderColor: theme.colors.border,
                    borderRadius: theme.borderRadius.md,
                    fontSize: theme.typography.fontSize.sm,
                    padding: theme.spacing.md,
                    fontFamily: 'Courier',
                  },
                ]}
                accessibilityLabel="Bulk import domains"
                accessibilityHint="Enter domain names separated by new lines"
              />

              {/* Import Stats */}
              {bulkImportText.trim().length > 0 && (
                <View style={{ marginTop: theme.spacing.sm }}>
                  <Animated.Text style={{ color: theme.colors.textSecondary, fontSize: theme.typography.fontSize.xs }}>
                    {bulkImportText.split('\n').filter((d) => d.trim().length > 0).length} domains entered
                  </Animated.Text>
                </View>
              )}

              {/* Import Button */}
              <Button
                variant="primary"
                size="md"
                fullWidth
                onPress={handleBulkImport}
                disabled={!bulkImportText.trim()}
                style={{ marginTop: theme.spacing.md }}
              >
                Import as {bulkImportType === FilterRuleType.Block ? 'Block' : 'Allow'} Rules
              </Button>
            </Card>
          </Animated.View>
        )}

        {/* Whitelist Section */}
        {activeSection === 'whitelist' && (
          <Animated.View entering={FadeIn.duration(300)}>
            <SectionHeader title="Allowed Domains" />
            <DomainListEditor
              domains={whitelist}
              onAdd={addWhitelist}
              onRemove={removeWhitelist}
            />
            {whitelist.length === 0 && (
              <EmptyState
                icon={<Animated.Text style={{ fontSize: 40 }}>✅</Animated.Text>}
                title="No whitelisted domains"
                description="Add domains to bypass filtering"
              />
            )}
          </Animated.View>
        )}

        {/* Blacklist Section */}
        {activeSection === 'blacklist' && (
          <Animated.View entering={FadeIn.duration(300)}>
            <SectionHeader title="Blocked Domains" />
            <DomainListEditor
              domains={blacklist}
              onAdd={addBlacklist}
              onRemove={removeBlacklist}
            />
            {blacklist.length === 0 && (
              <EmptyState
                icon={<Animated.Text style={{ fontSize: 40 }}>🚫</Animated.Text>}
                title="No blacklisted domains"
                description="Add domains to block explicitly"
              />
            )}
          </Animated.View>
        )}
      </ScrollView>
    </View>
  );
}

// ── Styles ─────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {},
  sectionTabs: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  ruleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  ruleDomain: {
    flex: 1,
  },
  typeToggle: {
    minWidth: 56,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bulkInput: {
    borderWidth: 1,
    minHeight: 160,
    textAlignVertical: 'top',
  },
});
