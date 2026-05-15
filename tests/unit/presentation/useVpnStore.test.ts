import { VpnState } from '@/domain/types/enums';
import { VpnStats } from '@/domain/entities/VpnStats';
import { VpnConfig } from '@/domain/entities/VpnConfig';

describe('useVpnStore', () => {
  let useVpnStore: any;

  beforeEach(() => {
    jest.resetModules();

    // Re-mock MMKV
    jest.mock('react-native-mmkv', () => ({
      MMKV: jest.fn().mockImplementation(() => {
        const storage = new Map();
        return {
          getString: jest.fn((key) => storage.get(key)),
          set: jest.fn((key, value) => { storage.set(key, value); }),
          getBoolean: jest.fn((key) => storage.get(key)),
          getNumber: jest.fn((key) => storage.get(key)),
          delete: jest.fn((key) => { storage.delete(key); }),
          getAllKeys: jest.fn(() => Array.from(storage.keys())),
          clearAll: jest.fn(() => { storage.clear(); }),
          contains: jest.fn((key) => storage.has(key)),
        };
      }),
    }));

    const storeModule = require('@/presentation/view-models/useVpnStore');
    useVpnStore = storeModule.useVpnStore;
  });

  describe('initial state', () => {
    it('should have correct default values', () => {
      const state = useVpnStore.getState();
      expect(state.isActive).toBe(false);
      expect(state.vpnState).toBe(VpnState.Disconnected);
    });
  });

  describe('startVpn()', () => {
    it('should set isConnecting to true', () => {
      useVpnStore.getState().startVpn();
      const state = useVpnStore.getState();
      expect(state.isConnecting).toBe(true);
      expect(state.vpnState).toBe(VpnState.Connecting);
    });
  });

  describe('setVpnState()', () => {
    it('should handle Connected state', () => {
      useVpnStore.getState().setVpnState(VpnState.Connected);
      const state = useVpnStore.getState();
      expect(state.isActive).toBe(true);
      expect(state.vpnState).toBe(VpnState.Connected);
      expect(state.connectedAt).not.toBeNull();
    });
  });

  describe('updateStats()', () => {
    it('should update stats in store', () => {
      const statsResult = VpnStats.create({
        blockedCount: 100,
        totalRequests: 500,
        bytesSaved: 10000,
        activeConnections: 5,
      });
      if (statsResult.ok) {
        useVpnStore.getState().updateStats(statsResult.value);
        expect(useVpnStore.getState().stats.blockedCount).toBe(100);
      }
    });
  });
});
