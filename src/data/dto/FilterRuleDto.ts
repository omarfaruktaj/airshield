import { FilterRule } from '@/domain/entities';
import { FilterRuleType } from '@/domain/types/enums';

/**
 * Storage/API representation of a FilterRule.
 * Uses the proper FilterRuleType enum for type safety.
 */
export interface FilterRuleDto {
  id: string;
  domain: string;
  type: FilterRuleType;
  source: string;
  createdAt: number; // ms timestamp
  isActive: boolean;
}

/**
 * Validate that a string is a valid FilterRuleType enum value.
 * Returns the validated FilterRuleType or throws an error.
 */
export function validateFilterRuleType(value: string): FilterRuleType {
  const validValues = Object.values(FilterRuleType) as string[];
  if (validValues.includes(value)) {
    return value as FilterRuleType;
  }
  throw new Error(`Invalid FilterRuleType: "${value}". Expected one of: ${validValues.join(', ')}`);
}

export function toDto(entity: FilterRule): FilterRuleDto {
  return {
    id: entity.id,
    domain: entity.domain,
    type: entity.type,
    source: entity.source,
    createdAt: entity.createdAt.getTime(),
    isActive: entity.isActive,
  };
}

export function toEntity(dto: FilterRuleDto): FilterRule {
  // Validate the type field before casting
  const validatedType = validateFilterRuleType(dto.type);
  return FilterRule.reconstitute({
    id: dto.id,
    domain: dto.domain,
    type: validatedType,
    source: dto.source,
    createdAt: new Date(dto.createdAt),
    isActive: dto.isActive,
  });
}

export function toDtoList(entities: FilterRule[]): FilterRuleDto[] {
  return entities.map(toDto);
}

export function toEntityList(dtos: FilterRuleDto[]): FilterRule[] {
  return dtos.map(toEntity);
}
