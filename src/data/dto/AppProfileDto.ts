import { AppProfile } from '@/domain/entities';
import { FilterProfile } from '@/domain/types/enums';

/**
 * Validates that a value is a valid FilterProfile enum member.
 */
function isValidFilterProfile(value: string): value is FilterProfile {
  return Object.values(FilterProfile).includes(value as FilterProfile);
}

/**
 * DTO for AppProfile storage serialization.
 */
export interface AppProfileDto {
  bundleId: string;
  appName: string;
  icon: string;
  isWhitelisted: boolean;
  filterProfile: string;
}

export function toDto(entity: AppProfile): AppProfileDto {
  return {
    bundleId: entity.bundleId,
    appName: entity.appName,
    icon: entity.icon,
    isWhitelisted: entity.isWhitelisted,
    filterProfile: entity.filterProfile,
  };
}

export function toEntity(dto: AppProfileDto): AppProfile {
  // Validate enum value before casting; default to Default profile if invalid
  const profile = isValidFilterProfile(dto.filterProfile ?? 'default')
    ? ((dto.filterProfile ?? 'default') as FilterProfile)
    : FilterProfile.Default;
  return AppProfile.reconstitute({
    bundleId: dto.bundleId,
    appName: dto.appName,
    icon: dto.icon ?? '',
    isWhitelisted: dto.isWhitelisted ?? false,
    filterProfile: profile,
  });
}

export function toDtoList(entities: AppProfile[]): AppProfileDto[] {
  return entities.map(toDto);
}

export function toEntityList(dtos: AppProfileDto[]): AppProfile[] {
  return dtos.map(toEntity);
}
