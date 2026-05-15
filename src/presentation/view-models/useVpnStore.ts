/**
 * useVpnStore - Zustand store for VPN state management.
 *
 * Manages VPN connection state, stats, and configuration.
 * Persists connection preference (not active state) to MMKV.
 */

import { create } from 'zustand';
import { VpnState } from '@/domain/types/enums';
import { VpnStats, VpnConfig, BlockedRequest } from '@/domain/entities';
import { StorageKeys } from '@/shared/constants/AppConstants';
import { mmkvStorage } from '@/data/local/MmkvStorage';

// ── Types ──────────────────────────────────────────────────────────────

interface VpnStoreState {
  /** Whether the VPN tunnel is currently active */
  isActive: boolean;
  /** Whether the VPN is in the process of connecting */
  isConnecting: boolean;
  /** Whether the VPN is in the process of disconnecting */
  isDisconnecting: boolean;
  /** Current VPN state enum */
  vpnState: VpnState;
  /** Live VPN statistics */
  stats: VpnStats;
  /** Current VPN configuration */
  config: VpnConfig;
  /** Error message if VPN connection failed */
  error: string | null;
  /** Whether the user had VPN enabled (preference) */
  wasEnabled: boolean;
  /** Timestamp when VPN was connected */
  connectedAt: number | null;
  /** Latest blocked request (real-time) */
  lastBlockedRequest: BlockedRequest | null;
}

interface VpnStoreActions {
  /** Start the VPN connection */
  startVpn: () => void;
  /** Stop the VPN connection */
  stopVpn: () => void;
  /** Toggle VPN on/off */
  toggleVpn: () => void;
  /** Update live stats from the VPN module */
  updateStats: (stats: VpnStats) => void;
  /** Set VPN state from native module events */
  setVpnState: (state: VpnState) => void;
  /** Set error message */
  setError: (error: string | null) => void;
  /** Update VPN configuration */
  updateConfig: (config: VpnConfig) => void;
  /** Set the latest blocked request */
  setLastBlockedRequest: (request: BlockedRequest) => void;
  /** Clear error */
  clearError: () => void;
  /** Reset store to initial state */
  reset: () => void;
}

export type VpnStore = VpnStoreState & VpnStoreActions;

// ── MMKV Persistence ──────────────────────────────────────────────────

function loadWasEnabled(): boolean {
  return mmkvStorage.getBoolean(StorageKeys.VPN_ENABLED) ?? false;
}

function persistWasEnabled(value: boolean): void {
  mmkvStorage.set(StorageKeys.VPN_ENABLED, value);
}

// ── Initial State ─────────────────────────────────────────────────────

const initialState: VpnStoreState = {
  isActive: false,
  isConnecting: false,
  isDisconnecting: false,
  vpnState: VpnState.Disconnected,
  stats: VpnStats.empty,
  config: VpnConfig.default,
  error: null,
  wasEnabled: loadWasEnabled(),
  connectedAt: null,
  lastBlockedRequest: null,
};

// ── Store ─────────────────────────────────────────────────────────────

export const useVpnStore = create<VpnStore>((set, get) => ({
  ...initialState,

  startVpn: () => {
    const state = get();
    if (state.isActive || state.isConnecting) return;

    set({
      isConnecting: true,
      isDisconnecting: false,
      vpnState: VpnState.Connecting,
      error: null,
    });
    persistWasEnabled(true);
  },

  stopVpn: () => {
    const state = get();
    if (!state.isActive && !state.isConnecting) return;

    set({
      isDisconnecting: true,
      isConnecting: false,
      vpnState: VpnState.Disconnecting,
      error: null,
    });
    persistWasEnabled(false);
  },

  toggleVpn: () => {
    const state = get();
    if (state.isActive || state.isConnecting) {
      state.stopVpn();
    } else {
      state.startVpn();
    }
  },

  updateStats: (stats: VpnStats) => {
    set({ stats });
  },

  setVpnState: (vpnState: VpnState) => {
    const updates: Partial<VpnStoreState> = { vpnState };

    switch (vpnState) {
      case VpnState.Connected:
        updates.isActive = true;
        updates.isConnecting = false;
        updates.isDisconnecting = false;
        updates.error = null;
        updates.connectedAt = Date.now();
        break;

      case VpnState.Connecting:
        updates.isConnecting = true;
        updates.isDisconnecting = false;
        updates.isActive = false;
        break;

      case VpnState.Disconnected:
        updates.isActive = false;
        updates.isConnecting = false;
        updates.isDisconnecting = false;
        updates.connectedAt = null;
        break;

      case VpnState.Disconnecting:
        updates.isDisconnecting = true;
        updates.isConnecting = false;
        break;

      case VpnState.Error:
        updates.isActive = false;
        updates.isConnecting = false;
        updates.isDisconnecting = false;
        break;
    }

    set(updates as VpnStoreState);
  },

  setError: (error: string | null) => {
    set({ error });
  },

  updateConfig: (config: VpnConfig) => {
    set({ config });
  },
  
  setLastBlockedRequest: (lastBlockedRequest: BlockedRequest) => {
    set((state) => ({
      lastBlockedRequest,
      stats: state.stats.withIncrementedBlocked(),
    }));
  },

  clearError: () => {
    set({ error: null });
  },

  reset: () => {
    set(initialState);
  },
}));
