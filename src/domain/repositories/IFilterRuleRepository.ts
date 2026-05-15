import { FilterRule } from '@/domain/entities';
import { FilterRuleType } from '@/domain/types/enums';
import { Result } from '@/domain/types/Result';

/**
 * Data shape for adding a new filter rule.
 */
export interface AddFilterRuleData {
  domain: string;
  type: FilterRuleType;
  source?: string;
  isActive?: boolean;
}

/**
 * Repository interface for managing ad/tracker filter rules.
 */
export interface IFilterRuleRepository {
  /**
   * Add a new filter rule.
   */
  addRule(rule: AddFilterRuleData): Promise<Result<FilterRule>>;

  /**
   * Remove a filter rule by ID.
   */
  removeRule(ruleId: string): Promise<Result<void>>;

  /**
   * Get all filter rules.
   */
  getRules(): Promise<Result<FilterRule[]>>;

  /**
   * Get filter rules filtered by source name.
   */
  getRulesBySource(source: string): Promise<Result<FilterRule[]>>;

  /**
   * Get filter rules filtered by type.
   */
  getRulesByType(type: FilterRuleType): Promise<Result<FilterRule[]>>;

  /**
   * Import multiple rules from a blocklist source.
   * Returns the number of rules successfully imported.
   */
  importRules(
    source: string,
    domains: readonly string[],
    type: FilterRuleType,
  ): Promise<Result<number>>;

  /**
   * Export all rules as a serializable format.
   */
  exportRules(): Promise<Result<ExportedRules>>;

  /**
   * Toggle a rule's active state.
   */
  toggleRule(ruleId: string): Promise<Result<FilterRule>>;

  /**
   * Remove all rules from a specific source.
   * Returns the number of rules removed.
   */
  removeRulesBySource(source: string): Promise<Result<number>>;

  /**
   * Get the total count of active block rules.
   */
  getActiveBlockRuleCount(): Promise<number>;
}

/**
 * Serialized format for rule export/import.
 */
export interface ExportedRules {
  version: number;
  exportedAt: string;
  rules: Array<{
    domain: string;
    type: FilterRuleType;
    source: string;
    isActive: boolean;
  }>;
}
