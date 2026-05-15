import * as TaskManager from 'expo-task-manager';
import * as BackgroundFetch from 'expo-background-fetch';
import { getServiceContainer } from './di/ServiceContainer';
import { ScheduleAction } from '@/domain/types/enums';
import { logger } from './monitoring/Logger';
import { VpnConfig } from '@/domain';

export const SCHEDULE_PROCESSOR_TASK = 'airshield-schedule-processor';
export const BLOCKLIST_UPDATE_TASK = 'airshield-blocklist-update';

/**
 * Register all global background tasks for the application.
 * This must be called at the top level of the application (e.g. in _layout.tsx).
 */
export function registerGlobalBackgroundTasks(): void {
  // Define the schedule processor task
  TaskManager.defineTask(SCHEDULE_PROCESSOR_TASK, async () => {
    try {
      logger.info('BackgroundTasks', 'Processing schedules...');

      const container = getServiceContainer();
      const scheduleRepo = container.getScheduleRepository();
      const vpnRepo = container.getVpnRepository();
      const buildConfigUseCase = container.getBuildVpnConfigUseCase();

      const enabledRulesResult = await scheduleRepo.getEnabledRules();
      if (!enabledRulesResult.ok) {
        return BackgroundFetch.BackgroundFetchResult.NoData;
      }

      const now = new Date();
      // Find if ANY active rule says we should be CONNECTED
      const shouldBeActive = enabledRulesResult.value.some(rule =>
        rule.action === ScheduleAction.Start && rule.isActiveAt(now)
      );

      // Find if ANY active rule says we should be DISCONNECTED (overrides start)
      const shouldBeStopped = enabledRulesResult.value.some(rule =>
        rule.action === ScheduleAction.Stop && rule.isActiveAt(now)
      );

      const isVpnActive = await vpnRepo.isActive();

      if (shouldBeActive && !shouldBeStopped && !isVpnActive) {
        logger.info('BackgroundTasks', 'Starting VPN via schedule...');
        const configResult = await buildConfigUseCase.execute();
        if (configResult.ok) {
          await vpnRepo.startVpn(configResult.value);
        }
      } else if (shouldBeStopped && isVpnActive) {
        logger.info('BackgroundTasks', 'Stopping VPN via schedule (explicit stop rule)...');
        await vpnRepo.stopVpn();
      }

      return BackgroundFetch.BackgroundFetchResult.NewData;
    } catch (error) {
      logger.error('BackgroundTasks', 'Schedule processing failed', error);
      return BackgroundFetch.BackgroundFetchResult.Failed;
    }
  });

  // Define the blocklist update task
  TaskManager.defineTask(BLOCKLIST_UPDATE_TASK, async () => {
    try {
      logger.info('BackgroundTasks', 'Updating blocklists...');

      const container = getServiceContainer();
      const updateUseCase = container.getUpdateBlocklistsUseCase();
      const vpnRepo = container.getVpnRepository();

      const result = await updateUseCase.execute();

      if (result.ok) {
        // If VPN is active, hot-update the rules
        const isActive = await vpnRepo.isActive();
        if (isActive) {
          logger.info('BackgroundTasks', 'Hot-updating VPN rules after background update...');
          const ruleRepo = container.getFilterRuleRepository();
          const rulesResult = await ruleRepo.getRules();
          if (rulesResult.ok) {
            const activeRules = rulesResult.value
              .filter(r => r.isActive && r.isBlockRule)
              .map(r => r.domain);
            await vpnRepo.updateConfig({
              ...VpnConfig.default, // Use default for other fields as updateConfig handles partial
              blocklistRules: activeRules
            } as any);
          }
        }
        return BackgroundFetch.BackgroundFetchResult.NewData;
      }

      return BackgroundFetch.BackgroundFetchResult.Failed;
    } catch (error) {
      logger.error('BackgroundTasks', 'Blocklist update failed', error);
      return BackgroundFetch.BackgroundFetchResult.Failed;
    }
  });
}

/**
 * Initialize background fetch for the schedule processor.
 */
export async function initBackgroundFetch(): Promise<void> {
  try {
    const isRegistered = await TaskManager.isTaskRegisteredAsync(SCHEDULE_PROCESSOR_TASK);
    if (!isRegistered) {
      await BackgroundFetch.registerTaskAsync(SCHEDULE_PROCESSOR_TASK, {
        minimumInterval: 15 * 60, // 15 minutes
        stopOnTerminate: false,
        startOnBoot: true,
      });
      logger.info('BackgroundTasks', 'Schedule processor registered');
    }

    const isBlocklistUpdateRegistered = await TaskManager.isTaskRegisteredAsync(BLOCKLIST_UPDATE_TASK);
    if (!isBlocklistUpdateRegistered) {
      await BackgroundFetch.registerTaskAsync(BLOCKLIST_UPDATE_TASK, {
        minimumInterval: 24 * 60 * 60, // 24 hours
        stopOnTerminate: false,
        startOnBoot: true,
      });
      logger.info('BackgroundTasks', 'Blocklist update task registered');
    }
  } catch (error) {
    logger.error('BackgroundTasks', 'Failed to initialize background fetch', error);
  }
}
