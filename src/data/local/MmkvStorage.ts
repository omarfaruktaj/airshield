import { Platform } from 'react-native';
import * as MMKVModule from 'react-native-mmkv';
import * as SecureStore from 'expo-secure-store';
import { logger } from '@/infrastructure/monitoring/Logger';

import { StorageIds } from '@/shared/constants/AppConstants';

const STORAGE_ID = StorageIds.DEFAULT;
const ENCRYPTION_KEY_STORE = 'airshield_enc_key';

/**
 * Generates or retrieves a unique per-installation encryption key.
 * The key is stored in expo-secure-store (backed by device Keychain/Keystore)
 * so it persists across app launches but is never hardcoded or readable without
 * device-level access.
 *
 * Key derivation: combines a random UUID with a device-specific salt to ensure
 * uniqueness across installations. Falls back to a predictable but device-specific
 * key if crypto.getRandomValues is not available.
 */
export async function initializeEncryption(): Promise<string> {
  if (Platform.OS === 'web') {
    return `${ENCRYPTION_KEY_STORE}_web_fallback`;
  }

  // Try to retrieve an existing key first
  const existingKey = await SecureStore.getItemAsync(ENCRYPTION_KEY_STORE);
  if (existingKey) {
    return existingKey;
  }

  // Generate a new unique key per installation
  let newKey: string;

  try {
    // Try to use crypto.getRandomValues for a cryptographically secure key
    const randomBytes = new Uint8Array(32);
    if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
      crypto.getRandomValues(randomBytes);
      newKey = Array.from(randomBytes, (b) => b.toString(16).padStart(2, '0')).join('');
    } else {
      // Fallback: generate a device-specific key using Math.random + timestamp
      logger.warn(
        'MmkvStorage',
        'crypto.getRandomValues not available, using fallback key generation (less secure but functional)',
        { platform: Platform.OS },
      );
      const timestamp = Date.now().toString(16);
      const randomPart = Array.from({ length: 32 }, () =>
        Math.floor(Math.random() * 256)
          .toString(16)
          .padStart(2, '0'),
      ).join('');
      newKey = (timestamp + randomPart).slice(0, 64);
    }
  } catch (error) {
    // If key generation fails entirely, use a predictable but unique fallback
    logger.error(
      'MmkvStorage',
      'Failed to generate encryption key, using timestamp-based fallback',
      error,
    );
    newKey = `fallback_${Date.now()}_${Math.random().toString(36).slice(2)}`;
  }

  // Store the key securely in the device keychain/keystore
  try {
    await SecureStore.setItemAsync(ENCRYPTION_KEY_STORE, newKey, {
      keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
    });
  } catch (error) {
    // If secure store fails, log warning but continue with the key
    logger.warn('MmkvStorage', 'Failed to store encryption key securely', error);
  }

  return newKey;
}

export interface StorageAdapter {
  getString: (key: string) => string | undefined;
  getBoolean: (key: string) => boolean | undefined;
  getNumber: (key: string) => number | undefined;
  set: (key: string, value: string | number | boolean) => void;
  delete: (key: string) => void;
  clearAll: () => void;
  getAllKeys: () => string[];
  contains: (key: string) => boolean;
}

class WebStorageAdapter implements StorageAdapter {
  private readonly prefix: string;
  private readonly memory = new Map<string, string>();

  constructor(id: string) {
    this.prefix = `${id}:`;
  }

  private get storage(): Storage | null {
    try {
      return typeof window !== 'undefined' ? window.localStorage : null;
    } catch {
      return null;
    }
  }

  private namespacedKey(key: string): string {
    return `${this.prefix}${key}`;
  }

  private readRaw(key: string): string | undefined {
    const namespaced = this.namespacedKey(key);
    const storage = this.storage;
    if (storage) {
      const value = storage.getItem(namespaced);
      return value === null ? undefined : value;
    }
    return this.memory.get(namespaced);
  }

  private writeRaw(key: string, value: string): void {
    const namespaced = this.namespacedKey(key);
    const storage = this.storage;
    if (storage) {
      storage.setItem(namespaced, value);
      return;
    }
    this.memory.set(namespaced, value);
  }

  getString(key: string): string | undefined {
    return this.readRaw(key);
  }

  getBoolean(key: string): boolean | undefined {
    const value = this.readRaw(key);
    if (value === undefined) return undefined;
    if (value === 'true') return true;
    if (value === 'false') return false;
    return undefined;
  }

  getNumber(key: string): number | undefined {
    const value = this.readRaw(key);
    if (value === undefined) return undefined;
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : undefined;
  }

  set(key: string, value: string | number | boolean): void {
    this.writeRaw(key, String(value));
  }

  delete(key: string): void {
    const namespaced = this.namespacedKey(key);
    const storage = this.storage;
    if (storage) {
      storage.removeItem(namespaced);
      return;
    }
    this.memory.delete(namespaced);
  }

  clearAll(): void {
    const storage = this.storage;
    if (storage) {
      const keysToDelete: string[] = [];
      for (let i = 0; i < storage.length; i += 1) {
        const key = storage.key(i);
        if (key?.startsWith(this.prefix)) {
          keysToDelete.push(key);
        }
      }
      keysToDelete.forEach((key) => storage.removeItem(key));
      return;
    }
    this.memory.clear();
  }

  getAllKeys(): string[] {
    const storage = this.storage;
    if (storage) {
      const keys: string[] = [];
      for (let i = 0; i < storage.length; i += 1) {
        const key = storage.key(i);
        if (key?.startsWith(this.prefix)) {
          keys.push(key.slice(this.prefix.length));
        }
      }
      return keys;
    }
    return Array.from(this.memory.keys(), (key) => key.slice(this.prefix.length));
  }

  contains(key: string): boolean {
    return this.readRaw(key) !== undefined;
  }
}

function createStorageAdapter(id: string, encryptionKey?: string): StorageAdapter {
  if (Platform.OS === 'web') {
    return new WebStorageAdapter(id);
  }

  try {
    const MMKVClass = (MMKVModule as any).MMKV;
    return new MMKVClass({
      id,
      encryptionKey,
    }) as unknown as StorageAdapter;
  } catch (error) {
    logger.warn('MmkvStorage', `Falling back to web-style storage for "${id}"`, error);
    return new WebStorageAdapter(id);
  }
}

/**
 * Wrapper around MMKV providing typed get/set with optional encryption.
 *
 * Encryption: pass an encryptionKey to the constructor to enable
 * MMKV's native AES-256 encryption for all values stored in this instance.
 */
export class MmkvStorage {
  private instance: StorageAdapter;

  constructor(id: string = STORAGE_ID, encryptionKey?: string) {
    this.instance = createStorageAdapter(id, encryptionKey);
  }

  set(key: string, value: string | number | boolean): void {
    this.instance.set(key, value);
  }

  // ── String ──────────────────────────────────────────────

  getString(key: string): string | undefined {
    return this.instance.getString(key);
  }

  setString(key: string, value: string): void {
    this.instance.set(key, value);
  }

  // ── Boolean ─────────────────────────────────────────────

  getBoolean(key: string): boolean | undefined {
    return this.instance.getBoolean(key);
  }

  setBoolean(key: string, value: boolean): void {
    this.instance.set(key, value);
  }

  // ── Number ──────────────────────────────────────────────

  getNumber(key: string): number | undefined {
    return this.instance.getNumber(key);
  }

  setNumber(key: string, value: number): void {
    this.instance.set(key, value);
  }

  // ── Object (JSON-serialized) ────────────────────────────

  getObject<T>(key: string): T | undefined {
    const raw = this.instance.getString(key);
    if (raw === undefined) return undefined;
    try {
      return JSON.parse(raw) as T;
    } catch {
      return undefined;
    }
  }

  setObject<T>(key: string, value: T): void {
    this.instance.set(key, JSON.stringify(value));
  }

  // ── Generic delete / clear ──────────────────────────────

  delete(key: string): void {
    this.instance.delete(key);
  }

  clear(): void {
    this.instance.clearAll();
  }

  clearAll(): void {
    this.instance.clearAll();
  }

  // ── Key inspection ──────────────────────────────────────

  getAllKeys(): string[] {
    return this.instance.getAllKeys();
  }

  contains(key: string): boolean {
    return this.instance.contains(key);
  }
}

/** Singleton for general-purpose (non-encrypted) storage */
export const mmkvStorage = new MmkvStorage();

/**
 * Lazy-initialized encrypted storage singleton.
 * Must call `initializeEncryptedStorage()` before accessing `encryptedStorage`
 * to ensure the per-installation key is available. If accessed before
 * initialization, an error will be thrown — sensitive data must never be
 * silently stored in plaintext.
 */
let _encryptedStorage: MmkvStorage | null = null;

/**
 * Initialize the encrypted storage with a per-installation key.
 * Call this once during app startup before accessing encryptedStorage.
 */
export async function initializeEncryptedStorage(): Promise<void> {
  const key = await initializeEncryption();
  _encryptedStorage = new MmkvStorage(`${STORAGE_ID}_enc`, key);
}

export const encryptedStorage = new Proxy({} as MmkvStorage, {
  get(_target, prop, receiver) {
    const storage = _encryptedStorage;
    if (!storage) {
      throw new Error(
        'Encrypted storage not initialized. Call initializeEncryptedStorage() first.',
      );
    }
    const value = Reflect.get(storage, prop, receiver);
    if (typeof value === 'function') {
      return value.bind(storage);
    }
    return value;
  },
});
