import * as SecureStore from 'expo-secure-store';

/**
 * Secure storage wrapper using expo-secure-store.
 * Designed for sensitive data: VPN credentials, DoH API keys, etc.
 *
 * Values stored here are encrypted by the platform keystore / Keychain.
 */
export class SecureStorage {
  /**
   * Save a value securely.
   */
  async save(key: string, value: string): Promise<void> {
    await SecureStore.setItemAsync(key, value);
  }

  /**
   * Retrieve a value. Returns null if not found.
   */
  async get(key: string): Promise<string | null> {
    return SecureStore.getItemAsync(key);
  }

  /**
   * Delete a value.
   */
  async delete(key: string): Promise<void> {
    await SecureStore.deleteItemAsync(key);
  }

  /**
   * Check if a key exists.
   */
  async has(key: string): Promise<boolean> {
    const value = await SecureStore.getItemAsync(key);
    return value !== null;
  }
}

/** Singleton */
export const secureStorage = new SecureStorage();
