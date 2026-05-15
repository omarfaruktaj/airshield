/**
 * ServiceContext - React context that provides the ServiceContainer to the component tree.
 *
 * Wrap your root component with <ServiceProvider> to make the container
 * available throughout the app via the useServiceContainer hook.
 */

import React, { createContext, useContext, useMemo } from 'react';
import { ServiceContainer, getServiceContainer } from './ServiceContainer';

// ── Context ──────────────────────────────────────────────────────────

const ServiceContext = createContext<ServiceContainer | null>(null);

ServiceContext.displayName = 'ServiceContext';

// ── Provider Props ───────────────────────────────────────────────────

interface ServiceProviderProps {
  /** Pre-built ServiceContainer. Takes precedence over default. */
  container?: ServiceContainer;
  children: React.ReactNode;
}

// ── Provider ─────────────────────────────────────────────────────────

/**
 * Provides the ServiceContainer to the React component tree.
 *
 * Usage:
 * ```tsx
 * <ServiceProvider>
 *   <App />
 * </ServiceProvider>
 * ```
 */
export function ServiceProvider({
  container,
  children,
}: ServiceProviderProps) {
  const containerInstance = useMemo(() => {
    if (container) return container;
    return getServiceContainer();
  }, [container]);

  return (
    <ServiceContext.Provider value={containerInstance}>
      {children}
    </ServiceContext.Provider>
  );
}

// ── Hook ─────────────────────────────────────────────────────────────

/**
 * Access the ServiceContainer from any component within the ServiceProvider.
 *
 * Throws if used outside of a ServiceProvider.
 */
export function useServiceContainer(): ServiceContainer {
  const container = useContext(ServiceContext);

  if (!container) {
    throw new Error(
      'useServiceContainer must be used within a <ServiceProvider>. ' +
        'Wrap your root component with <ServiceProvider>.',
    );
  }

  return container;
}

// ── Export ────────────────────────────────────────────────────────────

export { ServiceContext };
