import { VpnStats, VpnConfig, BlockedRequest } from '@/domain/entities';
import { VpnState } from '@/domain/types/enums';
import { Result } from '@/domain/types/Result';

/**
 * Callback type for VPN state change listeners.
 */
export type VpnStateListener = (state: VpnState) => void;

/**
 * Callback type for VPN stats update listeners.
 */
export type VpnStatsListener = (stats: VpnStats) => void;

/**
 * Callback type for individual blocked request listeners.
 */
export type BlockedRequestListener = (request: BlockedRequest) => void;

/**
 * Repository interface for VPN lifecycle management.
 * Implementations handle platform-specific VPN tunnel operations.
 */
export interface IVpnRepository {
  /**
   * Start the local VPN tunnel with the given configuration.
   * May prompt the user for VPN permission on first call.
   */
  startVpn(config: VpnConfig): Promise<Result<void>>;

  /**
   * Stop the currently running VPN tunnel.
   */
  stopVpn(): Promise<Result<void>>;

  /**
   * Get current VPN statistics snapshot.
   */
  getStats(): Promise<Result<VpnStats>>;

  /**
   * Check if the VPN is currently active.
   */
  isActive(): Promise<boolean>;

  /**
   * Get the current VPN connection state.
   */
  getState(): Promise<VpnState>;

  /**
   * Register a listener for VPN state changes.
   * Returns an unsubscribe function.
   */
  addStateListener(listener: VpnStateListener): () => void;

  /**
   * Register a listener for real-time stats updates.
   * Returns an unsubscribe function.
   */
  addStatsListener(listener: VpnStatsListener): () => void;

  /**
   * Register a listener for individual blocked request events.
   * Returns an unsubscribe function.
   */
  addBlockedRequestListener(listener: BlockedRequestListener): () => void;

  /**
   * Update the VPN configuration without restarting.
   * Some changes may require a restart (returns needsRestart: true).
   */
  updateConfig(config: VpnConfig): Promise<Result<{ needsRestart: boolean }>>;

  /**
   * Request VPN permission from the OS.
   * Returns true if permission was granted.
   */
  requestPermission(): Promise<Result<boolean>>;
}
