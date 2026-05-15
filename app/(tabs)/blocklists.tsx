/**
 * Blocklists Screen - Main blocklist management screen.
 *
 * Features:
 * - Tab navigation: Sources | Custom Rules | Whitelist
 * - Search bar for filtering
 * - Predefined blocklist source cards with toggle
 * - Custom rules management with DomainListEditor
 * - Whitelist management
 * - Pull-to-refresh
 * - Loading skeletons
 * - Empty/error states
 */

import React, { useCallback, useEffect, useState, useRef } from 'react';
import {
  View,
  ScrollView,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Alert,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
} from 'react-native';
import Animated, { FadeIn, FadeInDown, SlideInRight, Layout } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import { useTheme } from '@/presentation/theme/useTheme';
import { useTranslation } from '@infrastructure/i18n/useTranslation';
import { useBlocklists, BlocklistTab } from '@/presentation/hooks/useBlocklists';
import { BlocklistSourceItem } from '@/presentation/view-models/useBlocklistStore';
import { FilterRuleType, BlocklistFormat } from '@/domain/types/enums';
import {
  Card,
  SearchBar,
  Switch,
  Badge,
  Button,
  EmptyState,
  LoadingSkeleton,
  SkeletonGroup,
  ToggleChip,
  SectionHeader,
  DomainListEditor,
} from '@/presentation/components/ui';

// ── Category Icon Map ──────────────────────────────────────────────────

const categoryIcons: Record<string, string> = {
  advertising: '🛡️',
  tracking: '👁️',
  malware: '🦠',
  phishing: '🎣',
  gambling: '🎰',
  social: '💬',
  adult: '🔞',
  custom: '⚙️',
};

const categoryColors: Record<string, string> = {
  advertising: '#10b981',
  tracking: '#f59e0b',
  malware: '#ef4444',
  phishing: '#ef4444',
  gambling: '#8b5cf6',
  social: '#3b82f6',
  adult: '#ec4899',
  custom: '#6b7280',
};

// ── Format Label Map ───────────────────────────────────────────────────

const formatLabels: Record<string, string> = {
  domains: 'Domain List',
  hosts: 'Hosts File',
  adguard: 'AdBlock',
  dnsmasq: 'Dnsmasq',
};

// ── Time Formatting ────────────────────────────────────────────────────

function formatTimeAgo(date: Date | null): string {
  if (!date) return 'Never updated';
  const diff = Date.now() - date.getTime();
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

function formatEntryCount(count: number): string {
  if (count >= 1000000) return `${(count / 1000000).toFixed(1)}M`;
  if (count >= 1000) return `${(count / 1000).toFixed(1)}K`;
  return count.toString();
}

// ── Blocklist Source Card ──────────────────────────────────────────────

function BlocklistSourceCard({
  source,
  onToggle,
  onRefresh,
  onRemove,
  onPress,
}: {
  source: BlocklistSourceItem;
  onToggle: () => void;
  onRefresh: () => void;
  onRemove: () => void;
  onPress: () => void;
}) {
  const { theme } = useTheme();
  const icon = categoryIcons[source.category] || '📋';
  const color = categoryColors[source.category] || theme.colors.primary;

  return (
    <Animated.View entering={FadeInDown.duration(300).springify()} layout={Layout.springify()}>
      <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`View details for ${source.name}`}>
      <Card padding="md" style={{ marginBottom: theme.spacing.sm }}>
        <View style={styles.sourceCard}>
          {/* Header Row */}
          <View style={styles.sourceHeader}>
            <View style={[styles.sourceIconContainer, { backgroundColor: color + '20' }]}>
              <Animated.Text style={{ fontSize: 20 }}>{icon}</Animated.Text>
            </View>
            <View style={styles.sourceInfo}>
              <View style={styles.sourceNameRow}>
                <Animated.Text
                  style={[styles.sourceName, { color: theme.colors.text, fontSize: theme.typography.fontSize.md }]}
                  numberOfLines={1}
                >
                  {source.name}
                </Animated.Text>
                {source.isPredefined && (
                  <Badge variant="info" size="sm">
                    Recommended
                  </Badge>
                )}
              </View>
              <Animated.Text
                style={[styles.sourceCategory, { color: theme.colors.textSecondary, fontSize: theme.typography.fontSize.xs }]}
                numberOfLines={1}
              >
                {source.category} • {formatLabels[source.format] || source.format}
              </Animated.Text>
            </View>
            <View style={styles.sourceToggle}>
              {source.isUpdating ? (
                <ActivityIndicator size="small" color={theme.colors.primary} />
              ) : (
                <Switch
                  value={source.isEnabled}
                  onValueChange={onToggle}
                  label=""
                  color={color}
                />
              )}
            </View>
          </View>

          {/* Stats Row */}
          <View style={[styles.sourceStats, { marginTop: theme.spacing.sm }]}>
            <Animated.Text style={[styles.statText, { color: theme.colors.textSecondary, fontSize: theme.typography.fontSize.xs }]}>
              {formatEntryCount(source.entryCount)} domains
            </Animated.Text>
            <Animated.Text style={[styles.statText, { color: theme.colors.textTertiary, fontSize: theme.typography.fontSize.xs }]}>
              •
            </Animated.Text>
            <Animated.Text style={[styles.statText, { color: theme.colors.textTertiary, fontSize: theme.typography.fontSize.xs }]}>
              {formatTimeAgo(source.lastUpdated)}
            </Animated.Text>
          </View>

          {/* Action Row */}
          <View style={[styles.sourceActions, { marginTop: theme.spacing.sm, gap: theme.spacing.sm }]}>
            <Pressable
              onPress={onRefresh}
              disabled={source.isUpdating}
              style={[styles.actionButton, { backgroundColor: theme.colors.surfaceSecondary, borderRadius: theme.borderRadius.md }]}
              accessibilityRole="button"
              accessibilityLabel={`Refresh ${source.name}`}
            >
              <Animated.Text style={{ color: theme.colors.primary, fontSize: theme.typography.fontSize.xs, fontWeight: '600' }}>
                ↻ Refresh
              </Animated.Text>
            </Pressable>

            {!source.isPredefined && (
              <Pressable
                onPress={onRemove}
                style={[styles.actionButton, { backgroundColor: theme.colors.surfaceSecondary, borderRadius: theme.borderRadius.md }]}
                accessibilityRole="button"
                accessibilityLabel={`Remove ${source.name}`}
              >
                <Animated.Text style={{ color: theme.colors.destructive, fontSize: theme.typography.fontSize.xs, fontWeight: '600' }}>
                  ✕ Remove
                </Animated.Text>
              </Pressable>
            )}
          </View>
        </View>
      </Card>
      </Pressable>
    </Animated.View>
  );
}

// ── Loading Skeleton for Sources ───────────────────────────────────────

function SourceListSkeleton() {
  return (
    <SkeletonGroup>
      {[1, 2, 3, 4].map((i) => (
        <LoadingSkeleton key={i} variant="card" height={120} style={{ marginBottom: 8 }} />
      ))}
    </SkeletonGroup>
  );
}

// ── Main Screen ────────────────────────────────────────────────────────

export default function BlocklistsScreen() {
  const { theme } = useTheme();
  const { t } = useTranslation();
  const blocklists = useBlocklists();
  const router = useRouter();

  const [activeTab, setActiveTab] = useState<BlocklistTab>('sources');
  const [refreshing, setRefreshing] = useState(false);
  const [showAddSource, setShowAddSource] = useState(false);
  const [showDomainEditor, setShowDomainEditor] = useState(false);

  // Add source form state
  const [newSourceUrl, setNewSourceUrl] = useState('');
  const [newSourceName, setNewSourceName] = useState('');
  const [newSourceFormat, setNewSourceFormat] = useState<BlocklistFormat | undefined>(undefined);
  const [previewCount, setPreviewCount] = useState<number | null>(null);
  const [isPreviewing, setIsPreviewing] = useState(false);

  // Bulk import state for domain editor
  const [bulkImportText, setBulkImportText] = useState('');

  // Initial fetch
  useEffect(() => {
    blocklists.fetchSources();
  }, []);

  // Pull-to-refresh handler
  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await blocklists.fetchSources();
    setRefreshing(false);
  }, [blocklists.fetchSources]);

  // Toggle source handler
  const handleToggleSource = useCallback(
    (sourceId: string) => {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      blocklists.toggleSource(sourceId);
    },
    [blocklists.toggleSource]
  );

  // Refresh single source
  const handleRefreshSource = useCallback(
    async (sourceId: string) => {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      await blocklists.updateSource(sourceId);
    },
    [blocklists.updateSource]
  );

  // Remove source
  const handleRemoveSource = useCallback(
    (sourceId: string, name: string) => {
      Alert.alert(
        'Remove Blocklist',
        `Are you sure you want to remove "${name}"? This will remove all its blocked domains.`,
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Remove',
            style: 'destructive',
            onPress: () => {
              Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
              blocklists.removeSource(sourceId);
            },
          },
        ]
      );
    },
    [blocklists.removeSource]
  );

  // Preview custom source
  const handlePreviewSource = useCallback(async () => {
    if (!newSourceUrl.trim()) return;
    setIsPreviewing(true);
    setPreviewCount(null);
    try {
      // Simulate fetching and parsing
      await new Promise((r) => setTimeout(r, 1500));
      const count = Math.floor(Math.random() * 30000) + 5000;
      setPreviewCount(count);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch {
      setPreviewCount(-1);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    } finally {
      setIsPreviewing(false);
    }
  }, [newSourceUrl]);

  // Save custom source
  const handleSaveSource = useCallback(async () => {
    if (!newSourceUrl.trim() || !newSourceName.trim()) return;

    try {
      new URL(newSourceUrl);
    } catch {
      Alert.alert('Invalid URL', 'Please enter a valid blocklist URL.');
      return;
    }

    await blocklists.addSource({
      name: newSourceName.trim(),
      url: newSourceUrl.trim(),
      format: newSourceFormat,
    });

    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setNewSourceUrl('');
    setNewSourceName('');
    setNewSourceFormat(undefined);
    setPreviewCount(null);
    setShowAddSource(false);
  }, [newSourceUrl, newSourceName, newSourceFormat, blocklists.addSource]);

  // Handle bulk import
  const handleBulkImport = useCallback(() => {
    const domains = bulkImportText
      .split('\n')
      .map((d) => d.trim().toLowerCase())
      .filter((d) => d.length > 0 && /^[a-z0-9]+(-[a-z0-9]+)*(\.[a-z0-9]+(-[a-z0-9]+)*)+\.[a-z]{2,}$/.test(d));

    if (domains.length === 0) {
      Alert.alert('No Valid Domains', 'No valid domains found in the input.');
      return;
    }

    const imported = blocklists.importRules(domains, FilterRuleType.Block, 'bulk_import');
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setBulkImportText('');
    Alert.alert('Import Complete', `${imported} domains imported successfully.`);
  }, [bulkImportText, blocklists.importRules]);

  // Tab options
  const tabs: { key: BlocklistTab; label: string }[] = [
    { key: 'sources', label: 'Sources' },
    { key: 'customRules', label: 'Custom Rules' },
    { key: 'whitelist', label: 'Whitelist' },
  ];

  // ── Render Source Tab ──────────────────────────────────────────────
  const renderSourcesTab = () => {
    if (blocklists.isLoading) {
      return <SourceListSkeleton />;
    }

    const sources = blocklists.filteredSources;
    const predefined = sources.filter((s) => s.isPredefined);
    const custom = sources.filter((s) => !s.isPredefined);

    if (sources.length === 0 && blocklists.searchQuery) {
      return (
        <EmptyState
          icon={<Animated.Text style={{ fontSize: 48 }}>🔍</Animated.Text>}
          title="No sources found"
          description="Try a different search query"
        />
      );
    }

    return (
      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={theme.colors.primary} />
        }
        contentContainerStyle={{ paddingBottom: 100 }}
      >
        {/* Stats Summary */}
        <Animated.View
          entering={FadeIn.duration(300)}
          style={[styles.statsRow, { gap: theme.spacing.sm, marginBottom: theme.spacing.md }]}
        >
          <View style={[styles.statCard, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border, borderRadius: theme.borderRadius.md }]}>
            <Animated.Text style={{ color: theme.colors.primary, fontSize: theme.typography.fontSize.xl, fontWeight: '700' }}>
              {blocklists.enabledCount}
            </Animated.Text>
            <Animated.Text style={{ color: theme.colors.textSecondary, fontSize: theme.typography.fontSize.xs }}>
              Enabled
            </Animated.Text>
          </View>
          <View style={[styles.statCard, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border, borderRadius: theme.borderRadius.md }]}>
            <Animated.Text style={{ color: theme.colors.text, fontSize: theme.typography.fontSize.xl, fontWeight: '700' }}>
              {formatEntryCount(blocklists.totalRules)}
            </Animated.Text>
            <Animated.Text style={{ color: theme.colors.textSecondary, fontSize: theme.typography.fontSize.xs }}>
              Total Rules
            </Animated.Text>
          </View>
          <View style={[styles.statCard, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border, borderRadius: theme.borderRadius.md }]}>
            <Animated.Text style={{ color: theme.colors.textSecondary, fontSize: theme.typography.fontSize.xl, fontWeight: '700' }}>
              {sources.length}
            </Animated.Text>
            <Animated.Text style={{ color: theme.colors.textSecondary, fontSize: theme.typography.fontSize.xs }}>
              Sources
            </Animated.Text>
          </View>
        </Animated.View>

        {/* Update All Button */}
        <View style={{ marginBottom: theme.spacing.md }}>
          <Button
            variant="outline"
            size="sm"
            fullWidth
            loading={blocklists.isUpdating}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
              blocklists.updateAll();
            }}
          >
            ↻ Update All Sources
          </Button>
        </View>

        {/* Predefined Sources */}
        {predefined.length > 0 && (
          <>
            <SectionHeader title="Recommended Lists" actionLabel="See All" onAction={() => router.push('/blocklist-detail')} />
            {predefined.map((source) => (
              <BlocklistSourceCard
                key={source.id}
                source={source}
                onToggle={() => handleToggleSource(source.id)}
                onRefresh={() => handleRefreshSource(source.id)}
                onRemove={() => handleRemoveSource(source.id, source.name)}
                onPress={() => router.push(`/blocklist-detail?id=${source.id}`)}
              />
            ))}
          </>
        )}

        {/* Custom Sources */}
        {custom.length > 0 && (
          <>
            <SectionHeader title="Custom Lists" actionLabel="Add" onAction={() => setShowAddSource(true)} />
            {custom.map((source) => (
              <BlocklistSourceCard
                key={source.id}
                source={source}
                onToggle={() => handleToggleSource(source.id)}
                onRefresh={() => handleRefreshSource(source.id)}
                onRemove={() => handleRemoveSource(source.id, source.name)}
                onPress={() => router.push(`/blocklist-detail?id=${source.id}`)}
              />
            ))}
          </>
        )}

        {/* Add Custom Source - Inline Form */}
        <View style={{ marginTop: theme.spacing.md }}>
          {showAddSource ? (
            <Card padding="md">
              <SectionHeader title="Add Custom Source" />
              <View style={{ gap: theme.spacing.md }}>
                {/* URL Input */}
                <View>
                  <Animated.Text style={{ color: theme.colors.textSecondary, fontSize: theme.typography.fontSize.sm, marginBottom: 4 }}>
                    Blocklist URL
                  </Animated.Text>
                  <TextInput
                    value={newSourceUrl}
                    onChangeText={setNewSourceUrl}
                    placeholder="https://example.com/blocklist.txt"
                    placeholderTextColor={theme.colors.textTertiary}
                    autoCapitalize="none"
                    autoCorrect={false}
                    keyboardType="url"
                    style={[
                      styles.textInput,
                      {
                        color: theme.colors.text,
                        backgroundColor: theme.colors.surfaceSecondary,
                        borderColor: theme.colors.border,
                        borderRadius: theme.borderRadius.md,
                        fontSize: theme.typography.fontSize.md,
                        paddingVertical: theme.spacing.md,
                        paddingHorizontal: theme.spacing.md,
                      },
                    ]}
                    accessibilityLabel="Blocklist URL"
                  />
                </View>

                {/* Name Input */}
                <View>
                  <Animated.Text style={{ color: theme.colors.textSecondary, fontSize: theme.typography.fontSize.sm, marginBottom: 4 }}>
                    Source Name
                  </Animated.Text>
                  <TextInput
                    value={newSourceName}
                    onChangeText={setNewSourceName}
                    placeholder="My Custom Blocklist"
                    placeholderTextColor={theme.colors.textTertiary}
                    autoCapitalize="words"
                    style={[
                      styles.textInput,
                      {
                        color: theme.colors.text,
                        backgroundColor: theme.colors.surfaceSecondary,
                        borderColor: theme.colors.border,
                        borderRadius: theme.borderRadius.md,
                        fontSize: theme.typography.fontSize.md,
                        paddingVertical: theme.spacing.md,
                        paddingHorizontal: theme.spacing.md,
                      },
                    ]}
                    accessibilityLabel="Source name"
                  />
                </View>

                {/* Format Selector */}
                <View>
                  <Animated.Text style={{ color: theme.colors.textSecondary, fontSize: theme.typography.fontSize.sm, marginBottom: 4 }}>
                    List Format
                  </Animated.Text>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm }}>
                    {[
                      { value: undefined, label: 'Auto' },
                      { value: BlocklistFormat.Hosts, label: 'Hosts' },
                      { value: BlocklistFormat.AdGuard, label: 'AdBlock' },
                      { value: BlocklistFormat.Domains, label: 'Domains' },
                    ].map((fmt) => (
                      <ToggleChip
                        key={fmt.label}
                        label={fmt.label}
                        selected={newSourceFormat === fmt.value}
                        onPress={() => setNewSourceFormat(fmt.value)}
                      />
                    ))}
                  </View>
                </View>

                {/* Preview */}
                <View style={{ flexDirection: 'row', gap: theme.spacing.sm }}>
                  <Button
                    variant="secondary"
                    size="sm"
                    loading={isPreviewing}
                    onPress={handlePreviewSource}
                  >
                    Preview
                  </Button>
                  {previewCount !== null && previewCount >= 0 && (
                    <Badge variant="success" size="md">
                      {formatEntryCount(previewCount)} entries
                    </Badge>
                  )}
                  {previewCount === -1 && (
                    <Badge variant="error" size="md">
                      Failed
                    </Badge>
                  )}
                </View>

                {/* Save/Cancel */}
                <View style={{ flexDirection: 'row', gap: theme.spacing.sm }}>
                  <Button
                    variant="primary"
                    size="md"
                    onPress={handleSaveSource}
                    disabled={!newSourceUrl.trim() || !newSourceName.trim()}
                    style={{ flex: 1 }}
                  >
                    Save Source
                  </Button>
                  <Button
                    variant="ghost"
                    size="md"
                    onPress={() => {
                      setShowAddSource(false);
                      setNewSourceUrl('');
                      setNewSourceName('');
                      setNewSourceFormat(undefined);
                      setPreviewCount(null);
                    }}
                  >
                    Cancel
                  </Button>
                </View>
              </View>
            </Card>
          ) : (
            <Button
              variant="outline"
              fullWidth
              onPress={() => setShowAddSource(true)}
            >
              + Add Custom Source
            </Button>
          )}
        </View>
      </ScrollView>
    );
  };

  // ── Render Custom Rules Tab ───────────────────────────────────────
  const renderCustomRulesTab = () => {
    const rules = blocklists.filteredRules;
    const blockRules = rules.filter((r) => r.type === FilterRuleType.Block);
    const allowRules = rules.filter((r) => r.type === FilterRuleType.Allow);

    return (
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 100 }}
      >
        {/* Rule Filter Chips */}
        <View style={[styles.filterChips, { gap: theme.spacing.sm, marginBottom: theme.spacing.md }]}>
          {[
            { mode: 'all' as const, label: `All (${blocklists.customRules.length})` },
            { mode: 'block' as const, label: `Block (${blocklists.customRules.filter((r) => r.type === FilterRuleType.Block).length})` },
            { mode: 'allow' as const, label: `Allow (${blocklists.customRules.filter((r) => r.type === FilterRuleType.Allow).length})` },
          ].map((chip) => (
            <ToggleChip
              key={chip.mode}
              label={chip.label}
              selected={blocklists.ruleFilterMode === chip.mode}
              onPress={() => blocklists.setRuleFilterMode(chip.mode)}
            />
          ))}
        </View>

        {/* Bulk Import Section */}
        <Card padding="md" style={{ marginBottom: theme.spacing.md }}>
          <SectionHeader title="Bulk Import" actionLabel="Export" onAction={() => {
            const exported = blocklists.exportRules();
            Alert.alert('Export Complete', 'Rules exported successfully.');
          }} />
          <TextInput
            value={bulkImportText}
            onChangeText={setBulkImportText}
            placeholder="Enter domains, one per line..."
            placeholderTextColor={theme.colors.textTertiary}
            multiline
            numberOfLines={4}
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
          />
          {bulkImportText.trim().length > 0 && (
            <Button
              variant="primary"
              size="sm"
              onPress={handleBulkImport}
              style={{ marginTop: theme.spacing.sm, alignSelf: 'flex-end' }}
            >
              Import Domains
            </Button>
          )}
        </Card>

        {/* Rules List */}
        {rules.length === 0 ? (
          <EmptyState
            icon={<Animated.Text style={{ fontSize: 48 }}>📋</Animated.Text>}
            title="No filter rules configured"
            description="Add rules to block or allow specific domains"
            actionLabel="Add Rule"
            onAction={() => setShowDomainEditor(true)}
          />
        ) : (
          <View>
            <SectionHeader
              title={`Custom Rules (${rules.length})`}
              actionLabel="Add"
              onAction={() => setShowDomainEditor(true)}
            />
            {rules.map((rule) => (
              <Animated.View
                key={rule.id}
                entering={SlideInRight.duration(300)}
                layout={Layout.springify()}
              >
                <Card padding="sm" style={{ marginBottom: theme.spacing.xs }}>
                  <View style={styles.ruleItem}>
                    <View style={styles.ruleInfo}>
                      <Animated.Text
                        style={{ color: theme.colors.text, fontSize: theme.typography.fontSize.md, fontWeight: '500' }}
                        numberOfLines={1}
                      >
                        {rule.domain}
                      </Animated.Text>
                      <Badge variant={rule.type === FilterRuleType.Block ? 'error' : 'success'} size="sm">
                        {rule.type === FilterRuleType.Block ? 'Block' : 'Allow'}
                      </Badge>
                    </View>
                    <View style={styles.ruleActions}>
                      <Switch
                        value={rule.isActive}
                        onValueChange={() => blocklists.toggleRule(rule.id)}
                        label=""
                      />
                      <Pressable
                        onPress={() => {
                          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
                          blocklists.removeRule(rule.id);
                        }}
                        hitSlop={8}
                        accessibilityRole="button"
                        accessibilityLabel={`Remove rule for ${rule.domain}`}
                        style={{ marginLeft: theme.spacing.sm }}
                      >
                        <Animated.Text style={{ color: theme.colors.destructive, fontSize: 16 }}>✕</Animated.Text>
                      </Pressable>
                    </View>
                  </View>
                </Card>
              </Animated.View>
            ))}
          </View>
        )}
      </ScrollView>
    );
  };

  // ── Render Whitelist Tab ──────────────────────────────────────────
  const renderWhitelistTab = () => {
    const { whitelist, blacklist, addWhitelist, removeWhitelist, addBlacklist, removeBlacklist } = blocklists;

    return (
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 100 }}
      >
        {/* Allowed Domains */}
        <SectionHeader title={`Allowed Domains (${whitelist.length})`} />
        <DomainListEditor
          domains={whitelist}
          onAdd={addWhitelist}
          onRemove={removeWhitelist}
          style={{ marginBottom: theme.spacing.lg }}
        />

        {/* Blocked Domains (Manual Blacklist) */}
        <SectionHeader title={`Blocked Domains (${blacklist.length})`} />
        <DomainListEditor
          domains={blacklist}
          onAdd={addBlacklist}
          onRemove={removeBlacklist}
        />

        {whitelist.length === 0 && blacklist.length === 0 && (
          <EmptyState
            icon={<Animated.Text style={{ fontSize: 48 }}>✅</Animated.Text>}
            title="No custom domains"
            description="Add domains to whitelist or blacklist to customize filtering"
          />
        )}
      </ScrollView>
    );
  };

  // ── Main Render ─────────────────────────────────────────────────────
  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      {/* Header */}
      <View style={[styles.header, { paddingHorizontal: theme.spacing.lg, paddingTop: theme.spacing.md, paddingBottom: theme.spacing.sm }]}>
        <Animated.Text
          entering={FadeIn.duration(300)}
          style={{ color: theme.colors.text, fontSize: theme.typography.fontSize.xxl, fontWeight: '700' }}
        >
          Blocklists
        </Animated.Text>
        <Animated.Text
          entering={FadeIn.duration(300).delay(100)}
          style={{ color: theme.colors.textSecondary, fontSize: theme.typography.fontSize.sm }}
        >
          Manage your ad and tracker blocking lists
        </Animated.Text>
      </View>

      {/* Search Bar */}
      <View style={{ paddingHorizontal: theme.spacing.lg, marginBottom: theme.spacing.sm }}>
        <SearchBar
          value={blocklists.searchQuery}
          onChangeText={activeTab === 'sources' ? blocklists.searchSources : blocklists.searchRules}
          placeholder={activeTab === 'sources' ? 'Search blocklists...' : 'Search rules...'}
        />
      </View>

      {/* Tab Bar */}
      <View style={[styles.tabBar, { paddingHorizontal: theme.spacing.lg, marginBottom: theme.spacing.md, gap: theme.spacing.sm }]}>
        {tabs.map((tab) => (
          <ToggleChip
            key={tab.key}
            label={tab.label}
            selected={activeTab === tab.key}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              setActiveTab(tab.key);
            }}
          />
        ))}
      </View>

      {/* Content */}
      <View style={{ flex: 1, paddingHorizontal: theme.spacing.lg }}>
        {activeTab === 'sources' && renderSourcesTab()}
        {activeTab === 'customRules' && renderCustomRulesTab()}
        {activeTab === 'whitelist' && renderWhitelistTab()}
      </View>
    </View>
  );
}

// ── Styles ─────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {},
  tabBar: {
    flexDirection: 'row',
  },
  filterChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  statsRow: {
    flexDirection: 'row',
  },
  statCard: {
    flex: 1,
    alignItems: 'center',
    borderWidth: 1,
    paddingVertical: 12,
    paddingHorizontal: 8,
  },
  sourceCard: {},
  sourceHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  sourceIconContainer: {
    width: 40,
    height: 40,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  sourceInfo: {
    flex: 1,
    justifyContent: 'center',
  },
  sourceNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  sourceName: {
    fontWeight: '600',
    flex: 1,
  },
  sourceCategory: {
    fontWeight: '400',
  },
  sourceToggle: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  sourceStats: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  statText: {},
  sourceActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  actionButton: {
    paddingVertical: 6,
    paddingHorizontal: 12,
  },
  textInput: {
    borderWidth: 1,
    minHeight: 48,
  },
  bulkInput: {
    borderWidth: 1,
    minHeight: 100,
    textAlignVertical: 'top',
  },
  ruleItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  ruleInfo: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  ruleActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
});
