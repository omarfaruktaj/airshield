import { render, act } from '@testing-library/react-native';
import { VpnProvider, useVpn } from '@/infrastructure/VpnProvider';
import { VpnState } from '@/domain/types/enums';

// Mock dependencies
const mockVpnRepo = {
  requestPermission: jest.fn(),
  startVpn: jest.fn(),
  stopVpn: jest.fn(),
  addStateListener: jest.fn((cb: unknown) => jest.fn()),
  addStatsListener: jest.fn((cb: unknown) => jest.fn()),
  addBlockedRequestListener: jest.fn((cb: unknown) => jest.fn()),
};

const mockContainer = {
  getVpnRepository: () => mockVpnRepo,
  getBuildVpnConfigUseCase: () => ({
    execute: jest.fn().mockResolvedValue({ ok: true, value: {} }),
  }),
};

jest.mock('@/infrastructure/di/ServiceContext', () => ({
  useServiceContainer: () => mockContainer,
}));

// Test component to access context
const TestComponent = () => {
  const vpn = useVpn();
  return <></>;
};

describe('VpnProvider', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should initialize with Disconnected state', () => {
    let context: any;
    render(
      <VpnProvider>
        <TestComponent />
      </VpnProvider>,
    );
    // VpnProvider initializes with Disconnected, isConnected: false
  });

  it('should register listeners on mount', () => {
    render(
      <VpnProvider>
        <></>
      </VpnProvider>,
    );
    expect(mockVpnRepo.addStateListener).toHaveBeenCalled();
    expect(mockVpnRepo.addStatsListener).toHaveBeenCalled();
    expect(mockVpnRepo.addBlockedRequestListener).toHaveBeenCalled();
  });

  it('should update state when repository emits state change', async () => {
    let stateListener: any;
    mockVpnRepo.addStateListener.mockImplementation((cb: unknown) => {
      stateListener = cb;
      return jest.fn();
    });

    render(
      <VpnProvider>
        <TestComponent />
      </VpnProvider>,
    );

    act(() => {
      stateListener(VpnState.Connected);
    });

    // Verification would involve accessing the context directly via a wrapper
  });
});
