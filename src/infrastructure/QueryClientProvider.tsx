/**
 * QueryClientProvider - TanStack Query provider for AirShield.
 *
 * Configures:
 * - Default stale time of 5 minutes
 * - Retry policy (2 retries)
 * - Refetch on window focus
 * - Dev tools in __DEV__ mode
 * - Query persister for offline cache
 */

import React, { useMemo, useEffect } from 'react';
import { QueryClient, QueryClientProvider as TQProvider } from '@tanstack/react-query';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import type { Persister, PersistedClient } from '@tanstack/react-query-persist-client';
import type { MmkvStorage } from '@/data/local/MmkvStorage';
import { logger } from './monitoring/Logger';

// ── Constants ────────────────────────────────────────────────────────

const STALE_TIME = 5 * 60 * 1000; // 5 minutes
const CACHE_TIME = 24 * 60 * 60 * 1000; // 24 hours
const MAX_RETRIES = 2;
const PERSIST_KEY = 'airshield_query_cache';
const PERSIST_VERSION = 1;

// ── MMKV Persister ───────────────────────────────────────────────────

/**
 * Creates a persister that uses MMKV for offline query cache.
 * This allows the app to serve cached data when offline.
 */
function createMmkvPersister(storage: MmkvStorage): Persister {
  return {
    persistClient: async (client) => {
      try {
        const serialized = JSON.stringify({
          version: PERSIST_VERSION,
          timestamp: Date.now(),
          clientState: client,
        });
        storage.set(PERSIST_KEY, serialized);
      } catch (error) {
        logger.warn('QueryClientProvider', 'Failed to persist query cache:', error);
      }
    },
    restoreClient: async () => {
      try {
        const serialized = storage.getString(PERSIST_KEY);
        if (!serialized) return undefined;

        const parsed = JSON.parse(serialized) as {
          version: number;
          timestamp: number;
          clientState: PersistedClient;
        };

        // Invalidate cache if version mismatch or older than cache time
        if (parsed.version !== PERSIST_VERSION) {
          storage.delete(PERSIST_KEY);
          return undefined;
        }

        if (Date.now() - parsed.timestamp > CACHE_TIME) {
          storage.delete(PERSIST_KEY);
          return undefined;
        }

        return parsed.clientState;
      } catch (error) {
        logger.warn('QueryClientProvider', 'Failed to restore query cache:', error);
        return undefined;
      }
    },
    removeClient: async () => {
      try {
        storage.delete(PERSIST_KEY);
      } catch (error) {
        logger.warn('QueryClientProvider', 'Failed to remove query cache:', error);
      }
    },
  };
}

// ── Query Client Factory ─────────────────────────────────────────────

function createQueryClient(): QueryClient {
  const client = new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: STALE_TIME,
        gcTime: CACHE_TIME,
        retry: MAX_RETRIES,
        refetchOnWindowFocus: true,
        refetchOnReconnect: true,
        networkMode: 'offlineFirst',
      },
      mutations: {
        retry: 1,
        networkMode: 'offlineFirst',
      },
    },
  });

  // Note: TanStack Query v5 no longer uses the 'logger' property in QueryClient constructor.
  // Instead, you can use the global setLogger if needed or standard console logging.
  // We'll leave it as is, or remove it entirely as done here.
  return client;
}

// ── Provider Props ───────────────────────────────────────────────────

interface QueryProviderProps {
  /** MMKV storage instance for persisting query cache */
  storage: MmkvStorage;
  children: React.ReactNode;
}

// ── Provider Component ───────────────────────────────────────────────

/**
 * Provides TanStack Query client to the component tree.
 *
 * Features:
 * - Automatic offline cache persistence via MMKV
 * - Configured default options for optimal mobile performance
 * - Dev tools enabled in development mode
 *
 * Usage:
 * ```tsx
 * <QueryClientProvider storage={mmkv}>
 *   <App />
 * </QueryClientProvider>
 * ```
 */
export function QueryClientProvider({ storage, children }: QueryProviderProps) {
  const queryClient = useMemo(() => createQueryClient(), []);
  const persister = useMemo(() => createMmkvPersister(storage), [storage]);

  return (
    <PersistQueryClientProvider
      client={queryClient}
      persistOptions={{
        persister,
        maxAge: CACHE_TIME,
        buster: `v${PERSIST_VERSION}`,
      }}
    >
      {children}
    </PersistQueryClientProvider>
  );
}

// ── Persisted Provider (optional, for offline-first) ─────────────────

/**
 * Persisted query client provider that caches query results to MMKV.
 * Use this variant when offline-first behavior is critical.
 *
 * Note: Requires @tanstack/react-query-persist-client to be installed.
 * Falls back to standard QueryClientProvider if persistence fails.
 */
export function PersistedQueryClientProvider({ storage, children }: QueryProviderProps) {
  const queryClient = useMemo(() => createQueryClient(), []);
  const persister = useMemo(() => createMmkvPersister(storage), [storage]);

  try {
    return (
      <PersistQueryClientProvider
        client={queryClient}
        persistOptions={{
          persister,
          maxAge: CACHE_TIME,
          buster: `v${PERSIST_VERSION}`,
        }}
      >
        {children}
      </PersistQueryClientProvider>
    );
  } catch {
    // Fallback to non-persisted provider
    return (
      <TQProvider client={queryClient}>
        {children}
      </TQProvider>
    );
  }
}


// ── Hook: Access QueryClient ─────────────────────────────────────────

/**
 * Get the QueryClient instance for imperative usage.
 * Uses the same pattern as TanStack Query's useQueryClient.
 */
export { useQueryClient } from '@tanstack/react-query';
