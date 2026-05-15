import { IScheduleRepository } from '@/domain/repositories/IScheduleRepository';
import { ScheduleRule } from '@/domain/entities/ScheduleRule';
import { ScheduleAction, DayOfWeek } from '@/domain/types/enums';
import { Result, ok, err, ValidationError } from '@/domain/types/Result';

/**
 * Input parameters for CreateScheduleUseCase.
 */
export interface CreateScheduleParams {
  name: string;
  startTime: string;
  endTime: string;
  daysOfWeek: DayOfWeek[];
  action: ScheduleAction;
  isEnabled?: boolean;
}

/**
 * Use case for creating a new VPN schedule rule.
 * Validates the schedule, saves it, and registers the background task.
 */
export class CreateScheduleUseCase {
  constructor(private readonly scheduleRepository: IScheduleRepository) {}

  async execute(params: CreateScheduleParams): Promise<Result<ScheduleRule>> {
    // Validate name
    if (!params.name.trim()) {
      return err(new ValidationError('Schedule name cannot be empty'));
    }

    // Validate time format
    const timeRegex = /^([01]\d|2[0-3]):([0-5]\d)$/;
    if (!timeRegex.test(params.startTime)) {
      return err(new ValidationError(`Invalid start time format: ${params.startTime}`));
    }
    if (!timeRegex.test(params.endTime)) {
      return err(new ValidationError(`Invalid end time format: ${params.endTime}`));
    }

    // Validate days
    if (params.daysOfWeek.length === 0) {
      return err(new ValidationError('At least one day of week is required'));
    }

    // Check for conflicting schedules
    const existingResult = await this.scheduleRepository.getScheduleRules();
    if (existingResult.ok) {
      const conflict = this.findConflict(
        existingResult.value,
        params.startTime,
        params.endTime,
        params.daysOfWeek,
      );
      if (conflict) {
        return err(new ValidationError(`Conflicts with existing schedule: ${conflict.name}`));
      }
    }

    // Create the schedule rule
    const createResult = ScheduleRule.create({
      id: this.generateId(),
      name: params.name,
      startTime: params.startTime,
      endTime: params.endTime,
      daysOfWeek: params.daysOfWeek,
      action: params.action,
      isEnabled: params.isEnabled ?? true,
    });

    if (!createResult.ok) {
      return err(createResult.error);
    }

    const rule = createResult.value;

    // Save the rule
    const saveResult = await this.scheduleRepository.addScheduleRule(rule);
    if (!saveResult.ok) {
      return err(saveResult.error);
    }

    // Register the background task if enabled
    if (rule.isEnabled) {
      const registerResult = await this.scheduleRepository.registerBackgroundTask(rule);
      if (!registerResult.ok) {
        // Rule is saved, but background task failed
        // The rule will still work manually; background task can be retried
      }
    }

    return ok(saveResult.value);
  }

  /**
   * Find a conflicting schedule with overlapping times on the same days.
   */
  private findConflict(
    existingRules: ScheduleRule[],
    startTime: string,
    endTime: string,
    daysOfWeek: DayOfWeek[],
  ): ScheduleRule | null {
    for (const rule of existingRules) {
      if (!rule.isEnabled) continue;

      // Check for overlapping days
      const hasOverlappingDays = rule.daysOfWeek.some((day) => daysOfWeek.includes(day));
      if (!hasOverlappingDays) continue;

      // Check for overlapping times
      if (this.timesOverlap(rule.startTime, rule.endTime, startTime, endTime)) {
        return rule;
      }
    }
    return null;
  }

  /**
   * Check if two time ranges overlap.
   */
  private timesOverlap(start1: string, end1: string, start2: string, end2: string): boolean {
    // Simple overlap check: ranges overlap if one starts before the other ends
    return start1 < end2 && start2 < end1;
  }

  /**
   * Generate a unique ID for the schedule rule.
   */
  private generateId(): string {
    return `schedule_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
  }
}
