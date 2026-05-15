import { ScheduleRule } from '@/domain/entities';
import { ScheduleAction, DayOfWeek } from '@/domain/types/enums';
import { Result } from '@/domain/types/Result';

/**
 * Data shape for adding a new schedule rule.
 */
export interface AddScheduleRuleData {
  name: string;
  startTime: string;
  endTime: string;
  daysOfWeek: readonly DayOfWeek[];
  action: ScheduleAction;
  isEnabled: boolean;
}

/**
 * Data shape for updating a schedule rule.
 */
export type UpdateScheduleRuleData = Partial<AddScheduleRuleData>;

/**
 * Repository interface for managing VPN schedule rules.
 */
export interface IScheduleRepository {
  /**
   * Get all schedule rules.
   */
  getScheduleRules(): Promise<Result<ScheduleRule[]>>;

  /**
   * Get a schedule rule by ID.
   */
  getScheduleRule(id: string): Promise<Result<ScheduleRule | null>>;

  /**
   * Add a new schedule rule.
   */
  addScheduleRule(rule: AddScheduleRuleData): Promise<Result<ScheduleRule>>;

  /**
   * Update an existing schedule rule.
   */
  updateScheduleRule(id: string, updates: UpdateScheduleRuleData): Promise<Result<ScheduleRule>>;

  /**
   * Remove a schedule rule by ID.
   */
  removeScheduleRule(id: string): Promise<Result<void>>;

  /**
   * Get the currently active schedule (if any).
   * Returns the schedule rule that should be executing right now.
   */
  getActiveSchedule(): Promise<Result<ScheduleRule | null>>;

  /**
   * Toggle a schedule rule's enabled state.
   */
  toggleScheduleRule(id: string): Promise<Result<ScheduleRule>>;

  /**
   * Get all enabled schedule rules.
   */
  getEnabledRules(): Promise<Result<ScheduleRule[]>>;

  /**
   * Register a background task for the schedule.
   * Platform-specific implementation for scheduling notifications/triggers.
   */
  registerBackgroundTask(rule: ScheduleRule): Promise<Result<void>>;

  /**
   * Unregister a background task for the schedule.
   */
  unregisterBackgroundTask(ruleId: string): Promise<Result<void>>;
}
