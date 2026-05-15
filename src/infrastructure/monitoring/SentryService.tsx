/**
 * SentryService - Sentry initialization and configuration for AirShield.
 *
 * Provides:
 * - Sentry SDK initialization with DSN from environment
 * - Performance tracing integration
 * - Error boundary wrapper component
 * - Breadcrumb logging for VPN events
 *
 * Sentry is only initialized if a valid DSN is provided via environment variables.
 */

import React, { Component, ErrorInfo, ReactNode } from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { SENTRY_DSN, APP_VERSION } from '../../shared/constants/AppConstants';

// ── Sentry Initialization ────────────────────────────────────────────

let sentryInitialized = false;

/**
 * Initialize Sentry for error tracking and performance monitoring.
 * Should be called early in the app lifecycle (e.g., in App.tsx or _layout.tsx).
 *
 * Sentry is only initialized if a valid DSN is available.
 */
export async function initSentry(): Promise<void> {
  if (!SENTRY_DSN) {
    if (__DEV__) console.info('[SentryService] No DSN configured, skipping initialization');
    return;
  }

  try {
    // Dynamic import to avoid bundling Sentry when not needed
    const Sentry = await import('@sentry/react-native');

    Sentry.init({
      dsn: SENTRY_DSN,
      release: `airshield@${APP_VERSION}`,
      environment: __DEV__ ? 'development' : 'production',
      enableAutoSessionTracking: true,
      sessionTrackingIntervalMillis: 30000,

      // Performance monitoring
      tracesSampleRate: __DEV__ ? 1.0 : 0.2,
      profilesSampleRate: __DEV__ ? 1.0 : 0.1,

      // Attach stack traces to all log messages
      attachStacktrace: true,

      // Capture up to 5 breadcrumbs before an error
      maxBreadcrumbs: 50,

      // Don't send PII
      sendDefaultPii: false,

      // Integrations
      integrations: [
        // Sentry.reactNativeTracingIntegration() is auto-configured
      ],

      // Filter out sensitive data
      beforeSend(event) {
        // Scrub any potential PII from event data
        if (event.request) {
          delete event.request.cookies;
          delete event.request.headers;
        }
        return event;
      },
    });

    sentryInitialized = true;
    if (__DEV__) console.info('[SentryService] Initialized successfully');
  } catch (error) {
    if (__DEV__) console.warn('[SentryService] Failed to initialize:', error);
  }
}

/**
 * Check if Sentry has been initialized.
 */
export function isSentryInitialized(): boolean {
  return sentryInitialized;
}

// ── Breadcrumb Helpers ───────────────────────────────────────────────

export type BreadcrumbCategory =
  | 'vpn'
  | 'blocklist'
  | 'filter_rule'
  | 'dns'
  | 'schedule'
  | 'navigation'
  | 'user'
  | 'system';

/**
 * Add a breadcrumb to the Sentry scope for better error context.
 */
export async function addSentryBreadcrumb(
  message: string,
  category: BreadcrumbCategory,
  data?: Record<string, string | number | boolean>,
): Promise<void> {
  if (!sentryInitialized) return;

  try {
    const Sentry = await import('@sentry/react-native');
    Sentry.addBreadcrumb({
      message,
      category,
      data,
      level: 'info',
      timestamp: Date.now() / 1000,
    });
  } catch {
    // Silently fail - breadcrumbs are not critical
  }
}

/**
 * Add VPN-specific breadcrumbs for tracking VPN lifecycle events.
 */
export async function addVpnBreadcrumb(
  event: string,
  details?: Record<string, string | number | boolean>,
): Promise<void> {
  await addSentryBreadcrumb(`VPN: ${event}`, 'vpn', details);
}

// ── Error Boundary ───────────────────────────────────────────────────

interface ErrorBoundaryProps {
  children: ReactNode;
  fallback?: (error: Error, resetError: () => void) => ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

/**
 * Sentry-aware error boundary component.
 * Catches React rendering errors and reports them to Sentry.
 *
 * Usage:
 * ```tsx
 * <SentryErrorBoundary fallback={(error, reset) => <ErrorScreen error={error} onRetry={reset} />}>
 *   <App />
 * </SentryErrorBoundary>
 * ```
 */
export class SentryErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  async componentDidCatch(error: Error, errorInfo: ErrorInfo): Promise<void> {
    if (__DEV__) console.error('[SentryErrorBoundary] Caught error:', error, errorInfo);

    if (sentryInitialized) {
      try {
        const Sentry = await import('@sentry/react-native');
        Sentry.withScope((scope) => {
          scope.setExtras({
            componentStack: errorInfo.componentStack,
          });
          Sentry.captureException(error);
        });
      } catch {
        // Sentry capture failed - we already logged to console
      }
    }
  }

  handleReset = (): void => {
    this.setState({ hasError: false, error: null });
  };

  render(): ReactNode {
    if (this.state.hasError && this.state.error) {
      if (this.props.fallback) {
        return this.props.fallback(this.state.error, this.handleReset);
      }

      return <DefaultErrorFallback error={this.state.error} onRetry={this.handleReset} />;
    }

    return this.props.children;
  }
}

// ── Default Error Fallback ───────────────────────────────────────────

interface DefaultErrorFallbackProps {
  error: Error;
  onRetry: () => void;
}

// Fallback strings since i18n might not be available yet when catching root errors
const FALLBACK_STRINGS = {
  title: 'Something went wrong',
  message: 'AirShield encountered an unexpected error. Please try again.',
  button: 'Try Again'
};

function DefaultErrorFallback({ error, onRetry }: DefaultErrorFallbackProps) {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>{FALLBACK_STRINGS.title}</Text>
      <Text style={styles.message}>{FALLBACK_STRINGS.message}</Text>
      {__DEV__ && (
        <Text style={styles.debugInfo} numberOfLines={10}>
          {error.message}
        </Text>
      )}
      <Pressable style={styles.button} onPress={onRetry}>
        <Text style={styles.buttonText}>{FALLBACK_STRINGS.button}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
    backgroundColor: '#ffffff',
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    color: '#1a1a1a',
    marginBottom: 8,
  },
  message: {
    fontSize: 14,
    color: '#666666',
    textAlign: 'center',
    marginBottom: 24,
  },
  debugInfo: {
    fontSize: 12,
    color: '#999999',
    fontFamily: 'monospace',
    marginBottom: 24,
    maxWidth: '100%',
  },
  button: {
    backgroundColor: '#10b981',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  buttonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
  },
});
