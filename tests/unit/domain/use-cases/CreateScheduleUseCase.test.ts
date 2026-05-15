import { CreateScheduleUseCase } from '@/domain/use-cases/CreateScheduleUseCase';
import { ScheduleRule } from '@/domain/entities/ScheduleRule';
import { ScheduleAction, DayOfWeek } from '@/domain/types/enums';
import { ok, err, StorageError } from '@/domain/types/Result';
import {
  IScheduleRepository,
  AddScheduleRuleData,
} from '@/domain/repositories/IScheduleRepository';
import { Result } from '@/domain/types/Result';

/**
 * Mock implementation of IScheduleRepository for CreateScheduleUseCase tests.
 */
class MockScheduleRepository implements IScheduleRepository {
  private _rules: ScheduleRule[] = [];
  private _saveShouldFail = false;
  private _registerShouldFail = false;

  public registerBackgroundTaskCalls: ScheduleRule[] = [];

  setRules(rules: ScheduleRule[]): void {
    this._rules = rules;
  }

  setSaveShouldFail(value: boolean): void {
    this._saveShouldFail = value;
  }

  setRegisterShouldFail(value: boolean): void {
    this._registerShouldFail = value;
  }

  async getScheduleRules(): Promise<Result<ScheduleRule[]>> {
    return ok([...this._rules]);
  }

  async getScheduleRule(id: string): Promise<Result<ScheduleRule | null>> {
    const rule = this._rules.find((r) => r.id === id) ?? null;
    return ok(rule);
  }

  async addScheduleRule(rule: AddScheduleRuleData | ScheduleRule): Promise<Result<ScheduleRule>> {
    if (this._saveShouldFail) {
      return err(new StorageError('Failed to save schedule'));
    }

    // Accept both ScheduleRule entity and AddScheduleRuleData
    let newRule: ScheduleRule;
    if (rule instanceof ScheduleRule) {
      newRule = rule;
    } else {
      const createResult = ScheduleRule.create({
        id: `sched_${Date.now()}`,
        name: rule.name,
        startTime: rule.startTime,
        endTime: rule.endTime,
        daysOfWeek: rule.daysOfWeek,
        action: rule.action,
        isEnabled: rule.isEnabled,
      });
      if (!createResult.ok) return err(createResult.error);
      newRule = createResult.value;
    }

    this._rules.push(newRule);
    return ok(newRule);
  }

  async updateScheduleRule(id: string, updates: any): Promise<Result<ScheduleRule>> {
    const idx = this._rules.findIndex((r) => r.id === id);
    if (idx < 0) return err(new StorageError('Not found'));
    return ok(this._rules[idx]!);
  }

  async removeScheduleRule(id: string): Promise<Result<void>> {
    this._rules = this._rules.filter((r) => r.id !== id);
    return ok(undefined);
  }

  async getActiveSchedule(): Promise<Result<ScheduleRule | null>> {
    return ok(null);
  }

  async toggleScheduleRule(id: string): Promise<Result<ScheduleRule>> {
    const rule = this._rules.find((r) => r.id === id);
    if (!rule) return err(new StorageError('Not found'));
    const toggled = rule.withEnabled(!rule.isEnabled);
    return ok(toggled);
  }

  async getEnabledRules(): Promise<Result<ScheduleRule[]>> {
    return ok(this._rules.filter((r) => r.isEnabled));
  }

  async registerBackgroundTask(rule: ScheduleRule): Promise<Result<void>> {
    this.registerBackgroundTaskCalls.push(rule);
    if (this._registerShouldFail) {
      return err(new StorageError('Background task registration failed'));
    }
    return ok(undefined);
  }

  async unregisterBackgroundTask(ruleId: string): Promise<Result<void>> {
    return ok(undefined);
  }
}

describe('CreateScheduleUseCase', () => {
  let useCase: CreateScheduleUseCase;
  let mockRepo: MockScheduleRepository;

  beforeEach(() => {
    mockRepo = new MockScheduleRepository();
    useCase = new CreateScheduleUseCase(mockRepo as any);
  });

  // ── Happy Path ───────────────────────────────────────────────────────

  describe('successful schedule creation', () => {
    it('should create and save a schedule rule', async () => {
      const result = await useCase.execute({
        name: 'Night Protection',
        startTime: '22:00',
        endTime: '07:00',
        daysOfWeek: [DayOfWeek.Monday, DayOfWeek.Tuesday, DayOfWeek.Wednesday],
        action: ScheduleAction.Start,
      });

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value.name).toBe('Night Protection');
        expect(result.value.startTime).toBe('22:00');
        expect(result.value.endTime).toBe('07:00');
        expect(result.value.isEnabled).toBe(true);
      }
    });

    it('should register background task when schedule is enabled', async () => {
      await useCase.execute({
        name: 'Active Schedule',
        startTime: '09:00',
        endTime: '17:00',
        daysOfWeek: [DayOfWeek.Friday],
        action: ScheduleAction.Start,
        isEnabled: true,
      });

      expect(mockRepo.registerBackgroundTaskCalls).toHaveLength(1);
    });

    it('should not register background task when schedule is disabled', async () => {
      await useCase.execute({
        name: 'Inactive Schedule',
        startTime: '09:00',
        endTime: '17:00',
        daysOfWeek: [DayOfWeek.Friday],
        action: ScheduleAction.Start,
        isEnabled: false,
      });

      expect(mockRepo.registerBackgroundTaskCalls).toHaveLength(0);
    });

    it('should still return the saved rule even if background task fails', async () => {
      mockRepo.setRegisterShouldFail(true);

      const result = await useCase.execute({
        name: 'Resilient Schedule',
        startTime: '09:00',
        endTime: '17:00',
        daysOfWeek: [DayOfWeek.Monday],
        action: ScheduleAction.Start,
        isEnabled: true,
      });

      // Should still succeed even though background task failed
      expect(result.ok).toBe(true);
    });
  });

  // ── Validation ───────────────────────────────────────────────────────

  describe('validation', () => {
    it('should fail when name is empty', async () => {
      const result = await useCase.execute({
        name: '',
        startTime: '09:00',
        endTime: '17:00',
        daysOfWeek: [DayOfWeek.Monday],
        action: ScheduleAction.Start,
      });

      expect(result.ok).toBe(false);
    });

    it('should fail when start time format is invalid', async () => {
      const result = await useCase.execute({
        name: 'Test',
        startTime: '9:00',
        endTime: '17:00',
        daysOfWeek: [DayOfWeek.Monday],
        action: ScheduleAction.Start,
      });

      expect(result.ok).toBe(false);
    });

    it('should fail when end time format is invalid', async () => {
      const result = await useCase.execute({
        name: 'Test',
        startTime: '09:00',
        endTime: '25:00',
        daysOfWeek: [DayOfWeek.Monday],
        action: ScheduleAction.Start,
      });

      expect(result.ok).toBe(false);
    });

    it('should fail when no days of week provided', async () => {
      const result = await useCase.execute({
        name: 'Test',
        startTime: '09:00',
        endTime: '17:00',
        daysOfWeek: [],
        action: ScheduleAction.Start,
      });

      expect(result.ok).toBe(false);
    });
  });

  // ── Conflict Detection ───────────────────────────────────────────────

  describe('conflict detection', () => {
    it('should fail when conflicting schedule exists', async () => {
      // Pre-seed a conflicting schedule
      const existingResult = ScheduleRule.create({
        id: 'existing-1',
        name: 'Existing',
        startTime: '09:00',
        endTime: '17:00',
        daysOfWeek: [DayOfWeek.Monday],
        action: ScheduleAction.Start,
        isEnabled: true,
      });
      if (existingResult.ok) {
        mockRepo.setRules([existingResult.value]);
      }

      const result = await useCase.execute({
        name: 'Conflicting',
        startTime: '10:00',
        endTime: '16:00',
        daysOfWeek: [DayOfWeek.Monday],
        action: ScheduleAction.Start,
      });

      expect(result.ok).toBe(false);
    });

    it('should not detect conflict with disabled schedule', async () => {
      // Pre-seed a disabled schedule
      const existingResult = ScheduleRule.create({
        id: 'disabled-1',
        name: 'Disabled',
        startTime: '09:00',
        endTime: '17:00',
        daysOfWeek: [DayOfWeek.Monday],
        action: ScheduleAction.Start,
        isEnabled: false,
      });
      if (existingResult.ok) {
        mockRepo.setRules([existingResult.value]);
      }

      const result = await useCase.execute({
        name: 'New Schedule',
        startTime: '10:00',
        endTime: '16:00',
        daysOfWeek: [DayOfWeek.Monday],
        action: ScheduleAction.Start,
      });

      expect(result.ok).toBe(true);
    });

    it('should not detect conflict on different days', async () => {
      const existingResult = ScheduleRule.create({
        id: 'tuesday-1',
        name: 'Tuesday Schedule',
        startTime: '09:00',
        endTime: '17:00',
        daysOfWeek: [DayOfWeek.Tuesday],
        action: ScheduleAction.Start,
        isEnabled: true,
      });
      if (existingResult.ok) {
        mockRepo.setRules([existingResult.value]);
      }

      const result = await useCase.execute({
        name: 'Monday Schedule',
        startTime: '09:00',
        endTime: '17:00',
        daysOfWeek: [DayOfWeek.Monday],
        action: ScheduleAction.Start,
      });

      expect(result.ok).toBe(true);
    });

    it('should not detect conflict when times do not overlap', async () => {
      const existingResult = ScheduleRule.create({
        id: 'morning-1',
        name: 'Morning',
        startTime: '06:00',
        endTime: '08:00',
        daysOfWeek: [DayOfWeek.Monday],
        action: ScheduleAction.Start,
        isEnabled: true,
      });
      if (existingResult.ok) {
        mockRepo.setRules([existingResult.value]);
      }

      const result = await useCase.execute({
        name: 'Afternoon',
        startTime: '12:00',
        endTime: '18:00',
        daysOfWeek: [DayOfWeek.Monday],
        action: ScheduleAction.Start,
      });

      expect(result.ok).toBe(true);
    });
  });

  // ── Save Failure ─────────────────────────────────────────────────────

  describe('save failure', () => {
    it('should return error when repository save fails', async () => {
      mockRepo.setSaveShouldFail(true);

      const result = await useCase.execute({
        name: 'Test',
        startTime: '09:00',
        endTime: '17:00',
        daysOfWeek: [DayOfWeek.Monday],
        action: ScheduleAction.Start,
      });

      expect(result.ok).toBe(false);
    });
  });
});
