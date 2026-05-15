import { ScheduleAction, DayOfWeek } from '@/domain/types/enums';
import { Result, ok, err, ValidationError } from '@/domain/types/Result';

/**
 * Entity representing a scheduled VPN protection rule.
 * Allows users to automate VPN start/stop on specific days and times.
 */
export class ScheduleRule {
  public readonly id: string;
  public readonly name: string;
  public readonly startTime: string; // HH:mm format
  public readonly endTime: string; // HH:mm format
  public readonly daysOfWeek: readonly DayOfWeek[];
  public readonly isEnabled: boolean;
  public readonly action: ScheduleAction;

  private constructor(props: {
    id: string;
    name: string;
    startTime: string;
    endTime: string;
    daysOfWeek: readonly DayOfWeek[];
    isEnabled: boolean;
    action: ScheduleAction;
  }) {
    this.id = props.id;
    this.name = props.name;
    this.startTime = props.startTime;
    this.endTime = props.endTime;
    this.daysOfWeek = Object.freeze([...props.daysOfWeek]);
    this.isEnabled = props.isEnabled;
    this.action = props.action;
    Object.freeze(this);
  }

  /**
   * Factory method to create a new ScheduleRule.
   * Returns Result<T> so callers can handle validation errors without try/catch.
   */
  public static create(props: {
    id: string;
    name: string;
    startTime: string;
    endTime: string;
    daysOfWeek: readonly DayOfWeek[];
    isEnabled?: boolean;
    action: ScheduleAction;
  }): Result<ScheduleRule> {
    if (!props.name.trim()) {
      return err(new ValidationError('ScheduleRule name cannot be empty'));
    }

    if (!ScheduleRule.isValidTime(props.startTime)) {
      return err(
        new ValidationError(`Invalid start time format: ${props.startTime}. Expected HH:mm`),
      );
    }

    if (!ScheduleRule.isValidTime(props.endTime)) {
      return err(new ValidationError(`Invalid end time format: ${props.endTime}. Expected HH:mm`));
    }

    if (props.daysOfWeek.length === 0) {
      return err(new ValidationError('ScheduleRule must have at least one day of week'));
    }

    const uniqueDays = Array.from(new Set(props.daysOfWeek));

    return ok(
      new ScheduleRule({
        id: props.id,
        name: props.name.trim(),
        startTime: props.startTime,
        endTime: props.endTime,
        daysOfWeek: uniqueDays,
        isEnabled: props.isEnabled ?? true,
        action: props.action,
      }),
    );
  }

  /**
   * Reconstitute a ScheduleRule from persistence.
   */
  public static reconstitute(props: {
    id: string;
    name: string;
    startTime: string;
    endTime: string;
    daysOfWeek: readonly DayOfWeek[];
    isEnabled: boolean;
    action: ScheduleAction;
  }): ScheduleRule {
    return new ScheduleRule(props);
  }

  /**
   * Create a new rule with toggled enabled state.
   */
  public withEnabled(isEnabled: boolean): ScheduleRule {
    return new ScheduleRule({
      id: this.id,
      name: this.name,
      startTime: this.startTime,
      endTime: this.endTime,
      daysOfWeek: this.daysOfWeek,
      isEnabled,
      action: this.action,
    });
  }

  /**
   * Check if this schedule should be active at the given time.
   */
  public isActiveAt(date: Date = new Date()): boolean {
    if (!this.isEnabled) return false;

    const dayOfWeek = date.getDay() as DayOfWeek;
    if (!this.daysOfWeek.includes(dayOfWeek)) return false;

    const currentTime = ScheduleRule.formatTimeFromDate(date);
    return currentTime >= this.startTime && currentTime <= this.endTime;
  }

  /**
   * Whether this schedule spans overnight (end time < start time).
   */
  public get spansOvernight(): boolean {
    return this.endTime < this.startTime;
  }

  /**
   * Get human-readable days string.
   */
  public get daysLabel(): string {
    const dayNames: Record<number, string> = {
      [DayOfWeek.Sunday]: 'Sun',
      [DayOfWeek.Monday]: 'Mon',
      [DayOfWeek.Tuesday]: 'Tue',
      [DayOfWeek.Wednesday]: 'Wed',
      [DayOfWeek.Thursday]: 'Thu',
      [DayOfWeek.Friday]: 'Fri',
      [DayOfWeek.Saturday]: 'Sat',
    };
    const sorted = [...this.daysOfWeek].sort((a, b) => {
      const order = [1, 2, 3, 4, 5, 6, 0]; // Mon-Sun
      return order.indexOf(a) - order.indexOf(b);
    });
    return sorted.map((d) => dayNames[d]).join(', ');
  }

  /**
   * Validate HH:mm time format.
   */
  private static isValidTime(time: string): boolean {
    const regex = /^([01]\d|2[0-3]):([0-5]\d)$/;
    return regex.test(time);
  }

  /**
   * Format a Date to HH:mm string.
   */
  private static formatTimeFromDate(date: Date): string {
    const hours = date.getHours().toString().padStart(2, '0');
    const minutes = date.getMinutes().toString().padStart(2, '0');
    return `${hours}:${minutes}`;
  }
}
