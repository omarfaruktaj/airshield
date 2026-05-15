import { SecureStorage } from '@/data/local/SecureStorage';
import * as SecureStore from 'expo-secure-store';

// Mock expo-secure-store
jest.mock('expo-secure-store', () => ({
  setItemAsync: jest.fn(),
  getItemAsync: jest.fn(),
  deleteItemAsync: jest.fn(),
}));

describe('SecureStorage', () => {
  let storage: SecureStorage;

  beforeEach(() => {
    storage = new SecureStorage();
    jest.clearAllMocks();
  });

  // ── Save ─────────────────────────────────────────────────────────────

  describe('save()', () => {
    it('should store a value securely', async () => {
      await storage.save('test-key', 'test-value');

      expect(SecureStore.setItemAsync).toHaveBeenCalledWith('test-key', 'test-value');
    });

    it('should overwrite existing value', async () => {
      await storage.save('test-key', 'value1');
      await storage.save('test-key', 'value2');

      expect(SecureStore.setItemAsync).toHaveBeenCalledTimes(2);
      expect(SecureStore.setItemAsync).toHaveBeenLastCalledWith('test-key', 'value2');
    });
  });

  // ── Get ──────────────────────────────────────────────────────────────

  describe('get()', () => {
    it('should retrieve a stored value', async () => {
      (SecureStore.getItemAsync as jest.Mock).mockResolvedValueOnce('stored-value');

      const value = await storage.get('test-key');

      expect(SecureStore.getItemAsync).toHaveBeenCalledWith('test-key');
      expect(value).toBe('stored-value');
    });

    it('should return null for non-existent key', async () => {
      (SecureStore.getItemAsync as jest.Mock).mockResolvedValueOnce(null);

      const value = await storage.get('nonexistent-key');

      expect(value).toBeNull();
    });
  });

  // ── Delete ───────────────────────────────────────────────────────────

  describe('delete()', () => {
    it('should delete a stored value', async () => {
      await storage.delete('test-key');

      expect(SecureStore.deleteItemAsync).toHaveBeenCalledWith('test-key');
    });

    it('should not throw when deleting non-existent key', async () => {
      await expect(storage.delete('nonexistent-key')).resolves.not.toThrow();
    });
  });

  // ── Has ──────────────────────────────────────────────────────────────

  describe('has()', () => {
    it('should return true when key exists', async () => {
      (SecureStore.getItemAsync as jest.Mock).mockResolvedValueOnce('value');

      const exists = await storage.has('test-key');

      expect(exists).toBe(true);
    });

    it('should return false when key does not exist', async () => {
      (SecureStore.getItemAsync as jest.Mock).mockResolvedValueOnce(null);

      const exists = await storage.has('test-key');

      expect(exists).toBe(false);
    });
  });
});
