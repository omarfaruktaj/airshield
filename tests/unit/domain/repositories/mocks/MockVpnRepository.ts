import {
  IVpnRepository,
  VpnStateListener,
  VpnStatsListener,
  BlockedRequestListener,
} from '@/domain/repositories/IVpnRepository';
import { VpnStats } from '@/domain/entities/VpnStats';
import { VpnConfig } from '@/domain/entities/VpnConfig';
import { BlockedRequest } from '@/domain/entities/BlockedRequest';
import { VpnState } from '@/domain/types/enums';
import { Result, ok, err, PermissionError, DomainError } from '@/domain/types/Result';

/**
 * Mock implementation of IVpnRepository for testing.
 * All behaviors are configurable via property setters and call tracking.
 */
export class MockVpnRepository implements IVpnRepository {
  // ── Configurable State ──────────────────────────────────────────────

  private _isActive = false;
  private _vpnState: VpnState = VpnState.Disconnected;
  private _permissionGranted = true;
  private _startVpnShouldFail = false;
  private _stateListeners: VpnStateListener[] = [];
  private _statsListeners: VpnStatsListener[] = [];
  private _blockedRequestListeners: BlockedRequestListener[] = [];

  // ── Call Tracking ───────────────────────────────────────────────────

  public startVpnCalls: VpnConfig[] = [];
  public stopVpnCalls = 0;
  public requestPermissionCalls = 0;
  public updateConfigCalls: VpnConfig[] = [];

  // ── Configuration Helpers ───────────────────────────────────────────

  /** Set whether the VPN is currently active. */
  setActive(value: boolean): void {
    this._isActive = value;
    this._vpnState = value ? VpnState.Connected : VpnState.Disconnected;
  }

  /** Set whether VPN permission will be granted. */
  setPermissionGranted(value: boolean): void {
    this._permissionGranted = value;
  }

  /** Make startVpn() return an error on next call. */
  setStartVpnShouldFail(value: boolean): void {
    this._startVpnShouldFail = value;
  }

  /** Simulate a state change event to all listeners. */
  simulateStateChange(state: VpnState): void {
    this._vpnState = state;
    for (const listener of this._stateListeners) {
      listener(state);
    }
  }

  /** Simulate a stats update event to all listeners. */
  simulateStatsUpdate(stats: VpnStats): void {
    for (const listener of this._statsListeners) {
      listener(stats);
    }
  }

  /** Simulate a blocked request event to all listeners. */
  simulateBlockedRequest(request: BlockedRequest): void {
    for (const listener of this._blockedRequestListeners) {
      listener(request);
    }
  }

  /** Reset all call tracking counters. */
  reset(): void {
    this.startVpnCalls = [];
    this.stopVpnCalls = 0;
    this.requestPermissionCalls = 0;
    this.updateConfigCalls = [];
    this._isActive = false;
    this._vpnState = VpnState.Disconnected;
    this._permissionGranted = true;
    this._startVpnShouldFail = false;
    this._blockedRequestListeners = [];
  }

  // ── IVpnRepository Implementation ──────────────────────────────────

  async startVpn(config: VpnConfig): Promise<Result<void>> {
    this.startVpnCalls.push(config);

    if (this._startVpnShouldFail) {
      return err(new DomainError('VPN start failed', 'VPN_START_ERROR'));
    }

    this._isActive = true;
    this._vpnState = VpnState.Connected;
    return ok(undefined);
  }

  async stopVpn(): Promise<Result<void>> {
    this.stopVpnCalls++;
    this._isActive = false;
    this._vpnState = VpnState.Disconnected;
    return ok(undefined);
  }

  async getStats(): Promise<Result<VpnStats>> {
    return VpnStats.create({
      blockedCount: 42,
      totalRequests: 100,
      bytesSaved: 1024000,
      activeConnections: 5,
    });
  }

  async isActive(): Promise<boolean> {
    return this._isActive;
  }

  async getState(): Promise<VpnState> {
    return this._vpnState;
  }

  addStateListener(listener: VpnStateListener): () => void {
    this._stateListeners.push(listener);
    return () => {
      this._stateListeners = this._stateListeners.filter((l) => l !== listener);
    };
  }

  addStatsListener(listener: VpnStatsListener): () => void {
    this._statsListeners.push(listener);
    return () => {
      this._statsListeners = this._statsListeners.filter((l) => l !== listener);
    };
  }

  addBlockedRequestListener(listener: BlockedRequestListener): () => void {
    this._blockedRequestListeners.push(listener);
    return () => {
      this._blockedRequestListeners = this._blockedRequestListeners.filter((l) => l !== listener);
    };
  }

  async updateConfig(config: VpnConfig): Promise<Result<{ needsRestart: boolean }>> {
    this.updateConfigCalls.push(config);
    return ok({ needsRestart: false });
  }

  async requestPermission(): Promise<Result<boolean>> {
    this.requestPermissionCalls++;
    if (!this._permissionGranted) {
      return err(new PermissionError('VPN permission denied'));
    }
    return ok(this._permissionGranted);
  }
}
