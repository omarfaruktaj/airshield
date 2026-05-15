/**
 * VpnProvider - VPN context provider for AirShield.
 *
 * Provides:
 * - VPN connection state to the component tree
 * - Start/stop VPN control methods
 * - Permission request handling
 * - Blocked request events
 * - Real-time VPN stats updates
 * - Auto-start if configured
 *
 * All VPN operations go through the ServiceContainer's VPN repository,
 * which is the single source of truth for VPN control.
 */

import React, { createContext, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { EmitterSubscription } from 'react-native';
import { VpnState } from '@/domain/types/enums';
import { useServiceContainer } from './di/ServiceContext';
import { DEFAULT_DNS_SERVERS, StorageKeys } from '@/shared/constants/AppConstants';
import { addVpnBreadcrumb } from './monitoring/SentryService';
import type { BlockedRequest, VpnStats } from '@/domain/entities';
import { VpnConfig } from '@/domain/entities';
import { useSettingsStore } from '@/presentation/view-models/useSettingsStore';

// ── Context Types ────────────────────────────────────────────────────

export interface VpnContextValue {
  /** Current VPN connection state */
  vpnState: VpnState;
  /** Whether the VPN is currently connected */
  isConnected: boolean;
  /** Whether the VPN is in a transitional state (connecting/disconnecting) */
  isTransitioning: boolean;
  /** Latest blocked request (real-time) */
  lastBlockedRequest: BlockedRequest | null;
  /** Current VPN stats snapshot */
  stats: VpnStats | null;
  /** Total blocked count for badge display */
  blockedCount: number;
  /** Start the VPN connection */
  startVpn: () => Promise<void>;
  /** Stop the VPN connection */
  stopVpn: () => Promise<void>;
  /** Toggle VPN on/off */
  toggleVpn: () => Promise<void>;
  /** Request VPN permission from the OS */
  requestPermission: () => Promise<boolean>;
  /** Whether auto-start is enabled */
  autoStartEnabled: boolean;
  /** Toggle auto-start setting */
  setAutoStartEnabled: (enabled: boolean) => void;
  /** Error message if VPN operation failed */
  error: string | null;
  /** Clear the current error */
  clearError: () => void;
}

// ── Context ──────────────────────────────────────────────────────────

const VpnContext = createContext<VpnContextValue | null>(null);

VpnContext.displayName = 'VpnContext';

// ── Provider Props ───────────────────────────────────────────────────

interface VpnProviderProps {
  children: React.ReactNode;
}

// ── Provider Component ───────────────────────────────────────────────

/**
 * VPN context provider.
 *
 * Wraps the app to provide VPN state and control methods.
 * All operations use the ServiceContainer's VPN repository
 * to ensure a single control path and avoid race conditions.
 *
 * Usage:
 * ```tsx
 * <VpnProvider>
 *   <App />
 * </VpnProvider>
 * ```
 */
export function VpnProvider({ children }: VpnProviderProps) {
  const container = useServiceContainer();

  // ── State ────────────────────────────────────────────────────────
  const [vpnState, setVpnState] = useState<VpnState>(VpnState.Disconnected);

  const [lastBlockedRequest, setLastBlockedRequest] = useState<BlockedRequest | null>(null);
  const [stats, setStats] = useState<VpnStats | null>(null);
  const [blockedCount, setBlockedCount] = useState<number>(0);
  const [autoStartEnabled, setAutoStartEnabledState] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  // ── Refs for cleanup ─────────────────────────────────────────────
  // Unsubscribe functions are now handled directly in useEffect cleanup

  // ── Derived State ────────────────────────────────────────────────
  const isConnected = vpnState === VpnState.Connected;
  const isTransitioning = vpnState === VpnState.Connecting || vpnState === VpnState.Disconnecting;

  // ── Clear Error ──────────────────────────────────────────────────
  const clearError = useCallback(() => {
    setError(null);
  }, []);

  // ── Start VPN ────────────────────────────────────────────────────
  const startVpn = useCallback(async () => {
    try {
      setError(null);
      setVpnState(VpnState.Connecting);

      await addVpnBreadcrumb('start_requested');

      // Use the repository and use cases through the service container
      const vpnRepo = container.getVpnRepository();
      const buildConfigUseCase = container.getBuildVpnConfigUseCase();

      // Request permission first
      const permissionResult = await vpnRepo.requestPermission();
      if (!permissionResult.ok || !permissionResult.value) {
        setVpnState(VpnState.Disconnected);
        setError('VPN permission was denied');
        await addVpnBreadcrumb('permission_denied');
        return;
      }

      // Execute use case to aggregate all configuration sources
      const configResult = await buildConfigUseCase.execute();

      if (!configResult.ok) {
        setError(configResult.error.message);
        setVpnState(VpnState.Disconnected);
        return;
      }

      const startResult = await vpnRepo.startVpn(configResult.value);
      if (!startResult.ok) {
        setVpnState(VpnState.Disconnected);
        setError(startResult.error.message);
        await addVpnBreadcrumb('start_failed', { error: startResult.error.message });
        return;
      }

      await addVpnBreadcrumb('started');
    } catch (err) {
      setVpnState(VpnState.Disconnected);
      const message = err instanceof Error ? err.message : 'Failed to start VPN';
      setError(message);
      await addVpnBreadcrumb('start_failed', { error: message });
    }
  }, [container]);

  // ── Stop VPN ─────────────────────────────────────────────────────
  const stopVpn = useCallback(async () => {
    try {
      setError(null);
      setVpnState(VpnState.Disconnecting);

      await addVpnBreadcrumb('stop_requested');

      const vpnRepo = container.getVpnRepository();
      const stopResult = await vpnRepo.stopVpn();
      if (!stopResult.ok) {
        const message = stopResult.error.message;
        setError(message);
        await addVpnBreadcrumb('stop_failed', { error: message });
        return;
      }

      await addVpnBreadcrumb('stopped');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to stop VPN';
      setError(message);
      await addVpnBreadcrumb('stop_failed', { error: message });
    }
  }, [container]);

  // ── Toggle VPN ──────────────────────────────────────────────────
  const toggleVpn = useCallback(async () => {
    // Ignore presses during transitional states to prevent race conditions
    if (isTransitioning) return;

    if (isConnected) {
      await stopVpn();
    } else {
      await startVpn();
    }
  }, [isConnected, isTransitioning, startVpn, stopVpn]);

  // ── Request Permission ───────────────────────────────────────────
  const requestPermission = useCallback(async (): Promise<boolean> => {
    try {
      const vpnRepo = container.getVpnRepository();
      const result = await vpnRepo.requestPermission();
      const granted = result.ok && result.value;
      await addVpnBreadcrumb('permission_request', { granted: String(granted) });
      return granted;
    } catch (err) {
      return false;
    }
  }, [container]);

  // ── Set Auto-Start ───────────────────────────────────────────────
  const setAutoStartEnabled = useCallback((enabled: boolean) => {
    setAutoStartEnabledState(enabled);
  }, []);

  // ── Subscribe to VPN Repository Events ───────────────────────────
  useEffect(() => {
    const vpnRepo = container.getVpnRepository();

    // Subscribe to state changes
    const unsubState = vpnRepo.addStateListener((state: VpnState) => {
      setVpnState(state);
    });

    // Subscribe to stats updates
    const unsubStats = vpnRepo.addStatsListener((newStats: VpnStats) => {
      setStats(newStats);
      setBlockedCount(newStats.blockedCount);
    });

    // Subscribe to blocked request events
    const unsubBlocked = vpnRepo.addBlockedRequestListener((request: BlockedRequest) => {
      setLastBlockedRequest(request);
      setBlockedCount((prev) => prev + 1);
    });

    // Cleanup function - called when component unmounts or dependencies change
    return () => {
      unsubState();
      unsubStats();
      unsubBlocked();
    };
  }, [container]);

  // ── Auto-Start on Mount ──────────────────────────────────────────
  useEffect(() => {
    if (autoStartEnabled && vpnState === VpnState.Disconnected) {
      // Delay auto-start to let the app fully initialize
      const timer = setTimeout(() => {
        startVpn();
      }, 2000);

      return () => clearTimeout(timer);
    }
    // Only run on mount
  }, [autoStartEnabled]);

  // ── Context Value ────────────────────────────────────────────────
  const contextValue = useMemo<VpnContextValue>(
    () => ({
      vpnState,
      isConnected,
      isTransitioning,
      lastBlockedRequest,
      stats,
      blockedCount,
      startVpn,
      stopVpn,
      toggleVpn,
      requestPermission,
      autoStartEnabled,
      setAutoStartEnabled,
      error,
      clearError,
    }),
    [
      vpnState,
      isConnected,
      isTransitioning,
      lastBlockedRequest,
      stats,
      blockedCount,
      startVpn,
      stopVpn,
      toggleVpn,
      requestPermission,
      autoStartEnabled,
      setAutoStartEnabled,
      error,
      clearError,
    ],
  );

  return <VpnContext.Provider value={contextValue}>{children}</VpnContext.Provider>;
}

// ── Hook ─────────────────────────────────────────────────────────────

/**
 * Access the VPN context from any component within VpnProvider.
 *
 * Throws if used outside of a VpnProvider.
 *
 * ```tsx
 * const { isConnected, startVpn, stopVpn, toggleVpn, blockedCount } = useVpn();
 * ```
 */
export function useVpn(): VpnContextValue {
  const context = React.useContext(VpnContext);

  if (!context) {
    throw new Error(
      'useVpn must be used within a <VpnProvider>. ' +
      'Wrap your root component with <VpnProvider>.',
    );
  }

  return context;
}

// ── Export Context ────────────────────────────────────────────────────

export { VpnContext };
