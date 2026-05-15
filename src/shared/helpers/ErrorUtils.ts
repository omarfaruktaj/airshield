/**
 * stringifyError - Safely converts an unknown error to a string message.
 *
 * Used across all repository catch blocks to normalize error messages
 * for Result<T> error wrapping. Extracted as a shared utility to
 * eliminate duplicate private methods across 7+ repositories.
 */

export function stringifyError(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === 'string') return error;
  return String(error);
}
