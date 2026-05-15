import { registerGlobalBackgroundTasks, SCHEDULE_PROCESSOR_TASK } from '@/infrastructure/BackgroundTasks';
import * as TaskManager from 'expo-task-manager';
import * as BackgroundFetch from 'expo-background-fetch';
import { getServiceContainer } from '@/infrastructure/di/ServiceContainer';

jest.mock('expo-task-manager', () => ({
  defineTask: jest.fn(),
  isTaskRegisteredAsync: jest.fn(),
}));

jest.mock('expo-background-fetch', () => ({
  registerTaskAsync: jest.fn(),
  BackgroundFetchResult: { NewData: 'new-data', Failed: 'failed', NoData: 'no-data' },
}));

jest.mock('@/infrastructure/di/ServiceContainer', () => ({
  getServiceContainer: jest.fn(),
}));

jest.mock('@/infrastructure/monitoring/Logger', () => ({
  logger: {
    info: jest.fn(),
    error: jest.fn(),
  },
}));

describe('BackgroundTasks', () => {
  it('should register tasks on initialization', () => {
    registerGlobalBackgroundTasks();
    expect(TaskManager.defineTask).toHaveBeenCalledWith(SCHEDULE_PROCESSOR_TASK, expect.any(Function));
  });

  it('should execute SCHEDULE_PROCESSOR_TASK logic', async () => {
    registerGlobalBackgroundTasks();
    
    // Get the task definition from mock
    const taskDefinition = (TaskManager.defineTask as jest.Mock).mock.calls.find(
      (call) => call[0] === SCHEDULE_PROCESSOR_TASK
    )[1];

    const mockScheduleRepo = { getEnabledRules: jest.fn().mockResolvedValue({ ok: true, value: [] }) };
    const mockVpnRepo = { isActive: jest.fn().mockResolvedValue(false) };
    const mockConfigUseCase = { execute: jest.fn() };
    
    (getServiceContainer as jest.Mock).mockReturnValue({
      getScheduleRepository: () => mockScheduleRepo,
      getVpnRepository: () => mockVpnRepo,
      getBuildVpnConfigUseCase: () => mockConfigUseCase,
    });

    const result = await taskDefinition();
    expect(result).toBe(BackgroundFetch.BackgroundFetchResult.NewData);
  });
});
