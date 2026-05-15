/**
 * useVpnControl - Hook for VPN start/stop with permission handling.
 *
 * Delegates to VpnProvider context for actual VPN operations.
 * Keeps the Zustand store in sync for components that read from it.
 * Uses IVpnRepository from the domain layer via DI infrastructure
 * instead of calling the native module directly.
 */

import { useCallback, useEffect } from 'react';
import { Alert } from 'react-native';
import { useVpnStore } from '@/presentation/view-models/useVpnStore';
import { useSettingsStore } from '@/presentation/view-models/useSettingsStore';
import { useVpn } from '@/infrastructure/VpnProvider';
import { VpnState } from '@/domain/types/enums';
import { useTranslation } from '@/infrastructure/i18n/useTranslation';
import { BlockedRequest } from '@/domain';

export interface UseVpnControlReturn {
  /** Whether VPN is currently active */
  isActive: boolean;
  /** Whether VPN is connecting */
  isConnecting: boolean;
  /** Whether VPN is disconnecting */
  isDisconnecting: boolean;
  /** Current VPN state */
  vpnState: VpnState;
  /** Error message if any */
  error: string | null;
  /** Start the VPN connection (checks permissions first) */
  startVpn: () => Promise<void>;
  /** Stop the VPN connection */
  stopVpn: () => Promise<void>;
  /** Toggle VPN on/off */
  toggleVpn: () => Promise<void>;
  /** Clear error state */
  clearError: () => void;
  /** Latest blocked request */
  lastBlockedRequest: BlockedRequest | null;
  /** The shield state for ShieldIcon component */
  shieldState: 'protected' | 'unprotected' | 'connecting';
}

export function useVpnControl(): UseVpnControlReturn {
  const { t } = useTranslation();

  // Use VpnProvider context as the single source of truth
  const vpnContext = useVpn();

  // Keep the Zustand store in sync for components that read from it
  const setVpnState = useVpnStore((s) => s.setVpnState);
  const updateStats = useVpnStore((s) => s.updateStats);
  const setLastBlockedRequest = useVpnStore((s) => s.setLastBlockedRequest);

  const notificationsVpnStatus = useSettingsStore((s) => s.notificationsVpnStatus);

  useEffect(() => {
    setVpnState(vpnContext.vpnState);

    // If VPN enters Disconnected state and notifications are enabled
    if (vpnContext.vpnState === VpnState.Disconnected && notificationsVpnStatus) {
      // Need a way to ensure it's not a user-initiated disconnect if possible,
      // but simple implementation sends it on any disconnect for now.
      import('@/infrastructure/notifications/NotificationService').then(({ NotificationService }) => {
        NotificationService.getInstance().sendVpnDisconnectAlert();
      });
    }
  }, [vpnContext.vpnState, setVpnState, notificationsVpnStatus]);

  useEffect(() => {
    if (vpnContext.stats) {
      updateStats(vpnContext.stats);
    }
  }, [vpnContext.stats, updateStats]);

  useEffect(() => {
    if (vpnContext.lastBlockedRequest) {
      setLastBlockedRequest(vpnContext.lastBlockedRequest);
    }
  }, [vpnContext.lastBlockedRequest, setLastBlockedRequest]);

  const isActive = vpnContext.isConnected;
  const isConnecting = vpnContext.vpnState === VpnState.Connecting;
  const isDisconnecting = vpnContext.vpnState === VpnState.Disconnecting;

  // Start VPN — delegates to VpnProvider which handles permissions
  const startVpn = useCallback(async () => {
    if (isActive || isConnecting) return;

    vpnContext.clearError();

    try {
      await vpnContext.startVpn();

      // Check if an error occurred during start
      if (vpnContext.error) {
        Alert.alert(t('common.error'), vpnContext.error, [{ text: t('common.ok') }]);
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : t('errors.vpnConnectionFailed');
      Alert.alert(t('common.error'), message, [{ text: t('common.ok') }]);
    }
  }, [isActive, isConnecting, vpnContext, t]);

  // Stop VPN — delegates to VpnProvider
  const stopVpn = useCallback(async () => {
    if (!isActive && !isConnecting) return;

    try {
      await vpnContext.stopVpn();

      if (vpnContext.error) {
        Alert.alert(t('common.error'), vpnContext.error, [{ text: t('common.ok') }]);
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : t('errors.vpnDisconnectFailed');
      Alert.alert(t('common.error'), message, [{ text: t('common.ok') }]);
    }
  }, [isActive, isConnecting, vpnContext, t]);

  // Toggle VPN on/off — delegates to VpnProvider
  const toggleVpn = useCallback(async () => {
    await vpnContext.toggleVpn();
  }, [vpnContext]);

  const clearError = useCallback(() => {
    vpnContext.clearError();
    useVpnStore.getState().clearError();
  }, [vpnContext]);

  // Determine the shield state for the ShieldIcon component
  const shieldState: 'protected' | 'unprotected' | 'connecting' = (() => {
    if (isActive) return 'protected';
    if (isConnecting) return 'connecting';
    return 'unprotected';
  })();

  return {
    isActive,
    isConnecting,
    isDisconnecting,
    vpnState: vpnContext.vpnState,
    error: vpnContext.error,
    startVpn,
    stopVpn,
    toggleVpn,
    clearError,
    lastBlockedRequest: vpnContext.lastBlockedRequest,
    shieldState,
  };
}

