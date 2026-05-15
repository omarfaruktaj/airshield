import { ScheduleStorage } from '@/data/local/ScheduleStorage';
import { MmkvStorage } from '@/data/local/MmkvStorage';
import { ScheduleRule } from '@/domain/entities/ScheduleRule';
import { ScheduleAction, DayOfWeek } from '@/domain/types/enums';

describe('ScheduleStorage', () => {
  let storage: ScheduleStorage;
  let mmkv: MmkvStorage;

  beforeEach(() => {
    mmkv = new MmkvStorage('test_schedules');
    storage = new ScheduleStorage(mmkv);
  });

  // ── Save & Get ───────────────────────────────────────────────────────

  describe('saveSchedule() / getSchedules()', () => {
    it('should save and retrieve a schedule rule', () => {
      const ruleResult = ScheduleRule.create({
        id: 'sched-1',
        name: 'Night Protection',
        startTime: '22:00',
        endTime: '07:00',
        daysOfWeek: [DayOfWeek.Monday, DayOfWeek.Tuesday],
        action: ScheduleAction.Start,
      });
      
      if (ruleResult.ok) {
        storage.saveSchedule(ruleResult.value);

        const rules = storage.getSchedules();
        expect(rules).toHaveLength(1);
        expect(rules[0]!.name).toBe('Night Protection');
        expect(rules[0]!.startTime).toBe('22:00');
        expect(rules[0]!.endTime).toBe('07:00');
        expect(rules[0]!.action).toBe(ScheduleAction.Start);
      }
    });

    it('should return empty array when no schedules stored', () => {
      expect(storage.getSchedules()).toEqual([]);
    });

    it('should update existing schedule with same ID', () => {
      const rule1Result = ScheduleRule.create({
        id: 'sched-1',
        name: 'Original',
        startTime: '09:00',
        endTime: '17:00',
        daysOfWeek: [DayOfWeek.Monday],
        action: ScheduleAction.Start,
      });
      const rule2Result = ScheduleRule.create({
        id: 'sched-1',
        name: 'Updated',
        startTime: '10:00',
        endTime: '18:00',
        daysOfWeek: [DayOfWeek.Monday, DayOfWeek.Tuesday],
        action: ScheduleAction.Stop,
      });
      
      if (rule1Result.ok && rule2Result.ok) {
        storage.saveSchedule(rule1Result.value);
        storage.saveSchedule(rule2Result.value);

        const rules = storage.getSchedules();
        expect(rules).toHaveLength(1);
        expect(rules[0]!.name).toBe('Updated');
        expect(rules[0]!.startTime).toBe('10:00');
      }
    });

    it('should preserve daysOfWeek array', () => {
      const ruleResult = ScheduleRule.create({
        id: 'sched-days',
        name: 'Multi Day',
        startTime: '09:00',
        endTime: '17:00',
        daysOfWeek: [DayOfWeek.Monday, DayOfWeek.Wednesday, DayOfWeek.Friday],
        action: ScheduleAction.Start,
      });
      
      if (ruleResult.ok) {
        storage.saveSchedule(ruleResult.value);

        const saved = storage.getSchedules()[0]!;
        expect(saved.daysOfWeek).toEqual([DayOfWeek.Monday, DayOfWeek.Wednesday, DayOfWeek.Friday]);
      }
    });

    it('should preserve isEnabled state', () => {
      const ruleResult = ScheduleRule.create({
        id: 'sched-disabled',
        name: 'Disabled',
        startTime: '09:00',
        endTime: '17:00',
        daysOfWeek: [DayOfWeek.Monday],
        action: ScheduleAction.Start,
        isEnabled: false,
      });
      
      if (ruleResult.ok) {
        storage.saveSchedule(ruleResult.value);

        const saved = storage.getSchedules()[0]!;
        expect(saved.isEnabled).toBe(false);
      }
    });
  });

  // ── Remove ───────────────────────────────────────────────────────────

  describe('removeSchedule()', () => {
    it('should remove a schedule by ID', () => {
      const ruleResult = ScheduleRule.create({
        id: 'sched-rm',
        name: 'To Remove',
        startTime: '09:00',
        endTime: '17:00',
        daysOfWeek: [DayOfWeek.Monday],
        action: ScheduleAction.Start,
      });
      
      if (ruleResult.ok) {
        storage.saveSchedule(ruleResult.value);
        storage.removeSchedule('sched-rm');

        expect(storage.getSchedules()).toEqual([]);
      }
    });

    it('should not throw when removing non-existent ID', () => {
      expect(() => storage.removeSchedule('nonexistent')).not.toThrow();
    });
  });

  // ── Multiple Schedules ───────────────────────────────────────────────

  describe('multiple schedules', () => {
    it('should store and retrieve multiple schedules', () => {
      const rule1Result = ScheduleRule.create({
        id: 'sched-a',
        name: 'Schedule A',
        startTime: '09:00',
        endTime: '17:00',
        daysOfWeek: [DayOfWeek.Monday],
        action: ScheduleAction.Start,
      });
      const rule2Result = ScheduleRule.create({
        id: 'sched-b',
        name: 'Schedule B',
        startTime: '22:00',
        endTime: '06:00',
        daysOfWeek: [DayOfWeek.Friday],
        action: ScheduleAction.Stop,
      });
      
      if (rule1Result.ok && rule2Result.ok) {
        storage.saveSchedule(rule1Result.value);
        storage.saveSchedule(rule2Result.value);

        const rules = storage.getSchedules();
        expect(rules).toHaveLength(2);
      }
    });
  });

  // ── Clear All ────────────────────────────────────────────────────────

  describe('clearAll()', () => {
    it('should remove all schedules', () => {
      const ruleResult = ScheduleRule.create({
        id: 'sched-clear',
        name: 'To Clear',
        startTime: '09:00',
        endTime: '17:00',
        daysOfWeek: [DayOfWeek.Monday],
        action: ScheduleAction.Start,
      });
      
      if (ruleResult.ok) {
        storage.saveSchedule(ruleResult.value);
        storage.clearAll();

        expect(storage.getSchedules()).toEqual([]);
      }
    });
  });
});
