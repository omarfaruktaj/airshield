/**
 * useLiveStats - Hook for real-time stats updates from the VPN module.
 *
 * Subscribes to VPN module stats events, applies throttled updates
 * (1 per second), and auto-cleans on unmount.
 * Uses IVpnRepository for ALL subscriptions (stats + blocked requests)
 * and IStatsRepository for recording individual blocked request events.
 *
 * IMPORTANT: This hook ONLY accesses the VPN module through the domain
 * repository interface via ServiceContainer. No direct module imports.
 */

import { useEffect, useRef, useCallback } from 'react';
import { useVpnStore } from '@/presentation/view-models/useVpnStore';
import { useStatsStore } from '@/presentation/view-models/useStatsStore';
import { useSettingsStore } from '@/presentation/view-models/useSettingsStore';
import { VpnStats, BlockedRequest } from '@/domain/entities';
import { getServiceContainer } from '@/infrastructure/di/ServiceContainer';

export interface UseLiveStatsOptions {
  /** Whether to enable live stats updates (default: true) */
  enabled?: boolean;
  /** Throttle interval in milliseconds (default: 1000 = 1/sec) */
  throttleMs?: number;
}

export interface UseLiveStatsReturn {
  /** Manually trigger a stats fetch */
  refreshStats: () => void;
}

// ── Helpers ────────────────────────────────────────────────────────────

/** Safely get the VPN repository */
function safeGetVpnRepo() {
  try {
    return getServiceContainer().getVpnRepository();
  } catch {
    return null;
  }
}

/** Safely get the stats repository */
function safeGetStatsRepo() {
  try {
    return getServiceContainer().getStatsRepository();
  } catch {
    return null;
  }
}

export function useLiveStats(options: UseLiveStatsOptions = {}): UseLiveStatsReturn {
  const { enabled = true, throttleMs = 1000 } = options;

  const isActive = useVpnStore((s) => s.isActive);
  const updateStats = useVpnStore((s) => s.updateStats);
  const setCurrentStats = useStatsStore((s) => s.setCurrentStats);
  const fetchStats = useStatsStore((s) => s.fetchStats);
  const fetchTopDomains = useStatsStore((s) => s.fetchTopDomains);

  const lastUpdateTime = useRef<number>(0);
  const unsubscribeStatsRef = useRef<(() => void) | null>(null);
  const unsubscribeBlockedRef = useRef<(() => void) | null>(null);

  // Throttled stats handler
  const handleStatsUpdate = useCallback(
    (stats: VpnStats) => {
      const now = Date.now();
      if (now - lastUpdateTime.current >= throttleMs) {
        lastUpdateTime.current = now;
        updateStats(stats);
        setCurrentStats(stats);

        // Smart Notifications: High Blocking Rate
        const { notificationsHighBlockingRate } = useSettingsStore.getState();
        if (notificationsHighBlockingRate && stats.blockRate > 80 && stats.blockedCount > 100) {
          import('@/infrastructure/notifications/NotificationService').then(({ NotificationService }) => {
            NotificationService.getInstance().sendHighBlockingRateAlert(stats.blockRate, stats.blockedCount);
          });
        }
      }
    },
    [throttleMs, updateStats, setCurrentStats],
  );

  // Blocked request handler — records each blocked request to the stats repository
  const handleBlockedRequest = useCallback((request: BlockedRequest) => {
    const statsRepo = safeGetStatsRepo();
    if (!statsRepo) return;

    // Smart Notifications: Suspicious Traffic
    const { notificationsSuspiciousTraffic } = useSettingsStore.getState();
    // Simplified logic: trigger alert if domain is related to known malicious patterns
    if (notificationsSuspiciousTraffic && (request.domain.includes('malware') || request.domain.includes('phishing'))) {
      import('@/infrastructure/notifications/NotificationService').then(({ NotificationService }) => {
        NotificationService.getInstance().sendSuspiciousTrafficAlert(request.domain);
      });
    }

    // Record the blocked request event for persistence and analytics
    statsRepo
      .recordBlockedRequest({
        domain: request.domain,
        appBundleId: request.appBundleId,
        ruleId: request.ruleId,
        bytesSaved: request.bytesSaved,
      })
      .catch(() => {
        // Silent failure — the live stats handler covers the aggregate view
      });
  }, []);

  // Subscribe to live stats AND individual blocked requests when VPN is active.
  // Both subscriptions go through the VPN repository (IVpnRepository), which
  // is the sole gateway between the presentation layer and the native module.
  useEffect(() => {
    if (!enabled || !isActive) {
      // Clean up subscriptions when VPN is off
      if (unsubscribeStatsRef.current) {
        unsubscribeStatsRef.current();
        unsubscribeStatsRef.current = null;
      }
      if (unsubscribeBlockedRef.current) {
        unsubscribeBlockedRef.current();
        unsubscribeBlockedRef.current = null;
      }
      return;
    }

    const vpnRepo = safeGetVpnRepo();
    if (!vpnRepo) return;

    // Subscribe to aggregate stats updates from the VPN repository
    unsubscribeStatsRef.current = vpnRepo.addStatsListener(handleStatsUpdate);

    // Subscribe to individual blocked request events through the VPN repository.
    // The repository wraps the native module's onBlockedRequest emitter,
    // keeping the presentation layer decoupled from the data/module layer.
    unsubscribeBlockedRef.current = vpnRepo.addBlockedRequestListener(handleBlockedRequest);

    return () => {
      if (unsubscribeStatsRef.current) {
        unsubscribeStatsRef.current();
        unsubscribeStatsRef.current = null;
      }
      if (unsubscribeBlockedRef.current) {
        unsubscribeBlockedRef.current();
        unsubscribeBlockedRef.current = null;
      }
    };
  }, [enabled, isActive, handleStatsUpdate, handleBlockedRequest]);

  // Fetch initial stats when VPN becomes active
  useEffect(() => {
    if (isActive) {
      fetchStats();
      fetchTopDomains();
    }
  }, [isActive, fetchStats, fetchTopDomains]);

  // Manual refresh
  const refreshStats = useCallback(() => {
    fetchStats();
    fetchTopDomains();
  }, [fetchStats, fetchTopDomains]);

  return { refreshStats };
}
