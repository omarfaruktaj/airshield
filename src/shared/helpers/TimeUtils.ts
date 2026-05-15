/**
 * Time formatting and calculation helpers for AirShield.
 * All functions are pure and timezone-aware using the device local timezone.
 */

// ── Relative Time Formatting ─────────────────────────────────────────

/**
 * Format a timestamp as a human-readable relative time string.
 *
 * @param timestamp - Unix timestamp in milliseconds
 * @param now - Current time (defaults to Date.now())
 * @returns Relative time string, e.g., "2 minutes ago", "in 3 hours"
 */
export function formatRelativeTime(timestamp: number, now: number = Date.now()): string {
  const diffMs = timestamp - now;
  const absDiff = Math.abs(diffMs);
  const isPast = diffMs < 0;

  const seconds = Math.floor(absDiff / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);
  const weeks = Math.floor(days / 7);
  const months = Math.floor(days / 30);
  const years = Math.floor(days / 365);

  let value: string;

  if (seconds < 10) {
    value = 'just now';
    return value;
  } else if (seconds < 60) {
    value = `${seconds} seconds`;
  } else if (minutes < 60) {
    value = minutes === 1 ? '1 minute' : `${minutes} minutes`;
  } else if (hours < 24) {
    value = hours === 1 ? '1 hour' : `${hours} hours`;
  } else if (days < 7) {
    value = days === 1 ? '1 day' : `${days} days`;
  } else if (weeks < 5) {
    value = weeks === 1 ? '1 week' : `${weeks} weeks`;
  } else if (months < 12) {
    value = months === 1 ? '1 month' : `${months} months`;
  } else {
    value = years === 1 ? '1 year' : `${years} years`;
  }

  return isPast ? `${value} ago` : `in ${value}`;
}

// ── Duration Formatting ──────────────────────────────────────────────

/**
 * Format a duration in milliseconds as a compact human-readable string.
 *
 * @param ms - Duration in milliseconds
 * @returns Formatted duration string, e.g., "2h 15m", "45s"
 */
export function formatDuration(ms: number): string {
  if (ms < 0) ms = 0;

  const totalSeconds = Math.floor(ms / 1000);
  const totalMinutes = Math.floor(totalSeconds / 60);
  const totalHours = Math.floor(totalMinutes / 60);
  const totalDays = Math.floor(totalHours / 24);

  if (totalDays > 0) {
    const remainingHours = totalHours % 24;
    return remainingHours > 0
      ? `${totalDays}d ${remainingHours}h`
      : `${totalDays}d`;
  }

  if (totalHours > 0) {
    const remainingMinutes = totalMinutes % 60;
    return remainingMinutes > 0
      ? `${totalHours}h ${remainingMinutes}m`
      : `${totalHours}h`;
  }

  if (totalMinutes > 0) {
    const remainingSeconds = totalSeconds % 60;
    return remainingSeconds > 0
      ? `${totalMinutes}m ${remainingSeconds}s`
      : `${totalMinutes}m`;
  }

  return `${totalSeconds}s`;
}

/**
 * Format a duration as a full verbose string.
 *
 * @param ms - Duration in milliseconds
 * @returns Formatted duration string, e.g., "2 hours, 15 minutes, 30 seconds"
 */
export function formatDurationVerbose(ms: number): string {
  if (ms < 0) ms = 0;

  const totalSeconds = Math.floor(ms / 1000);
  const seconds = totalSeconds % 60;
  const totalMinutes = Math.floor(totalSeconds / 60);
  const minutes = totalMinutes % 60;
  const totalHours = Math.floor(totalMinutes / 60);
  const hours = totalHours % 24;
  const days = Math.floor(totalHours / 24);

  const parts: string[] = [];

  if (days > 0) parts.push(days === 1 ? '1 day' : `${days} days`);
  if (hours > 0) parts.push(hours === 1 ? '1 hour' : `${hours} hours`);
  if (minutes > 0) parts.push(minutes === 1 ? '1 minute' : `${minutes} minutes`);
  if (seconds > 0 || parts.length === 0) {
    parts.push(seconds === 1 ? '1 second' : `${seconds} seconds`);
  }

  return parts.join(', ');
}

/**
 * Format milliseconds as HH:MM:SS.
 *
 * @param ms - Duration in milliseconds
 * @returns Formatted time string, e.g., "02:15:30"
 */
export function formatDurationHHMMSS(ms: number): string {
  if (ms < 0) ms = 0;

  const totalSeconds = Math.floor(ms / 1000);
  const seconds = totalSeconds % 60;
  const totalMinutes = Math.floor(totalSeconds / 60);
  const minutes = totalMinutes % 60;
  const hours = Math.floor(totalMinutes / 60);

  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

// ── Date Boundary Helpers ────────────────────────────────────────────

/**
 * Get the start of the current day (midnight) as a Unix timestamp in ms.
 */
export function getDayStart(date: Date = new Date()): number {
  const start = new Date(date);
  start.setHours(0, 0, 0, 0);
  return start.getTime();
}

/**
 * Get the start of the current week (Monday midnight) as a Unix timestamp in ms.
 * Uses ISO 8601 convention: week starts on Monday.
 */
export function getWeekStart(date: Date = new Date()): number {
  const start = new Date(date);
  start.setHours(0, 0, 0, 0);

  const day = start.getDay();
  // getDay() returns 0 for Sunday; adjust so Monday = 0
  const diff = day === 0 ? 6 : day - 1;
  start.setDate(start.getDate() - diff);

  return start.getTime();
}

/**
 * Get the start of the current month as a Unix timestamp in ms.
 */
export function getMonthStart(date: Date = new Date()): number {
  const start = new Date(date);
  start.setDate(1);
  start.setHours(0, 0, 0, 0);
  return start.getTime();
}

/**
 * Get the start of the current year as a Unix timestamp in ms.
 */
export function getYearStart(date: Date = new Date()): number {
  const start = new Date(date);
  start.setMonth(0, 1);
  start.setHours(0, 0, 0, 0);
  return start.getTime();
}

// ── Utility ──────────────────────────────────────────────────────────

/**
 * Check if two timestamps fall on the same calendar day.
 */
export function isSameDay(a: number | Date, b: number | Date): boolean {
  const dateA = new Date(a);
  const dateB = new Date(b);
  return (
    dateA.getFullYear() === dateB.getFullYear() &&
    dateA.getMonth() === dateB.getMonth() &&
    dateA.getDate() === dateB.getDate()
  );
}

/**
 * Format a timestamp as a localized date string.
 */
export function formatLocalDate(
  timestamp: number,
  options: Intl.DateTimeFormatOptions = {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  },
): string {
  return new Date(timestamp).toLocaleDateString(undefined, options);
}

/**
 * Format a number of bytes as a human-readable size string.
 */
export function formatBytes(bytes: number, decimals: number = 1): string {
  if (bytes === 0) return '0 B';
  if (bytes < 0) bytes = Math.abs(bytes);

  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));

  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(decimals))} ${sizes[i]}`;
}

/**
 * Format a number with compact notation (e.g., 1.2K, 3.5M).
 */
export function formatCompactNumber(num: number): string {
  if (num < 1000) return String(num);
  if (num < 1_000_000) return `${(num / 1000).toFixed(1)}K`;
  if (num < 1_000_000_000) return `${(num / 1_000_000).toFixed(1)}M`;
  return `${(num / 1_000_000_000).toFixed(1)}B`;
}
