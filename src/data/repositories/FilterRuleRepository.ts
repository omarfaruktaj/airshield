import { stringifyError } from '@/shared/helpers/ErrorUtils';
import { ok, err, Result, StorageError } from '@/domain/types/Result';
import { FilterRuleType } from '@/domain/types/enums';
import type { IFilterRuleRepository, ExportedRules, AddFilterRuleData } from '@/domain/repositories';
import { FilterRule } from '@/domain/entities';
import { FilterRuleStorage } from '@/data/local/FilterRuleStorage';

/**
 * FilterRuleRepository implementation using FilterRuleStorage.
 * CRUD operations on filter rules, import/export.
 */
export class FilterRuleRepository implements IFilterRuleRepository {
  private storage: FilterRuleStorage;

  constructor(storage?: FilterRuleStorage) {
    this.storage = storage ?? new FilterRuleStorage();
  }

  async addRule(rule: AddFilterRuleData): Promise<Result<FilterRule>> {
    try {
      const ruleResult = FilterRule.create({
        id: this.generateId(),
        domain: rule.domain,
        type: rule.type,
        source: rule.source,
        isActive: rule.isActive,
      });
      if (!ruleResult.ok) {
        return err(new StorageError(`Failed to create filter rule: ${ruleResult.error.message}`));
      }
      this.storage.addRule(ruleResult.value);
      return ok(ruleResult.value);
    } catch (error) {
      return err(new StorageError(`Failed to add filter rule: ${stringifyError(error)}`));
    }
  }

  async removeRule(ruleId: string): Promise<Result<void>> {
    try {
      this.storage.removeRule(ruleId);
      return ok(undefined);
    } catch (error) {
      return err(new StorageError(`Failed to remove filter rule: ${stringifyError(error)}`));
    }
  }

  async getRules(): Promise<Result<FilterRule[]>> {
    try {
      return ok(this.storage.getRules());
    } catch (error) {
      return err(new StorageError(`Failed to get filter rules: ${stringifyError(error)}`));
    }
  }

  async getRulesBySource(source: string): Promise<Result<FilterRule[]>> {
    try {
      return ok(this.storage.getRulesBySource(source));
    } catch (error) {
      return err(
        new StorageError(`Failed to get filter rules by source: ${stringifyError(error)}`),
      );
    }
  }

  async getRulesByType(type: FilterRuleType): Promise<Result<FilterRule[]>> {
    try {
      const rules = this.storage.getRules().filter((r) => r.type === type);
      return ok(rules);
    } catch (error) {
      return err(
        new StorageError(`Failed to get filter rules by type: ${stringifyError(error)}`),
      );
    }
  }

  async importRules(
    source: string,
    domains: string[],
    type: FilterRuleType,
  ): Promise<Result<number>> {
    try {
      const added = this.storage.importRules(source, domains, type);
      return ok(added);
    } catch (error) {
      return err(new StorageError(`Failed to import filter rules: ${stringifyError(error)}`));
    }
  }

  async exportRules(): Promise<Result<ExportedRules>> {
    try {
      const rules = this.storage.exportRules();
      const exported: ExportedRules = {
        version: 1,
        exportedAt: new Date().toISOString(),
        rules: rules.map((r) => ({
          domain: r.domain,
          type: r.type,
          source: r.source,
          isActive: r.isActive,
        })),
      };
      return ok(exported);
    } catch (error) {
      return err(new StorageError(`Failed to export filter rules: ${stringifyError(error)}`));
    }
  }

  async toggleRule(ruleId: string): Promise<Result<FilterRule>> {
    try {
      const rules = this.storage.getRules();
      const rule = rules.find((r) => r.id === ruleId);
      if (!rule) {
        return err(new StorageError(`Filter rule not found: ${ruleId}`));
      }
      const updated = rule.withActiveState(!rule.isActive);
      this.storage.addRule(updated);
      return ok(updated);
    } catch (error) {
      return err(new StorageError(`Failed to toggle filter rule: ${stringifyError(error)}`));
    }
  }

  async removeRulesBySource(source: string): Promise<Result<number>> {
    try {
      const removed = this.storage.removeRulesBySource(source);
      return ok(removed);
    } catch (error) {
      return err(
        new StorageError(`Failed to remove rules by source: ${stringifyError(error)}`),
      );
    }
  }

  async getActiveBlockRuleCount(): Promise<number> {
    return this.storage.getActiveBlockRuleCount();
  }

  // ── Helpers ────────────────────────────────────────────

  private generateId(): string {
    return `fr_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  }

}
