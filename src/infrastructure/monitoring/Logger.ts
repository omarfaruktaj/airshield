/**
 * Logger - Structured logging utility for AirShield.
 *
 * Replaces console.* calls throughout the codebase with a proper logger
 * that integrates with CrashReporter for breadcrumbs and error reporting.
 * Development-only logging is gated behind __DEV__.
 */

import * as CrashReporter from './CrashReporter';
import type { BreadcrumbCategory } from './SentryService';

type LogLevel = 'debug' | 'info' | 'warn' | 'error';

class Logger {
  private isDev = __DEV__;

  debug(context: string, message: string, data?: unknown) {
    if (this.isDev) {
      console.debug(`[${context}] ${message}`, data);
    }
    CrashReporter.addBreadcrumb(
      message,
      context as BreadcrumbCategory,
      data as Record<string, string | number | boolean> | undefined,
    );
  }

  info(context: string, message: string, data?: unknown) {
    if (this.isDev) {
      console.info(`[${context}] ${message}`, data);
    }
    CrashReporter.addBreadcrumb(
      message,
      context as BreadcrumbCategory,
      data as Record<string, string | number | boolean> | undefined,
    );
  }

  warn(context: string, message: string, data?: unknown) {
    if (this.isDev) {
      console.warn(`[${context}] ${message}`, data);
    }
    CrashReporter.addBreadcrumb(
      message,
      context as BreadcrumbCategory,
      data as Record<string, string | number | boolean> | undefined,
    );
  }

  error(context: string, message: string, error?: unknown) {
    if (this.isDev) {
      console.error(`[${context}] ${message}`, error);
    }
    if (error instanceof Error) {
      CrashReporter.reportError(error, { tags: { context } });
    }
  }
}

export const logger = new Logger();
