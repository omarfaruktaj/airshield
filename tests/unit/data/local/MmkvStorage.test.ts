import { MmkvStorage } from '@/data/local/MmkvStorage';

// The MMKV mock is already set up in jest.setup.js
// It uses an in-memory Map to simulate storage.

describe('MmkvStorage', () => {
  let storage: MmkvStorage;

  beforeEach(() => {
    storage = new MmkvStorage('test_storage');
  });

  // ── String Operations ───────────────────────────────────────────────

  describe('string operations', () => {
    it('should store and retrieve a string value', () => {
      storage.setString('name', 'AirShield');
      expect(storage.getString('name')).toBe('AirShield');
    });

    it('should return undefined for non-existent key', () => {
      expect(storage.getString('nonexistent')).toBeUndefined();
    });

    it('should overwrite existing string value', () => {
      storage.setString('key', 'value1');
      storage.setString('key', 'value2');
      expect(storage.getString('key')).toBe('value2');
    });

    it('should handle empty string values', () => {
      storage.setString('empty', '');
      expect(storage.getString('empty')).toBe('');
    });
  });

  // ── Boolean Operations ──────────────────────────────────────────────

  describe('boolean operations', () => {
    it('should store and retrieve a boolean value', () => {
      storage.setBoolean('enabled', true);
      expect(storage.getBoolean('enabled')).toBe(true);
    });

    it('should store false correctly', () => {
      storage.setBoolean('disabled', false);
      expect(storage.getBoolean('disabled')).toBe(false);
    });

    it('should return undefined for non-existent boolean key', () => {
      expect(storage.getBoolean('nonexistent')).toBeUndefined();
    });
  });

  // ── Number Operations ───────────────────────────────────────────────

  describe('number operations', () => {
    it('should store and retrieve a number value', () => {
      storage.setNumber('count', 42);
      expect(storage.getNumber('count')).toBe(42);
    });

    it('should store zero correctly', () => {
      storage.setNumber('zero', 0);
      expect(storage.getNumber('zero')).toBe(0);
    });

    it('should store floating point numbers', () => {
      storage.setNumber('rate', 3.14);
      expect(storage.getNumber('rate')).toBe(3.14);
    });

    it('should return undefined for non-existent number key', () => {
      expect(storage.getNumber('nonexistent')).toBeUndefined();
    });
  });

  // ── Object Operations ───────────────────────────────────────────────

  describe('object operations', () => {
    it('should store and retrieve a JSON-serialized object', () => {
      const data = { name: 'AirShield', version: 1 };
      storage.setObject('config', data);
      expect(storage.getObject('config')).toEqual(data);
    });

    it('should store and retrieve nested objects', () => {
      const data = {
        vpn: { enabled: true, dns: ['1.1.1.1'] },
        theme: 'dark',
      };
      storage.setObject('settings', data);
      expect(storage.getObject('settings')).toEqual(data);
    });

    it('should return undefined for non-existent object key', () => {
      expect(storage.getObject('nonexistent')).toBeUndefined();
    });

    it('should return undefined for corrupted JSON', () => {
      // Manually store invalid JSON through the mock
      storage.setString('bad', 'not-json{');
      expect(storage.getObject('bad')).toBeUndefined();
    });

    it('should store arrays correctly', () => {
      const list = ['item1', 'item2', 'item3'];
      storage.setObject('list', list);
      expect(storage.getObject('list')).toEqual(list);
    });
  });

  // ── Delete Operations ───────────────────────────────────────────────

  describe('delete operations', () => {
    it('should delete a specific key', () => {
      storage.setString('toDelete', 'value');
      storage.delete('toDelete');
      expect(storage.getString('toDelete')).toBeUndefined();
    });

    it('should not affect other keys when deleting', () => {
      storage.setString('keep', 'value');
      storage.setString('remove', 'value');
      storage.delete('remove');
      expect(storage.getString('keep')).toBe('value');
    });
  });

  // ── Clear Operations ────────────────────────────────────────────────

  describe('clear operations', () => {
    it('should clear all stored data', () => {
      storage.setString('key1', 'val1');
      storage.setNumber('key2', 42);
      storage.setBoolean('key3', true);
      storage.clear();

      expect(storage.getString('key1')).toBeUndefined();
      expect(storage.getNumber('key2')).toBeUndefined();
      expect(storage.getBoolean('key3')).toBeUndefined();
    });
  });

  // ── Key Inspection ──────────────────────────────────────────────────

  describe('key inspection', () => {
    it('should return all stored keys', () => {
      storage.setString('key1', 'val1');
      storage.setString('key2', 'val2');
      const keys = storage.getAllKeys();

      expect(keys).toContain('key1');
      expect(keys).toContain('key2');
    });

    it('should check if a key exists', () => {
      storage.setString('exists', 'val');
      expect(storage.contains('exists')).toBe(true);
      expect(storage.contains('nonexistent')).toBe(false);
    });
  });

  // ── Type-Safe Operations ────────────────────────────────────────────

  describe('type safety', () => {
    it('should handle different types for same key independently', () => {
      // In real MMKV, setting a key overwrites regardless of type
      // Our mock follows the same behavior
      storage.setString('key', 'string');
      storage.setNumber('key', 42);
      // After setting as number, getString should return the number as string or undefined
      expect(storage.getNumber('key')).toBe(42);
    });

    it('should handle large objects', () => {
      const largeData = {
        items: Array.from({ length: 1000 }, (_, i) => ({
          id: i,
          domain: `domain${i}.example.com`,
        })),
      };
      storage.setObject('large', largeData);
      expect(storage.getObject('large')).toEqual(largeData);
    });
  });
});
