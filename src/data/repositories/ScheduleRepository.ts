import { stringifyError } from '@/shared/helpers/ErrorUtils';
import { ok, err, Result, StorageError } from '@/domain/types/Result';
import { ScheduleAction, DayOfWeek } from '@/domain/types/enums';
import type { IScheduleRepository } from '@/domain/repositories';
import { ScheduleRule } from '@/domain/entities';
import { ScheduleStorage } from '@/data/local/ScheduleStorage';
import { logger } from '@/infrastructure/monitoring/Logger';

/**
 * Background task name prefix for schedule-based VPN start/stop.
 */
const BACKGROUND_TASK_PREFIX = 'airshield-schedule-';

/**
 * ScheduleRepository implementation using ScheduleStorage.
 * CRUD on schedule rules with background task registration support
 * using expo-task-manager and expo-background-fetch.
 */
export class ScheduleRepository implements IScheduleRepository {
  private storage: ScheduleStorage;

  constructor(storage?: ScheduleStorage) {
    this.storage = storage ?? new ScheduleStorage();
  }

  async getScheduleRules(): Promise<Result<ScheduleRule[]>> {
    try {
      return ok(this.storage.getSchedules());
    } catch (error) {
      return err(new StorageError(`Failed to get schedule rules: ${stringifyError(error)}`));
    }
  }

  async getScheduleRule(id: string): Promise<Result<ScheduleRule | null>> {
    try {
      const rules = this.storage.getSchedules();
      const found = rules.find((r) => r.id === id) ?? null;
      return ok(found);
    } catch (error) {
      return err(new StorageError(`Failed to get schedule rule: ${stringifyError(error)}`));
    }
  }

  async addScheduleRule(rule: Omit<ScheduleRule, 'id'>): Promise<Result<ScheduleRule>> {
    try {
      const ruleResult = ScheduleRule.create({
        id: `sr_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
        name: rule.name,
        startTime: rule.startTime,
        endTime: rule.endTime,
        daysOfWeek: [...rule.daysOfWeek] as DayOfWeek[],
        isEnabled: rule.isEnabled,
        action: rule.action,
      });
      if (!ruleResult.ok) {
        return err(new StorageError(`Failed to create schedule rule: ${ruleResult.error.message}`));
      }
      this.storage.saveSchedule(ruleResult.value);
      return ok(ruleResult.value);
    } catch (error) {
      return err(new StorageError(`Failed to add schedule rule: ${stringifyError(error)}`));
    }
  }

  async updateScheduleRule(
    id: string,
    updates: Partial<Omit<ScheduleRule, 'id'>>,
  ): Promise<Result<ScheduleRule>> {
    try {
      const rules = this.storage.getSchedules();
      const rule = rules.find((r) => r.id === id);
      if (!rule) {
        return err(new StorageError('Schedule rule not found'));
      }

      // Reconstruct with updates — ScheduleRule is immutable
      const updatedResult = ScheduleRule.create({
        id: rule.id,
        name: updates.name ?? rule.name,
        startTime: updates.startTime ?? rule.startTime,
        endTime: updates.endTime ?? rule.endTime,
        daysOfWeek: (updates.daysOfWeek ?? rule.daysOfWeek) as DayOfWeek[],
        isEnabled: updates.isEnabled ?? rule.isEnabled,
        action: updates.action ?? rule.action,
      });

      if (!updatedResult.ok) {
        return err(new StorageError(`Failed to update schedule rule: ${updatedResult.error.message}`));
      }

      this.storage.saveSchedule(updatedResult.value);
      return ok(updatedResult.value);
    } catch (error) {
      return err(new StorageError(`Failed to update schedule rule: ${stringifyError(error)}`));
    }
  }

  async removeScheduleRule(id: string): Promise<Result<void>> {
    try {
      this.storage.removeSchedule(id);
      return ok(undefined);
    } catch (error) {
      return err(new StorageError(`Failed to remove schedule rule: ${stringifyError(error)}`));
    }
  }

  async getActiveSchedule(): Promise<Result<ScheduleRule | null>> {
    try {
      const rules = this.storage.getSchedules();
      const now = new Date();
      const active = rules.find((r) => r.isActiveAt(now)) ?? null;
      return ok(active);
    } catch (error) {
      return err(new StorageError(`Failed to get active schedule: ${stringifyError(error)}`));
    }
  }

  async toggleScheduleRule(id: string): Promise<Result<ScheduleRule>> {
    try {
      const rules = this.storage.getSchedules();
      const rule = rules.find((r) => r.id === id);
      if (!rule) {
        return err(new StorageError('Schedule rule not found'));
      }

      const updated = rule.withEnabled(!rule.isEnabled);
      this.storage.saveSchedule(updated);
      return ok(updated);
    } catch (error) {
      return err(new StorageError(`Failed to toggle schedule rule: ${stringifyError(error)}`));
    }
  }

  async getEnabledRules(): Promise<Result<ScheduleRule[]>> {
    try {
      return ok(this.storage.getSchedules().filter((r) => r.isEnabled));
    } catch (error) {
      return err(new StorageError(`Failed to get enabled rules: ${stringifyError(error)}`));
    }
  }

  async registerBackgroundTask(_rule: ScheduleRule): Promise<Result<void>> {
    // Background task processing is now handled by a centralized global task
    // defined in BackgroundTasks.ts. This method remains for interface compliance.
    return ok(undefined);
  }

  async unregisterBackgroundTask(_ruleId: string): Promise<Result<void>> {
    // Background task processing is now handled by a centralized global task
    // defined in BackgroundTasks.ts. This method remains for interface compliance.
    return ok(undefined);
  }

}
