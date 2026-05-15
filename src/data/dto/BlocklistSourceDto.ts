import { BlocklistSource } from '@/domain/entities';
import { BlocklistFormat, BlocklistCategory } from '@/domain/types/enums';

/**
 * Validates that a value is a valid BlocklistFormat enum member.
 */
function isValidBlocklistFormat(value: string): value is BlocklistFormat {
  return Object.values(BlocklistFormat).includes(value as BlocklistFormat);
}

/**
 * Validates that a value is a valid BlocklistCategory enum member.
 */
function isValidBlocklistCategory(value: string): value is BlocklistCategory {
  return Object.values(BlocklistCategory).includes(value as BlocklistCategory);
}

/**
 * DTO for BlocklistSource storage serialization.
 */
export interface BlocklistSourceDto {
  id: string;
  name: string;
  url: string;
  format: string;
  lastUpdated: number | null; // ms timestamp or null
  entryCount: number;
  isEnabled: boolean;
  category: string;
}

export function toDto(entity: BlocklistSource): BlocklistSourceDto {
  return {
    id: entity.id,
    name: entity.name,
    url: entity.url,
    format: entity.format,
    lastUpdated: entity.lastUpdated?.getTime() ?? null,
    entryCount: entity.entryCount,
    isEnabled: entity.isEnabled,
    category: entity.category,
  };
}

export function toEntity(dto: BlocklistSourceDto): BlocklistSource {
  // Validate enum values before casting; use safe defaults if invalid
  const format = isValidBlocklistFormat(dto.format) ? dto.format : BlocklistFormat.Domains;
  const category = isValidBlocklistCategory(dto.category ?? 'custom')
    ? ((dto.category ?? 'custom') as BlocklistCategory)
    : BlocklistCategory.Custom;
  return BlocklistSource.reconstitute({
    id: dto.id,
    name: dto.name,
    url: dto.url,
    format,
    lastUpdated: dto.lastUpdated ? new Date(dto.lastUpdated) : null,
    entryCount: dto.entryCount ?? 0,
    isEnabled: dto.isEnabled ?? true,
    category,
  });
}

export function toDtoList(entities: BlocklistSource[]): BlocklistSourceDto[] {
  return entities.map(toDto);
}

export function toEntityList(dtos: BlocklistSourceDto[]): BlocklistSource[] {
  return dtos.map(toEntity);
}
