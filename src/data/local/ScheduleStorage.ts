import { MmkvStorage } from './MmkvStorage';
import { ScheduleRule } from '@/domain/entities';
import { ScheduleAction, DayOfWeek } from '@/domain/types/enums';

const SCHEDULES_KEY = 'schedules';

/**
 * Validates that a value is a valid ScheduleAction enum member.
 */
function isValidScheduleAction(value: string): value is ScheduleAction {
  return Object.values(ScheduleAction).includes(value as ScheduleAction);
}

/**
 * Serialized format for ScheduleRule storage.
 */
interface ScheduleRuleDto {
  id: string;
  name: string;
  startTime: string;
  endTime: string;
  daysOfWeek: number[];
  isEnabled: boolean;
  action: string;
}

import { StorageIds } from '@/shared/constants/AppConstants';

/**
 * Persists schedule rules to MMKV.
 */
export class ScheduleStorage {
  private storage: MmkvStorage;

  constructor(storage?: MmkvStorage) {
    this.storage = storage ?? new MmkvStorage(StorageIds.SCHEDULES);
  }

  saveSchedule(rule: ScheduleRule): void {
    const rules = this.getSchedules();
    const idx = rules.findIndex((r) => r.id === rule.id);
    if (idx >= 0) {
      rules[idx] = rule;
    } else {
      rules.push(rule);
    }
    this.storage.setObject(SCHEDULES_KEY, rules.map(serializeSchedule));
  }

  getSchedules(): ScheduleRule[] {
    const dtos = this.storage.getObject<ScheduleRuleDto[]>(SCHEDULES_KEY) ?? [];
    return dtos.map(deserializeSchedule);
  }

  removeSchedule(id: string): void {
    const rules = this.getSchedules().filter((r) => r.id !== id);
    this.storage.setObject(SCHEDULES_KEY, rules.map(serializeSchedule));
  }

  clearAll(): void {
    this.storage.delete(SCHEDULES_KEY);
  }
}

// ── Serialization helpers ─────────────────────────────────

function serializeSchedule(rule: ScheduleRule): ScheduleRuleDto {
  return {
    id: rule.id,
    name: rule.name,
    startTime: rule.startTime,
    endTime: rule.endTime,
    daysOfWeek: [...rule.daysOfWeek],
    isEnabled: rule.isEnabled,
    action: rule.action,
  };
}

function deserializeSchedule(dto: ScheduleRuleDto): ScheduleRule {
  // Validate enum value before casting; default to Start if invalid
  const action = isValidScheduleAction(dto.action) ? dto.action : ScheduleAction.Start;
  return ScheduleRule.reconstitute({
    id: dto.id,
    name: dto.name,
    startTime: dto.startTime,
    endTime: dto.endTime,
    daysOfWeek: dto.daysOfWeek as DayOfWeek[],
    isEnabled: dto.isEnabled,
    action,
  });
}

/** Singleton */
export const scheduleStorage = new ScheduleStorage();
