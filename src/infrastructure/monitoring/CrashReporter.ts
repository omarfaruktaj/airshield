/**
 * CrashReporter - Wrapper around Sentry for crash reporting in AirShield.
 *
 * Provides a simplified, stable API for error reporting that abstracts
 * away the Sentry SDK details. If Sentry is not initialized, all
 * operations are no-ops (graceful degradation).
 */

import { isSentryInitialized, addSentryBreadcrumb, BreadcrumbCategory } from './SentryService';

// ── Types ────────────────────────────────────────────────────────────

export interface CrashReportContext {
  tags?: Record<string, string>;
  extras?: Record<string, string | number | boolean>;
  user?: {
    id?: string;
    email?: string;
    username?: string;
  };
}

// ── Crash Reporter ───────────────────────────────────────────────────

/**
 * Report an error to the crash reporting service.
 *
 * @param error - The error to report
 * @param context - Optional context information (tags, extras, user)
 */
export async function reportError(
  error: Error | unknown,
  context?: CrashReportContext,
): Promise<void> {
  const actualError = error instanceof Error ? error : new Error(String(error));

  if (__DEV__) console.error('[CrashReporter]', actualError);

  if (!isSentryInitialized()) return;

  try {
    const Sentry = await import('@sentry/react-native');

    Sentry.withScope((scope) => {
      // Set tags
      if (context?.tags) {
        for (const [key, value] of Object.entries(context.tags)) {
          scope.setTag(key, value);
        }
      }

      // Set extras
      if (context?.extras) {
        for (const [key, value] of Object.entries(context.extras)) {
          scope.setExtra(key, value);
        }
      }

      // Set user context
      if (context?.user) {
        scope.setUser(context.user);
      }

      // Set error severity
      scope.setLevel('error');

      Sentry.captureException(actualError);
    });
  } catch (captureError) {
    // Even crash reporting failed - just log
    if (__DEV__) console.warn('[CrashReporter] Failed to report error:', captureError);
  }
}

/**
 * Report a non-critical warning/message.
 */
export async function reportWarning(
  message: string,
  context?: Omit<CrashReportContext, 'user'>,
): Promise<void> {
  if (__DEV__) console.warn('[CrashReporter]', message);

  if (!isSentryInitialized()) return;

  try {
    const Sentry = await import('@sentry/react-native');

    Sentry.withScope((scope) => {
      if (context?.tags) {
        for (const [key, value] of Object.entries(context.tags)) {
          scope.setTag(key, value);
        }
      }

      if (context?.extras) {
        for (const [key, value] of Object.entries(context.extras)) {
          scope.setExtra(key, value);
        }
      }

      scope.setLevel('warning');
      Sentry.captureMessage(message);
    });
  } catch {
    // Silently fail
  }
}

/**
 * Add a breadcrumb for better error context.
 * Breadcrumbs are attached to the next captured error.
 *
 * @param message - Breadcrumb message
 * @param category - Breadcrumb category
 * @param data - Optional additional data
 */
export async function addBreadcrumb(
  message: string,
  category: BreadcrumbCategory,
  data?: Record<string, string | number | boolean>,
): Promise<void> {
  await addSentryBreadcrumb(message, category, data);
}

/**
 * Set the current user context for error reports.
 * This helps identify which user experienced an error.
 *
 * ⚠️ Only set non-PII identifiers (e.g., anonymized user IDs).
 *
 * @param user - User identification info, or null to clear
 */
export async function setUser(
  user: { id: string; username?: string } | null,
): Promise<void> {
  if (!isSentryInitialized()) return;

  try {
    const Sentry = await import('@sentry/react-native');

    if (user) {
      Sentry.setUser({ id: user.id, username: user.username });
    } else {
      Sentry.setUser(null);
    }
  } catch {
    // Silently fail
  }
}

/**
 * Clear the current user context.
 */
export async function clearUser(): Promise<void> {
  await setUser(null);
}

/**
 * Set a tag that will be attached to all future error reports.
 *
 * @param key - Tag key
 * @param value - Tag value
 */
export async function setTag(key: string, value: string): Promise<void> {
  if (!isSentryInitialized()) return;

  try {
    const Sentry = await import('@sentry/react-native');
    Sentry.setTag(key, value);
  } catch {
    // Silently fail
  }
}

/**
 * Set extra data that will be attached to all future error reports.
 *
 * @param key - Extra key
 * @param value - Extra value
 */
export async function setExtra(
  key: string,
  value: string | number | boolean,
): Promise<void> {
  if (!isSentryInitialized()) return;

  try {
    const Sentry = await import('@sentry/react-native');
    Sentry.setExtra(key, value);
  } catch {
    // Silently fail
  }
}
