import { MmkvStorage } from './MmkvStorage';
import { FilterRule } from '@/domain/entities';
import { FilterRuleType } from '@/domain/types/enums';

const RULES_KEY = 'filter_rules';
const RULES_BY_SOURCE_PREFIX = 'filter_rules_src_';

/**
 * Validates that a value is a valid FilterRuleType enum member.
 */
function isValidFilterRuleType(value: string): value is FilterRuleType {
  return Object.values(FilterRuleType).includes(value as FilterRuleType);
}

/**
 * Serialized format for FilterRule storage.
 * Class instances can't be stored directly in MMKV.
 */
interface FilterRuleDto {
  id: string;
  domain: string;
  type: string; // FilterRuleType value — validated on deserialization
  source: string;
  createdAt: number; // timestamp ms
  isActive: boolean;
}

import { StorageIds } from '@/shared/constants/AppConstants';

/**
 * Manages filter rules in MMKV with fast lookup by domain and source.
 */
export class FilterRuleStorage {
  private storage: MmkvStorage;

  constructor(storage?: MmkvStorage) {
    this.storage = storage ?? new MmkvStorage(StorageIds.FILTER_RULES);
  }

  // ── CRUD ───────────────────────────────────────────────

  saveRules(rules: FilterRule[]): void {
    const dtos = rules.map(serializeRule);
    this.storage.setObject(RULES_KEY, dtos);
    this.rebuildSourceIndex(rules);
  }

  getRules(): FilterRule[] {
    const dtos = this.storage.getObject<FilterRuleDto[]>(RULES_KEY) ?? [];
    return dtos.map(deserializeRule);
  }

  getRulesBySource(source: string): FilterRule[] {
    const dtos = this.storage.getObject<FilterRuleDto[]>(RULES_BY_SOURCE_PREFIX + source) ?? [];
    return dtos.map(deserializeRule);
  }

  findRule(domain: string): FilterRule | undefined {
    const rules = this.getRules();
    return rules.find(
      (r) =>
        r.isActive &&
        (r.domain === domain ||
          r.domain === `*.${domain}` ||
          domain.endsWith(r.domain.replace(/^\*\./, ''))),
    );
  }

  removeRule(id: string): void {
    const rules = this.getRules().filter((r) => r.id !== id);
    this.saveRules(rules);
  }

  addRule(rule: FilterRule): void {
    const rules = this.getRules();
    const existingIdx = rules.findIndex((r) => r.id === rule.id);
    if (existingIdx >= 0) {
      // Replace existing
      const updated = [...rules];
      updated[existingIdx] = rule;
      this.saveRules(updated);
    } else {
      this.saveRules([...rules, rule]);
    }
  }

  // ── Import / Export ────────────────────────────────────

  importRules(source: string, domains: string[], type: FilterRuleType): number {
    const existing = this.getRules();
    // Only deduplicate within the same source to avoid duplicates within one import
    const domainsBySource = new Map<string, Set<string>>();
    for (const rule of existing) {
      const srcDomains = domainsBySource.get(rule.source) ?? new Set();
      srcDomains.add(rule.domain);
      domainsBySource.set(rule.source, srcDomains);
    }

    let added = 0;
    const now = new Date();
    const sourceDomains = domainsBySource.get(source) ?? new Set();

    for (const domain of domains) {
      // Only skip if this exact domain is already in this source
      if (!sourceDomains.has(domain)) {
        const result = FilterRule.create({
          id: `${source}_${domain}_${now.getTime()}`,
          domain,
          type,
          source,
          createdAt: now,
          isActive: true,
        });

        if (result.ok) {
          existing.push(result.value);
          sourceDomains.add(domain);
          added++;
        }
      }
    }

    this.saveRules(existing);
    return added;
  }

  exportRules(): FilterRule[] {
    return this.getRules();
  }

  removeRulesBySource(source: string): number {
    const rules = this.getRules();
    const toRemove = rules.filter((r) => r.source === source);
    const remaining = rules.filter((r) => r.source !== source);
    this.saveRules(remaining);
    return toRemove.length;
  }

  getActiveBlockRuleCount(): number {
    return this.getRules().filter((r) => r.isActive && r.isBlockRule).length;
  }

  clearAll(): void {
    this.storage.delete(RULES_KEY);
    const allKeys = this.storage.getAllKeys();
    for (const key of allKeys) {
      if (key.startsWith(RULES_BY_SOURCE_PREFIX)) {
        this.storage.delete(key);
      }
    }
  }

  // ── Helpers ────────────────────────────────────────────

  private rebuildSourceIndex(rules: FilterRule[]): void {
    // Clear old source indexes
    const allKeys = this.storage.getAllKeys();
    for (const key of allKeys) {
      if (key.startsWith(RULES_BY_SOURCE_PREFIX)) {
        this.storage.delete(key);
      }
    }

    // Group by source
    const bySource = new Map<string, FilterRule[]>();
    for (const rule of rules) {
      const list = bySource.get(rule.source) ?? [];
      list.push(rule);
      bySource.set(rule.source, list);
    }

    for (const [source, sourceRules] of bySource) {
      this.storage.setObject(RULES_BY_SOURCE_PREFIX + source, sourceRules.map(serializeRule));
    }
  }
}

// ── Serialization helpers ─────────────────────────────────

function serializeRule(rule: FilterRule): FilterRuleDto {
  return {
    id: rule.id,
    domain: rule.domain,
    type: rule.type,
    source: rule.source,
    createdAt: rule.createdAt.getTime(),
    isActive: rule.isActive,
  };
}

function deserializeRule(dto: FilterRuleDto): FilterRule {
  // Validate enum value before casting to prevent runtime errors
  const ruleType = isValidFilterRuleType(dto.type) ? dto.type : FilterRuleType.Block;
  return FilterRule.reconstitute({
    id: dto.id,
    domain: dto.domain,
    type: ruleType,
    source: dto.source,
    createdAt: new Date(dto.createdAt),
    isActive: dto.isActive,
  });
}

/** Singleton */
export const filterRuleStorage = new FilterRuleStorage();
