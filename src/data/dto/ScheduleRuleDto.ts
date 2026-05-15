import { ScheduleRule } from '@/domain/entities';
import { ScheduleAction, DayOfWeek } from '@/domain/types/enums';

/**
 * Validates that a value is a valid ScheduleAction enum member.
 */
function isValidScheduleAction(value: string): value is ScheduleAction {
  return Object.values(ScheduleAction).includes(value as ScheduleAction);
}

/**
 * DTO for ScheduleRule storage serialization.
 */
export interface ScheduleRuleDto {
  id: string;
  name: string;
  startTime: string;
  endTime: string;
  daysOfWeek: number[];
  isEnabled: boolean;
  action: string;
}

export function toDto(entity: ScheduleRule): ScheduleRuleDto {
  return {
    id: entity.id,
    name: entity.name,
    startTime: entity.startTime,
    endTime: entity.endTime,
    daysOfWeek: [...entity.daysOfWeek],
    isEnabled: entity.isEnabled,
    action: entity.action,
  };
}

export function toEntity(dto: ScheduleRuleDto): ScheduleRule {
  // Validate enum value before casting; default to Start if invalid
  const action = isValidScheduleAction(dto.action) ? dto.action : ScheduleAction.Start;
  return ScheduleRule.reconstitute({
    id: dto.id,
    name: dto.name,
    startTime: dto.startTime,
    endTime: dto.endTime,
    daysOfWeek: dto.daysOfWeek as DayOfWeek[],
    isEnabled: dto.isEnabled ?? true,
    action,
  });
}

export function toDtoList(entities: ScheduleRule[]): ScheduleRuleDto[] {
  return entities.map(toDto);
}

export function toEntityList(dtos: ScheduleRuleDto[]): ScheduleRule[] {
  return dtos.map(toEntity);
}
