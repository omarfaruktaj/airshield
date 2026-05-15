describe('useSettingsStore', () => {
  let useSettingsStore: any;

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

    const storeModule = require('@/presentation/view-models/useSettingsStore');
    useSettingsStore = storeModule.useSettingsStore;
  });

  describe('initial state', () => {
    it('should have correct default values', () => {
      const state = useSettingsStore.getState();
      expect(state.autoStart).toBe(false);
      expect(state.dnsEncryption).toBe('none');
      expect(state.theme).toBe('system');
    });
  });

  describe('setTheme()', () => {
    it('should update theme', () => {
      useSettingsStore.getState().setTheme('dark');
      expect(useSettingsStore.getState().theme).toBe('dark');
    });
  });

  describe('toggleDnsEncryption()', () => {
    it('should cycle through DNS encryption modes', () => {
      expect(useSettingsStore.getState().dnsEncryption).toBe('none');
      useSettingsStore.getState().toggleDnsEncryption();
      expect(useSettingsStore.getState().dnsEncryption).toBe('doh');
    });
  });

  describe('resetAllSettings()', () => {
    it('should reset all settings to defaults', () => {
      useSettingsStore.getState().setTheme('dark');
      useSettingsStore.getState().resetAllSettings();
      expect(useSettingsStore.getState().theme).toBe('system');
    });
  });
});
