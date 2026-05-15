/**
 * Integration test for the schedule workflow:
 * Create schedule → verify background task registered → toggle schedule → verify update
 *
 * Tests the full flow from use case through repository to storage.
 */

import { CreateScheduleUseCase } from '@/domain/use-cases/CreateScheduleUseCase';
import { ScheduleRule } from '@/domain/entities/ScheduleRule';
import { ScheduleStorage } from '@/data/local/ScheduleStorage';
import { MmkvStorage } from '@/data/local/MmkvStorage';
import { ScheduleAction, DayOfWeek } from '@/domain/types/enums';
import { ok, err, Result, StorageError } from '@/domain/types/Result';
import {
  IScheduleRepository,
  AddScheduleRuleData,
} from '@/domain/repositories/IScheduleRepository';

/**
 * Integration mock for IScheduleRepository that uses real ScheduleStorage
 * but mocks the background task registration.
 */
class IntegrationScheduleRepository implements IScheduleRepository {
  private storage: ScheduleStorage;
  public backgroundTaskRegistrations: ScheduleRule[] = [];
  public backgroundTaskUnregistrations: string[] = [];

  constructor(storage: ScheduleStorage) {
    this.storage = storage;
  }

  async getScheduleRules(): Promise<Result<ScheduleRule[]>> {
    return ok(this.storage.getSchedules());
  }

  async getScheduleRule(id: string): Promise<Result<ScheduleRule | null>> {
    const rules = this.storage.getSchedules();
    const rule = rules.find((r) => r.id === id) ?? null;
    return ok(rule);
  }

  async addScheduleRule(rule: AddScheduleRuleData | ScheduleRule): Promise<Result<ScheduleRule>> {
    let newRule: ScheduleRule;
    if (rule instanceof ScheduleRule) {
      newRule = rule;
    } else {
      const createResult = ScheduleRule.create({
        id: `sched_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
        name: rule.name,
        startTime: rule.startTime,
        endTime: rule.endTime,
        daysOfWeek: rule.daysOfWeek,
        action: rule.action,
        isEnabled: rule.isEnabled ?? true,
      });
      if (!createResult.ok) return err(createResult.error);
      newRule = createResult.value;
    }

    this.storage.saveSchedule(newRule);
    return ok(newRule);
  }

  async updateScheduleRule(id: string, updates: any): Promise<Result<ScheduleRule>> {
    const rules = this.storage.getSchedules();
    const rule = rules.find((r) => r.id === id);
    if (!rule) return err(new StorageError('Not found'));
    
    const updated = ScheduleRule.reconstitute({
      ...rule,
      ...updates,
      id // preserve ID
    });
    this.storage.saveSchedule(updated);
    return ok(updated);
  }

  async removeScheduleRule(id: string): Promise<Result<void>> {
    this.storage.removeSchedule(id);
    return ok(undefined);
  }

  async getActiveSchedule(): Promise<Result<ScheduleRule | null>> {
    const rules = this.storage.getSchedules();
    const now = new Date();
    for (const rule of rules) {
      if (rule.isActiveAt(now)) {
        return ok(rule);
      }
    }
    return ok(null);
  }

  async toggleScheduleRule(id: string): Promise<Result<ScheduleRule>> {
    const rules = this.storage.getSchedules();
    const rule = rules.find((r) => r.id === id);
    if (!rule) return err(new StorageError('Not found'));
    const toggled = rule.withEnabled(!rule.isEnabled);
    this.storage.saveSchedule(toggled);
    return ok(toggled);
  }

  async getEnabledRules(): Promise<Result<ScheduleRule[]>> {
    return ok(this.storage.getSchedules().filter((r) => r.isEnabled));
  }

  async registerBackgroundTask(rule: ScheduleRule): Promise<Result<void>> {
    this.backgroundTaskRegistrations.push(rule);
    return ok(undefined);
  }

  async unregisterBackgroundTask(ruleId: string): Promise<Result<void>> {
    this.backgroundTaskUnregistrations.push(ruleId);
    return ok(undefined);
  }
}

describe('Schedule Workflow Integration', () => {
  let useCase: CreateScheduleUseCase;
  let repository: IntegrationScheduleRepository;
  let storage: ScheduleStorage;
  let mmkv: MmkvStorage;

  beforeEach(() => {
    mmkv = new MmkvStorage('test_sched_workflow');
    storage = new ScheduleStorage(mmkv);
    repository = new IntegrationScheduleRepository(storage);
    useCase = new CreateScheduleUseCase(repository as any);
  });

  // ── Create Schedule ──────────────────────────────────────────────────

  describe('creating a schedule', () => {
    it('should create a schedule and verify it is persisted', async () => {
      const result = await useCase.execute({
        name: 'Night Protection',
        startTime: '22:00',
        endTime: '07:00',
        daysOfWeek: [
          DayOfWeek.Monday,
          DayOfWeek.Tuesday,
          DayOfWeek.Wednesday,
          DayOfWeek.Thursday,
          DayOfWeek.Friday,
        ],
        action: ScheduleAction.Start,
      });

      expect(result.ok).toBe(true);
      
      if (result.ok) {
        // Verify the schedule is stored
        const rulesResult = await repository.getScheduleRules();
        expect(rulesResult.ok).toBe(true);
        if (rulesResult.ok) {
          expect(rulesResult.value).toHaveLength(1);
          expect(rulesResult.value[0]!.name).toBe('Night Protection');
        }
      }
    });

    it('should register background task for enabled schedule', async () => {
      await useCase.execute({
        name: 'Active Schedule',
        startTime: '09:00',
        endTime: '17:00',
        daysOfWeek: [DayOfWeek.Monday],
        action: ScheduleAction.Start,
        isEnabled: true,
      });

      expect(repository.backgroundTaskRegistrations).toHaveLength(1);
      expect(repository.backgroundTaskRegistrations[0]!.name).toBe('Active Schedule');
    });

    it('should not register background task for disabled schedule', async () => {
      await useCase.execute({
        name: 'Inactive Schedule',
        startTime: '09:00',
        endTime: '17:00',
        daysOfWeek: [DayOfWeek.Monday],
        action: ScheduleAction.Start,
        isEnabled: false,
      });

      expect(repository.backgroundTaskRegistrations).toHaveLength(0);
    });
  });

  // ── Toggle Schedule ──────────────────────────────────────────────────

  describe('toggling a schedule', () => {
    it('should toggle schedule enabled state', async () => {
      const createResult = await useCase.execute({
        name: 'Toggle Test',
        startTime: '09:00',
        endTime: '17:00',
        daysOfWeek: [DayOfWeek.Monday],
        action: ScheduleAction.Start,
        isEnabled: true,
      });
      
      if (createResult.ok) {
        const toggleResult = await repository.toggleScheduleRule(createResult.value.id);
        expect(toggleResult.ok).toBe(true);
        if (toggleResult.ok) {
          expect(toggleResult.value.isEnabled).toBe(false);
        }
      }
    });

    it('should persist the toggled state', async () => {
      const createResult = await useCase.execute({
        name: 'Persist Toggle',
        startTime: '09:00',
        endTime: '17:00',
        daysOfWeek: [DayOfWeek.Monday],
        action: ScheduleAction.Start,
        isEnabled: true,
      });
      
      if (createResult.ok) {
        await repository.toggleScheduleRule(createResult.value.id);

        // Re-read from storage
        const rules = storage.getSchedules();
        const toggledRule = rules.find((r) => r.id === createResult.value.id);
        expect(toggledRule).toBeDefined();
        expect(toggledRule!.isEnabled).toBe(false);
      }
    });

    it('should toggle back to enabled', async () => {
      const createResult = await useCase.execute({
        name: 'Double Toggle',
        startTime: '09:00',
        endTime: '17:00',
        daysOfWeek: [DayOfWeek.Monday],
        action: ScheduleAction.Start,
        isEnabled: true,
      });
      
      if (createResult.ok) {
        await repository.toggleScheduleRule(createResult.value.id); // → off
        const toggleBack = await repository.toggleScheduleRule(createResult.value.id); // → on

        expect(toggleBack.ok).toBe(true);
        if (toggleBack.ok) {
          expect(toggleBack.value.isEnabled).toBe(true);
        }
      }
    });
  });

  // ── Schedule Validation ──────────────────────────────────────────────

  describe('schedule validation', () => {
    it('should reject schedule with invalid time format', async () => {
      const result = await useCase.execute({
        name: 'Bad Time',
        startTime: '9:00',
        endTime: '17:00',
        daysOfWeek: [DayOfWeek.Monday],
        action: ScheduleAction.Start,
      });

      expect(result.ok).toBe(false);
    });

    it('should reject schedule with empty name', async () => {
      const result = await useCase.execute({
        name: '',
        startTime: '09:00',
        endTime: '17:00',
        daysOfWeek: [DayOfWeek.Monday],
        action: ScheduleAction.Start,
      });

      expect(result.ok).toBe(false);
    });

    it('should reject schedule with no days', async () => {
      const result = await useCase.execute({
        name: 'No Days',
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
    it('should detect overlapping schedules on same day', async () => {
      // Create first schedule
      await useCase.execute({
        name: 'Morning',
        startTime: '09:00',
        endTime: '12:00',
        daysOfWeek: [DayOfWeek.Monday],
        action: ScheduleAction.Start,
      });

      // Try to create overlapping schedule
      const result = await useCase.execute({
        name: 'Late Morning',
        startTime: '10:00',
        endTime: '14:00',
        daysOfWeek: [DayOfWeek.Monday],
        action: ScheduleAction.Start,
      });

      expect(result.ok).toBe(false);
    });

    it('should allow non-overlapping schedules on same day', async () => {
      await useCase.execute({
        name: 'Morning',
        startTime: '06:00',
        endTime: '08:00',
        daysOfWeek: [DayOfWeek.Monday],
        action: ScheduleAction.Start,
      });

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

  // ── Remove Schedule ──────────────────────────────────────────────────

  describe('removing a schedule', () => {
    it('should remove a schedule from storage', async () => {
      const createResult = await useCase.execute({
        name: 'To Remove',
        startTime: '09:00',
        endTime: '17:00',
        daysOfWeek: [DayOfWeek.Monday],
        action: ScheduleAction.Start,
      });
      
      if (createResult.ok) {
        await repository.removeScheduleRule(createResult.value.id);
        const rules = storage.getSchedules();
        expect(rules).toHaveLength(0);
      }
    });
  });

  // ── Get Enabled Rules ────────────────────────────────────────────────

  describe('getEnabledRules()', () => {
    it('should return only enabled schedules', async () => {
      await useCase.execute({
        name: 'Enabled',
        startTime: '09:00',
        endTime: '17:00',
        daysOfWeek: [DayOfWeek.Monday],
        action: ScheduleAction.Start,
        isEnabled: true,
      });
      await useCase.execute({
        name: 'Disabled',
        startTime: '09:00',
        endTime: '17:00',
        daysOfWeek: [DayOfWeek.Tuesday],
        action: ScheduleAction.Start,
        isEnabled: false,
      });

      const result = await repository.getEnabledRules();

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value).toHaveLength(1);
        expect(result.value[0]!.name).toBe('Enabled');
      }
    });
  });
});
