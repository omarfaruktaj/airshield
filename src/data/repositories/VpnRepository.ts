import { ok, err, Result, StorageError, PermissionError } from '@/domain/types/Result';
import { VpnState } from '@/domain/types/enums';
import type {
  IVpnRepository,
  VpnStateListener,
  VpnStatsListener,
  BlockedRequestListener,
} from '@/domain/repositories';
import { VpnStats, VpnConfig, BlockedRequest } from '@/domain/entities';
import { StatsStorage } from '@/data/local/StatsStorage';
import VpnModule from '@/modules/expo-vpn-local';
import { stringifyError } from '@/shared/helpers/ErrorUtils';
import { NotificationService } from '@/infrastructure/notifications/NotificationService';
import type { EmitterSubscription } from 'react-native';

/**
 * Runtime guard: ensures the dev mock is NEVER used in production builds.
 *
 * If the VPN module resolved to the mock AND __DEV__ is false, this means
 * the mock leaked into a production build — all operations must be blocked
 * to prevent users from seeing fabricated statistics.
 */
function guardMockInProduction(): Result<void> | null {
  if (VpnModule.getModuleSource() === 'mock' && !__DEV__) {
    return err(
      new StorageError(
        'VPN mock module is active in a production build. ' +
          'All VPN operations are blocked to prevent fabricated data.',
      ),
    );
  }
  return null;
}

/**
 * VpnRepository implementation using expo-vpn-local native module.
 * Manages VPN lifecycle, event listeners, and stats persistence.
 *
 * All native module calls are now async (returning Promises) to match
 * the Expo module definition. Method names are unified with the native
 * implementations: startVpn, stopVpn, isVpnActive, requestVpnPermission,
 * updateFilterRules, getInstalledApps.
 */
export class VpnRepository implements IVpnRepository {
  private statsStorage: StatsStorage;
  private statsRepo?: any;
  private stateListeners: Array<{ subscription: EmitterSubscription; listener: VpnStateListener }> =
    [];
  private statsListeners: Array<{ subscription: EmitterSubscription; listener: VpnStatsListener }> =
    [];
  private blockedRequestListeners: Array<{
    subscription: EmitterSubscription;
    listener: BlockedRequestListener;
  }> = [];

  // Rate limiting for notifications
  private recentBlockedTimestamps: number[] = [];
  private lastHighRateAlertTime = 0;
  private readonly ALERT_WINDOW_MS = 10000; // 10 seconds
  private readonly ALERT_THRESHOLD = 50; // 50 blocks in 10s
  private readonly MIN_ALERT_SPACING_MS = 60000; // Don't alert more than once per minute

  private blockedRequestQueue: Array<{ domain: string; appBundleId: string }> = [];
  private batchTimer: ReturnType<typeof setTimeout> | null = null;
  private readonly BATCH_INTERVAL_MS = 2000;
  private readonly MAX_QUEUE_SIZE = 500;
  private isFlushing = false;

  constructor(statsStorage?: StatsStorage, statsRepo?: any) {
    this.statsStorage = statsStorage ?? new StatsStorage();
    this.statsRepo = statsRepo;

    // Automatically listen and persist blocked requests for analytics
    VpnModule.onBlockedRequest((request: BlockedRequest) => {
      this.persistBlockedRequest(request.domain, request.appBundleId, request.bytesSaved).catch((err) => {
        console.error('VpnRepository: Failed to persist blocked request', err);
      });
    });
  }

  private async persistBlockedRequest(domain: string, appBundleId: string, bytesSaved: number): Promise<void> {
    // Prevent unbounded growth under extreme conditions
    if (this.blockedRequestQueue.length >= this.MAX_QUEUE_SIZE) {
      if (__DEV__) console.warn('VpnRepository: Queue full, dropping blocked request');
      return;
    }

    this.blockedRequestQueue.push({ domain, appBundleId, bytesSaved });

    if (!this.batchTimer && !this.isFlushing) {
      this.batchTimer = setTimeout(() => this.flushBlockedRequests(), this.BATCH_INTERVAL_MS);
    }

    // If queue gets large, flush immediately
    if (this.blockedRequestQueue.length >= 50 && !this.isFlushing) {
      await this.flushBlockedRequests();
    }
  }

  private async flushBlockedRequests(): Promise<void> {
    if (this.isFlushing) return;
    
    if (this.batchTimer) {
      clearTimeout(this.batchTimer);
      this.batchTimer = null;
    }

    if (this.blockedRequestQueue.length === 0) return;

    this.isFlushing = true;
    const batch = [...this.blockedRequestQueue];
    this.blockedRequestQueue = [];

    try {
      const statsRepo = this.statsRepo ?? (await this.getLazyStatsRepo());
      if (statsRepo) {
        // Record all in batch
        // We use Promise.all to record in parallel for better throughput
        // but limit concurrency if needed (here we assume statsRepo can handle it)
        await Promise.all(
          batch.map(req => statsRepo.recordBlockedRequest({
            domain: req.domain,
            appBundleId: req.appBundleId,
            ruleId: 'native_rule',
            bytesSaved: req.bytesSaved,
          }))
        );
        
        // Trigger smart notifications for the last blocked domain in the batch
        const lastItem = batch[batch.length - 1];
        if (lastItem) {
          this.checkSmartNotifications(lastItem.domain);
        }
      }
    } catch (error) {
      if (__DEV__) console.warn('Failed to flush blocked requests', error);
      // Re-insert failed items? (Maybe too complex, better to log and drop)
    } finally {
      this.isFlushing = false;
      
      // If items arrived during flush, schedule another flush
      if (this.blockedRequestQueue.length > 0) {
        this.batchTimer = setTimeout(() => this.flushBlockedRequests(), this.BATCH_INTERVAL_MS);
      }
    }
  }

  private async getLazyStatsRepo() {
    if (this.statsRepo) return this.statsRepo;
    try {
      const { getServiceContainer } = await import('@/infrastructure/di/ServiceContainer');
      this.statsRepo = getServiceContainer().getStatsRepository();
      return this.statsRepo;
    } catch {
      return null;
    }
  }

  private checkSmartNotifications(domain: string) {
    const now = Date.now();

    // 1. Check for suspicious traffic (e.g. known malware/phishing keywords)
    const suspiciousKeywords = ['malware', 'phishing', 'spyware', 'trojan', 'virus', 'attack'];
    if (suspiciousKeywords.some((kw) => domain.includes(kw))) {
      NotificationService.getInstance().sendSuspiciousTrafficAlert(domain);
    }

    // 2. Check for high blocking rate
    this.recentBlockedTimestamps.push(now);
    // Remove timestamps older than our window
    const windowStart = now - this.ALERT_WINDOW_MS;
    this.recentBlockedTimestamps = this.recentBlockedTimestamps.filter((t) => t > windowStart);

    if (
      this.recentBlockedTimestamps.length >= this.ALERT_THRESHOLD &&
      now - this.lastHighRateAlertTime > this.MIN_ALERT_SPACING_MS
    ) {
      this.lastHighRateAlertTime = now;
      const rate = (this.recentBlockedTimestamps.length / (this.ALERT_WINDOW_MS / 1000)) * 10; // Normalized rate
      NotificationService.getInstance().sendHighBlockingRateAlert(
        rate,
        this.recentBlockedTimestamps.length,
      );
    }
  }

  async startVpn(config: VpnConfig): Promise<Result<void>> {
    // Guard: block mock module in production
    const guard = guardMockInProduction();
    if (guard) return guard;

    try {
      const configObj = {
        dnsServers: config.dnsServers,
        allowedApps: config.allowedApps,
        disallowedApps: config.disallowedApps,
        blocklistRules: config.blocklistRules,
        encryption: config.encryption,
        isAutoStart: config.isAutoStart,
      };
      // Native module method is async; startVpn returns Promise<void>
      await VpnModule.startVpn(configObj);
      return ok(undefined);
    } catch (error) {
      return err(new StorageError(`Failed to start VPN: ${stringifyError(error)}`));
    }
  }

  async stopVpn(): Promise<Result<void>> {
    // Guard: block mock module in production
    const guard = guardMockInProduction();
    if (guard) return guard;

    try {
      await VpnModule.stopVpn();
      return ok(undefined);
    } catch (error) {
      return err(new StorageError(`Failed to stop VPN: ${stringifyError(error)}`));
    }
  }

  async getStats(): Promise<Result<VpnStats>> {
    // Guard: block mock module in production
    const guard = guardMockInProduction();
    if (guard) return guard as Result<VpnStats>;

    try {
      const statsRepo = this.statsRepo ?? (await this.getLazyStatsRepo());
      if (statsRepo) {
        const repoStatsResult = await statsRepo.getStats();
        if (!repoStatsResult.ok) return repoStatsResult;
        
        const historicalStats = repoStatsResult.value;
        
        // Try to get live stats from the native module if it's active
        const isActive = await VpnModule.isVpnActive();
        if (isActive) {
          try {
            const liveStats = await VpnModule.getStats();
            // Merge live transient stats into historical aggregate
            return ok(VpnStats.reconstitute({
              blockedCount: historicalStats.blockedCount,
              totalRequests: historicalStats.totalRequests,
              bytesSaved: historicalStats.bytesSaved,
              activeConnections: liveStats.activeConnections,
              blockedPerSecond: liveStats.blockedPerSecond,
              topBlockedDomains: historicalStats.topBlockedDomains,
              perAppBreakdown: historicalStats.perAppBreakdown,
            }));
          } catch (liveError) {
            if (__DEV__) console.warn('Failed to get live stats, returning historical only', liveError);
            return repoStatsResult;
          }
        }
        
        return repoStatsResult;
      }
      return err(new StorageError('Stats repository not available'));
    } catch (error) {
      return err(new StorageError(`Failed to get stats: ${stringifyError(error)}`));
    }
  }

  async isActive(): Promise<boolean> {
    return VpnModule.isVpnActive();
  }

  async getState(): Promise<VpnState> {
    const state = await VpnModule.getState();
    return state as VpnState;
  }

  addStateListener(listener: VpnStateListener): () => void {
    const subscription = VpnModule.onStateChange(listener);
    const entry = { subscription, listener };
    this.stateListeners.push(entry);
    return () => {
      subscription.remove();
      this.stateListeners = this.stateListeners.filter((e) => e !== entry);
    };
  }

  addStatsListener(listener: VpnStatsListener): () => void {
    const subscription = VpnModule.onStatsUpdate(listener);
    const entry = { subscription, listener };
    this.statsListeners.push(entry);
    return () => {
      subscription.remove();
      this.statsListeners = this.statsListeners.filter((e) => e !== entry);
    };
  }

  addBlockedRequestListener(listener: BlockedRequestListener): () => void {
    const subscription = VpnModule.onBlockedRequest(listener);
    const entry = { subscription, listener };
    this.blockedRequestListeners.push(entry);
    return () => {
      subscription.remove();
      this.blockedRequestListeners = this.blockedRequestListeners.filter((e) => e !== entry);
    };
  }

  async updateConfig(config: VpnConfig): Promise<Result<{ needsRestart: boolean }>> {
    // Guard: block mock module in production
    const guard = guardMockInProduction();
    if (guard) return guard as Result<{ needsRestart: boolean }>;

    try {
      // Use the dedicated updateFilterRules method for hot config updates.
      // This avoids a full VPN restart when only filter rules change.
      // If the VPN is not running, fall back to a full start.
      const isActive = await VpnModule.isVpnActive();

      if (isActive) {
        // Use the dedicated updateFilterRules method for hot config updates.
        // This avoids a full VPN restart when only filter rules change.
        await VpnModule.updateFilterRules([...config.blocklistRules]);
        return ok({ needsRestart: false });
      }

      // VPN is not running — need a full start
      const configObj = {
        dnsServers: config.dnsServers,
        allowedApps: config.allowedApps,
        disallowedApps: config.disallowedApps,
        blocklistRules: config.blocklistRules,
        encryption: config.encryption,
        isAutoStart: config.isAutoStart,
      };
      await VpnModule.startVpn(configObj);
      return ok({ needsRestart: true });
    } catch (error) {
      return err(new StorageError(`Failed to update config: ${stringifyError(error)}`));
    }
  }

  async requestPermission(): Promise<Result<boolean>> {
    // Guard: block mock module in production
    const guard = guardMockInProduction();
    if (guard) return guard as Result<boolean>;

    try {
      const granted = await VpnModule.requestVpnPermission();
      if (!granted) {
        return err(new PermissionError('VPN permission denied'));
      }
      return ok(true);
    } catch (error) {
      return err(
        new PermissionError(`Failed to request VPN permission: ${stringifyError(error)}`),
      );
    }
  }
}
