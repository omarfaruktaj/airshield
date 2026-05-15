import { ScheduleRule } from '@/domain/entities/ScheduleRule';
import { ScheduleAction, DayOfWeek } from '@/domain/types/enums';

describe('ScheduleRule Entity', () => {
  // ── Factory: create() ────────────────────────────────────────────────

  describe('create()', () => {
    it('should create a valid ScheduleRule with required fields', () => {
      const result = ScheduleRule.create({
        id: 'sched-1',
        name: 'Night Protection',
        startTime: '22:00',
        endTime: '07:00',
        daysOfWeek: [DayOfWeek.Monday, DayOfWeek.Tuesday],
        action: ScheduleAction.Start,
      });

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value.id).toBe('sched-1');
        expect(result.value.name).toBe('Night Protection');
        expect(result.value.startTime).toBe('22:00');
        expect(result.value.endTime).toBe('07:00');
        expect(result.value.daysOfWeek).toEqual([DayOfWeek.Monday, DayOfWeek.Tuesday]);
        expect(result.value.isEnabled).toBe(true); // default
        expect(result.value.action).toBe(ScheduleAction.Start);
      }
    });

    it('should create a ScheduleRule with isEnabled set to false', () => {
      const result = ScheduleRule.create({
        id: 'sched-2',
        name: 'Disabled Rule',
        startTime: '09:00',
        endTime: '17:00',
        daysOfWeek: [DayOfWeek.Wednesday],
        action: ScheduleAction.Stop,
        isEnabled: false,
      });

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value.isEnabled).toBe(false);
        expect(result.value.action).toBe(ScheduleAction.Stop);
      }
    });

    it('should trim name whitespace', () => {
      const result = ScheduleRule.create({
        id: 'sched-3',
        name: '  My Schedule  ',
        startTime: '10:00',
        endTime: '18:00',
        daysOfWeek: [DayOfWeek.Friday],
        action: ScheduleAction.Start,
      });

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value.name).toBe('My Schedule');
      }
    });

    it('should deduplicate days of week', () => {
      const result = ScheduleRule.create({
        id: 'sched-dup',
        name: 'Dup Days',
        startTime: '08:00',
        endTime: '20:00',
        daysOfWeek: [DayOfWeek.Monday, DayOfWeek.Monday, DayOfWeek.Tuesday],
        action: ScheduleAction.Start,
      });

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value.daysOfWeek).toEqual([DayOfWeek.Monday, DayOfWeek.Tuesday]);
      }
    });

    it('should fail when name is empty', () => {
      const result = ScheduleRule.create({
        id: 'sched-err',
        name: '',
        startTime: '09:00',
        endTime: '17:00',
        daysOfWeek: [DayOfWeek.Monday],
        action: ScheduleAction.Start,
      });

      expect(result.ok).toBe(false);
    });

    it('should fail when name is whitespace only', () => {
      const result = ScheduleRule.create({
        id: 'sched-err2',
        name: '   ',
        startTime: '09:00',
        endTime: '17:00',
        daysOfWeek: [DayOfWeek.Monday],
        action: ScheduleAction.Start,
      });

      expect(result.ok).toBe(false);
    });

    it('should fail with invalid start time format', () => {
      const result = ScheduleRule.create({
        id: 'sched-err3',
        name: 'Test',
        startTime: '9:00', // missing leading zero
        endTime: '17:00',
        daysOfWeek: [DayOfWeek.Monday],
        action: ScheduleAction.Start,
      });

      expect(result.ok).toBe(false);
    });

    it('should fail with invalid end time format', () => {
      const result = ScheduleRule.create({
        id: 'sched-err4',
        name: 'Test',
        startTime: '09:00',
        endTime: '25:00', // invalid hour
        daysOfWeek: [DayOfWeek.Monday],
        action: ScheduleAction.Start,
      });

      expect(result.ok).toBe(false);
    });

    it('should fail when no days of week provided', () => {
      const result = ScheduleRule.create({
        id: 'sched-err5',
        name: 'Test',
        startTime: '09:00',
        endTime: '17:00',
        daysOfWeek: [],
        action: ScheduleAction.Start,
      });

      expect(result.ok).toBe(false);
    });

    it('should accept midnight boundary times', () => {
      const result = ScheduleRule.create({
        id: 'sched-midnight',
        name: 'Midnight',
        startTime: '00:00',
        endTime: '23:59',
        daysOfWeek: [DayOfWeek.Sunday],
        action: ScheduleAction.Start,
      });

      expect(result.ok).toBe(true);
    });
  });

  // ── Factory: reconstitute() ─────────────────────────────────────────

  describe('reconstitute()', () => {
    it('should restore from persistence without validation', () => {
      const rule = ScheduleRule.reconstitute({
        id: 'r-1',
        name: 'Restored',
        startTime: '08:00',
        endTime: '18:00',
        daysOfWeek: [DayOfWeek.Monday],
        isEnabled: true,
        action: ScheduleAction.Start,
      });

      expect(rule.id).toBe('r-1');
      expect(rule.name).toBe('Restored');
    });
  });

  // ── Immutability ────────────────────────────────────────────────────

  describe('immutability', () => {
    it('should be frozen after creation', () => {
      const result = ScheduleRule.create({
        id: 'sched-imm',
        name: 'Test',
        startTime: '09:00',
        endTime: '17:00',
        daysOfWeek: [DayOfWeek.Monday],
        action: ScheduleAction.Start,
      });
      
      if (result.ok) {
        expect(Object.isFrozen(result.value)).toBe(true);
      }
    });
  });

  // ── withEnabled() ──────────────────────────────────────────────────

  describe('withEnabled()', () => {
    it('should return a new rule with toggled enabled state', () => {
      const result = ScheduleRule.create({
        id: 'sched-toggle',
        name: 'Test',
        startTime: '09:00',
        endTime: '17:00',
        daysOfWeek: [DayOfWeek.Monday],
        action: ScheduleAction.Start,
        isEnabled: true,
      });
      
      if (result.ok) {
        const toggled = result.value.withEnabled(false);
        expect(result.value.isEnabled).toBe(true);
        expect(toggled.isEnabled).toBe(false);
        expect(toggled.id).toBe(result.value.id);
      }
    });
  });

  // ── isActiveAt() ───────────────────────────────────────────────────

  describe('isActiveAt()', () => {
    it('should return false when rule is disabled', () => {
      const result = ScheduleRule.create({
        id: 'sched-inactive',
        name: 'Test',
        startTime: '00:00',
        endTime: '23:59',
        daysOfWeek: [
          DayOfWeek.Monday,
          DayOfWeek.Tuesday,
          DayOfWeek.Wednesday,
          DayOfWeek.Thursday,
          DayOfWeek.Friday,
          DayOfWeek.Saturday,
          DayOfWeek.Sunday,
        ],
        action: ScheduleAction.Start,
        isEnabled: false,
      });
      

      if (result.ok) {
        expect(result.value.isActiveAt()).toBe(false);
      }
    });

    it('should return false when current day is not in schedule', () => {
      // Create a schedule for Monday only
      const result = ScheduleRule.create({
        id: 'sched-day',
        name: 'Monday Only',
        startTime: '00:00',
        endTime: '23:59',
        daysOfWeek: [DayOfWeek.Monday],
        action: ScheduleAction.Start,
      });
      

      if (result.ok) {
        // Create a date that's a Tuesday
        const tuesday = new Date(2024, 0, 2); // Jan 2, 2024 is a Tuesday
        expect(result.value.isActiveAt(tuesday)).toBe(false);
      }
    });

    it('should return true when current time is within range and day matches', () => {
      const result = ScheduleRule.create({
        id: 'sched-active',
        name: 'All Day',
        startTime: '00:00',
        endTime: '23:59',
        daysOfWeek: [
          DayOfWeek.Monday,
          DayOfWeek.Tuesday,
          DayOfWeek.Wednesday,
          DayOfWeek.Thursday,
          DayOfWeek.Friday,
          DayOfWeek.Saturday,
          DayOfWeek.Sunday,
        ],
        action: ScheduleAction.Start,
      });
      

      if (result.ok) {
        expect(result.value.isActiveAt(new Date())).toBe(true);
      }
    });
  });

  // ── Computed Getters ────────────────────────────────────────────────

  describe('spansOvernight', () => {
    it('should be true when end time is before start time', () => {
      const rule = ScheduleRule.reconstitute({
        id: 'overnight',
        name: 'Night',
        startTime: '22:00',
        endTime: '06:00',
        daysOfWeek: [DayOfWeek.Monday],
        isEnabled: true,
        action: ScheduleAction.Start,
      });

      expect(rule.spansOvernight).toBe(true);
    });

    it('should be false when end time is after start time', () => {
      const rule = ScheduleRule.reconstitute({
        id: 'daytime',
        name: 'Day',
        startTime: '09:00',
        endTime: '17:00',
        daysOfWeek: [DayOfWeek.Monday],
        isEnabled: true,
        action: ScheduleAction.Start,
      });

      expect(rule.spansOvernight).toBe(false);
    });
  });

  describe('daysLabel', () => {
    it('should return human-readable day labels', () => {
      const rule = ScheduleRule.reconstitute({
        id: 'days',
        name: 'Weekdays',
        startTime: '09:00',
        endTime: '17:00',
        daysOfWeek: [DayOfWeek.Monday, DayOfWeek.Wednesday, DayOfWeek.Friday],
        isEnabled: true,
        action: ScheduleAction.Start,
      });

      expect(rule.daysLabel).toBe('Mon, Wed, Fri');
    });
  });
});
