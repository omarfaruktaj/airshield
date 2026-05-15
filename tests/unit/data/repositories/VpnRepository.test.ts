import { VpnRepository } from '@/data/repositories/VpnRepository';
import { VpnConfig } from '@/domain/entities/VpnConfig';
import { VpnState, DnsEncryption } from '@/domain/types/enums';
import { StatsStorage } from '@/data/local/StatsStorage';
import { MmkvStorage } from '@/data/local/MmkvStorage';

// Mock expo-notifications
jest.mock('expo-notifications', () => ({
  setNotificationHandler: jest.fn(),
  setNotificationChannelAsync: jest.fn(),
  scheduleNotificationAsync: jest.fn(),
}));

// Mock the VpnModule
jest.mock('@/modules/expo-vpn-local', () => ({
  __esModule: true,
  default: {
    startVpn: jest.fn(() => Promise.resolve()),
    stopVpn: jest.fn(() => Promise.resolve()),
    isVpnActive: jest.fn(() => Promise.resolve(false)),
    getState: jest.fn(() => Promise.resolve('disconnected')),
    requestVpnPermission: jest.fn(() => Promise.resolve(true)),
    getModuleSource: jest.fn(() => 'native'),
    updateFilterRules: jest.fn(() => Promise.resolve()),
    onStateChange: jest.fn(() => ({ remove: jest.fn() })),
    onStatsUpdate: jest.fn(() => ({ remove: jest.fn() })),
    onBlockedRequest: jest.fn(() => ({ remove: jest.fn() })),
  },
}));

// Mock DI and StatsRepository
const mockStatsRepo = {
  getStats: jest.fn().mockResolvedValue({ ok: true, value: { blockedCount: 10, bytesSaved: 100 } })
};

jest.mock('@/infrastructure/di/ServiceContainer', () => ({
  getServiceContainer: jest.fn(() => ({
    getStatsRepository: () => mockStatsRepo
  }))
}));

import VpnModule from '@/modules/expo-vpn-local';

describe('VpnRepository', () => {
  let repository: VpnRepository;
  let statsMmkv: MmkvStorage;

  beforeEach(() => {
    jest.clearAllMocks();
    statsMmkv = new MmkvStorage('test_vpn_stats');
    const statsStorage = new StatsStorage(statsMmkv);
    repository = new VpnRepository(statsStorage, mockStatsRepo as any);
    
    // Default mock behaviors
    (VpnModule.getModuleSource as jest.Mock).mockReturnValue('native');
    (VpnModule.isVpnActive as jest.Mock).mockResolvedValue(false);
  });

  afterEach(() => {
    statsMmkv.clear();
  });

  // ── Start VPN ────────────────────────────────────────────────────────

  describe('startVpn()', () => {
    it('should start VPN with config', async () => {
      const config = VpnConfig.create({});
      
      if (config.ok) {
        const result = await repository.startVpn(config.value);
        expect(result.ok).toBe(true);
        expect(VpnModule.startVpn).toHaveBeenCalledTimes(1);
      }
    });

    it('should pass config properties to native module', async () => {
      const config = VpnConfig.create({ encryption: DnsEncryption.Doh });
      
      if (config.ok) {
        await repository.startVpn(config.value);
        const configArg = (VpnModule.startVpn as jest.Mock).mock.calls[0][0];
        expect(configArg.encryption).toBe(DnsEncryption.Doh);
        expect(configArg.dnsServers).toEqual(VpnConfig.DEFAULT_DNS_SERVERS);
      }
    });

    it('should return error when native module throws', async () => {
      (VpnModule.startVpn as jest.Mock).mockRejectedValueOnce(new Error('VPN start failed'));

      const config = VpnConfig.create({});
      
      if (config.ok) {
        const result = await repository.startVpn(config.value);
        expect(result.ok).toBe(false);
      }
    });
  });

  // ── Stop VPN ─────────────────────────────────────────────────────────

  describe('stopVpn()', () => {
    it('should stop the VPN', async () => {
      const result = await repository.stopVpn();

      expect(result.ok).toBe(true);
      expect(VpnModule.stopVpn).toHaveBeenCalledTimes(1);
    });

    it('should return error when native module throws', async () => {
      (VpnModule.stopVpn as jest.Mock).mockRejectedValueOnce(new Error('Stop failed'));

      const result = await repository.stopVpn();

      expect(result.ok).toBe(false);
    });
  });

  // ── Get Stats ────────────────────────────────────────────────────────

  describe('getStats()', () => {
    it('should return stats from StatsRepository', async () => {
      const result = await repository.getStats();
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value.blockedCount).toBe(10);
      }
    });
  });

  // ── Is Active ────────────────────────────────────────────────────────

  describe('isActive()', () => {
    it('should return false when VPN is not active', async () => {
      (VpnModule.isVpnActive as jest.Mock).mockResolvedValueOnce(false);

      const active = await repository.isActive();
      expect(active).toBe(false);
    });

    it('should return true when VPN is active', async () => {
      (VpnModule.isVpnActive as jest.Mock).mockResolvedValueOnce(true);

      const active = await repository.isActive();
      expect(active).toBe(true);
    });
  });

  // ── Get State ────────────────────────────────────────────────────────

  describe('getState()', () => {
    it('should return current VPN state', async () => {
      (VpnModule.getState as jest.Mock).mockResolvedValueOnce(VpnState.Disconnected);

      const state = await repository.getState();
      expect(state).toBe(VpnState.Disconnected);
    });
  });

  // ── Update Config ────────────────────────────────────────────────────

  describe('updateConfig()', () => {
    it('should use updateFilterRules when VPN is active', async () => {
      (VpnModule.isVpnActive as jest.Mock).mockResolvedValueOnce(true);

      const config = VpnConfig.create({});
      
      if (config.ok) {
        const result = await repository.updateConfig(config.value);
        expect(result.ok).toBe(true);
        if (result.ok) {
          expect(result.value.needsRestart).toBe(false);
        }
        expect(VpnModule.updateFilterRules).toHaveBeenCalledTimes(1);
      }
    });

    it('should fall back to full start when VPN is not active', async () => {
      (VpnModule.isVpnActive as jest.Mock).mockResolvedValueOnce(false);

      const config = VpnConfig.create({});
      
      if (config.ok) {
        const result = await repository.updateConfig(config.value);
        expect(result.ok).toBe(true);
        if (result.ok) {
          expect(result.value.needsRestart).toBe(true);
        }
        expect(VpnModule.startVpn).toHaveBeenCalledTimes(1);
      }
    });
  });

  // ── Request Permission ───────────────────────────────────────────────

  describe('requestPermission()', () => {
    it('should return true when permission granted', async () => {
      (VpnModule.requestVpnPermission as jest.Mock).mockResolvedValueOnce(true);

      const result = await repository.requestPermission();

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value).toBe(true);
      }
    });

    it('should return error when permission denied', async () => {
      (VpnModule.requestVpnPermission as jest.Mock).mockResolvedValueOnce(false);

      const result = await repository.requestPermission();

      expect(result.ok).toBe(false);
    });
  });

  // ── Event Listeners ──────────────────────────────────────────────────

  describe('event listeners', () => {
    it('should register state listener and return unsubscribe function', () => {
      const listener = jest.fn();
      const unsubscribe = repository.addStateListener(listener);

      expect(VpnModule.onStateChange).toHaveBeenCalledWith(listener);
      expect(typeof unsubscribe).toBe('function');
    });

    it('should register stats listener and return unsubscribe function', () => {
      const listener = jest.fn();
      const unsubscribe = repository.addStatsListener(listener);

      expect(VpnModule.onStatsUpdate).toHaveBeenCalledWith(listener);
      expect(typeof unsubscribe).toBe('function');
    });
  });
});
