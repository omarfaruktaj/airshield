import { VpnStats, DomainStat, AppStat, BlockedRequest } from '@/domain/entities';

/**
 * DTO for VpnStats coming from the native module event data.
 * Native modules send plain objects; this maps them to domain entities.
 */
export interface VpnStatsDto {
  blockedCount: number;
  totalRequests: number;
  bytesSaved: number;
  activeConnections: number;
  blockedPerSecond: number;
  topBlockedDomains: DomainStat[];
  perAppBreakdown: AppStat[];
}

export interface BlockedRequestDto {
  id: string;
  domain: string;
  appBundleId: string;
  timestamp: number;
  ruleId: string;
  bytesSaved: number;
}

export function statsDtoToEntity(dto: VpnStatsDto): VpnStats {
  return VpnStats.reconstitute({
    blockedCount: dto.blockedCount ?? 0,
    totalRequests: dto.totalRequests ?? 0,
    bytesSaved: dto.bytesSaved ?? 0,
    activeConnections: dto.activeConnections ?? 0,
    blockedPerSecond: dto.blockedPerSecond ?? 0,
    topBlockedDomains: dto.topBlockedDomains ?? [],
    perAppBreakdown: dto.perAppBreakdown ?? [],
  });
}

export function blockedRequestDtoToEntity(dto: BlockedRequestDto): BlockedRequest {
  return BlockedRequest.reconstitute({
    id: dto.id,
    domain: dto.domain,
    appBundleId: dto.appBundleId,
    timestamp: new Date(dto.timestamp),
    ruleId: dto.ruleId,
    bytesSaved: dto.bytesSaved ?? 0,
  });
}

export function entityToStatsDto(entity: VpnStats): VpnStatsDto {
  return {
    blockedCount: entity.blockedCount,
    totalRequests: entity.totalRequests,
    bytesSaved: entity.bytesSaved,
    activeConnections: entity.activeConnections,
    blockedPerSecond: entity.blockedPerSecond,
    topBlockedDomains: [...entity.topBlockedDomains],
    perAppBreakdown: [...entity.perAppBreakdown],
  };
}
