import { FilterRuleType } from '@/domain/types/enums';
import { Result, ok, err, ValidationError } from '@/domain/types/Result';

/**
 * Entity representing a single ad/tracker blocking rule.
 * Immutable value object — create new instances via the static factory.
 */
export class FilterRule {
  public readonly id: string;
  public readonly domain: string;
  public readonly type: FilterRuleType;
  public readonly source: string;
  public readonly createdAt: Date;
  public readonly isActive: boolean;

  private constructor(props: {
    id: string;
    domain: string;
    type: FilterRuleType;
    source: string;
    createdAt: Date;
    isActive: boolean;
  }) {
    this.id = props.id;
    this.domain = props.domain;
    this.type = props.type;
    this.source = props.source;
    this.createdAt = props.createdAt;
    this.isActive = props.isActive;
    Object.freeze(this);
  }

  /**
   * Factory method to create a new FilterRule with validation.
   * Returns Result<T> so callers can handle validation errors without try/catch.
   */
  public static create(props: {
    id: string;
    domain: string;
    type: FilterRuleType;
    source?: string;
    createdAt?: Date;
    isActive?: boolean;
  }): Result<FilterRule> {
    const domain = props.domain.trim().toLowerCase();

    if (!domain) {
      return err(new ValidationError('FilterRule domain cannot be empty'));
    }

    if (!this.isValidDomain(domain)) {
      return err(new ValidationError(`Invalid domain format: ${domain}`));
    }

    return ok(
      new FilterRule({
        id: props.id,
        domain,
        type: props.type,
        source: props.source ?? 'custom',
        createdAt: props.createdAt ?? new Date(),
        isActive: props.isActive ?? true,
      }),
    );
  }

  /**
   * Reconstitute a FilterRule from persistence without validation.
   */
  public static reconstitute(props: {
    id: string;
    domain: string;
    type: FilterRuleType;
    source: string;
    createdAt: Date;
    isActive: boolean;
  }): FilterRule {
    return new FilterRule(props);
  }

  /**
   * Create a new rule with toggled active state.
   */
  public withActiveState(isActive: boolean): FilterRule {
    return new FilterRule({
      id: this.id,
      domain: this.domain,
      type: this.type,
      source: this.source,
      createdAt: this.createdAt,
      isActive,
    });
  }

  /**
   * Check if this rule is a block rule.
   */
  public get isBlockRule(): boolean {
    return this.type === FilterRuleType.Block;
  }

  /**
   * Check if this rule is an allow rule (whitelist).
   */
  public get isAllowRule(): boolean {
    return this.type === FilterRuleType.Allow;
  }

  /**
   * Check if this rule originated from a custom user entry.
   */
  public get isCustom(): boolean {
    return this.source === 'custom';
  }

  /**
   * Basic domain format validation.
   * Supports wildcards like *.example.com
   * Requires at least one dot (domain.tld), not just a TLD
   */
  private static isValidDomain(domain: string): boolean {
    const normalized = domain.startsWith('*.') ? domain.slice(2) : domain;
    
    // Must contain at least one dot (domain.tld, not just tld)
    if (!normalized.includes('.')) {
      return false;
    }
    
    const domainRegex =
      /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)*[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;
    return domainRegex.test(normalized);
  }
}
