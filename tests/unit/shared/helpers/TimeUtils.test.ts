import {
  formatRelativeTime,
  formatDuration,
  formatDurationVerbose,
  formatDurationHHMMSS,
  getDayStart,
  getWeekStart,
  getMonthStart,
  getYearStart,
  isSameDay,
  formatBytes,
  formatCompactNumber,
} from '@/shared/helpers/TimeUtils';

describe('TimeUtils', () => {
  // ── formatRelativeTime ──────────────────────────────────────────────

  describe('formatRelativeTime()', () => {
    const now = 1700000000000; // Fixed reference time

    it('should return "just now" for very recent timestamps', () => {
      expect(formatRelativeTime(now - 5000, now)).toBe('just now');
    });

    it('should format seconds ago', () => {
      expect(formatRelativeTime(now - 30000, now)).toBe('30 seconds ago');
    });

    it('should format 1 minute ago', () => {
      expect(formatRelativeTime(now - 60000, now)).toBe('1 minute ago');
    });

    it('should format minutes ago', () => {
      expect(formatRelativeTime(now - 300000, now)).toBe('5 minutes ago');
    });

    it('should format 1 hour ago', () => {
      expect(formatRelativeTime(now - 3600000, now)).toBe('1 hour ago');
    });

    it('should format hours ago', () => {
      expect(formatRelativeTime(now - 7200000, now)).toBe('2 hours ago');
    });

    it('should format 1 day ago', () => {
      expect(formatRelativeTime(now - 86400000, now)).toBe('1 day ago');
    });

    it('should format days ago', () => {
      expect(formatRelativeTime(now - 259200000, now)).toBe('3 days ago');
    });

    it('should format 1 week ago', () => {
      expect(formatRelativeTime(now - 604800000, now)).toBe('1 week ago');
    });

    it('should format weeks ago', () => {
      expect(formatRelativeTime(now - 1814400000, now)).toBe('3 weeks ago');
    });

    it('should format months ago', () => {
      expect(formatRelativeTime(now - 7776000000, now)).toBe('3 months ago');
    });

    it('should format years ago', () => {
      expect(formatRelativeTime(now - 63072000000, now)).toBe('2 years ago');
    });

    it('should format future times with "in" prefix', () => {
      expect(formatRelativeTime(now + 300000, now)).toBe('in 5 minutes');
    });

    it('should format "in 1 hour"', () => {
      expect(formatRelativeTime(now + 3600000, now)).toBe('in 1 hour');
    });
  });

  // ── formatDuration ──────────────────────────────────────────────────

  describe('formatDuration()', () => {
    it('should format seconds', () => {
      expect(formatDuration(45000)).toBe('45s');
    });

    it('should format minutes and seconds', () => {
      expect(formatDuration(125000)).toBe('2m 5s');
    });

    it('should format minutes only', () => {
      expect(formatDuration(300000)).toBe('5m');
    });

    it('should format hours and minutes', () => {
      expect(formatDuration(8100000)).toBe('2h 15m');
    });

    it('should format hours only', () => {
      expect(formatDuration(7200000)).toBe('2h');
    });

    it('should format days and hours', () => {
      expect(formatDuration(93600000)).toBe('1d 2h');
    });

    it('should format days only', () => {
      expect(formatDuration(172800000)).toBe('2d');
    });

    it('should handle zero duration', () => {
      expect(formatDuration(0)).toBe('0s');
    });

    it('should handle negative duration as zero', () => {
      expect(formatDuration(-1000)).toBe('0s');
    });
  });

  // ── formatDurationVerbose ───────────────────────────────────────────

  describe('formatDurationVerbose()', () => {
    it('should format verbose seconds', () => {
      expect(formatDurationVerbose(45000)).toBe('45 seconds');
    });

    it('should format 1 second singular', () => {
      expect(formatDurationVerbose(1000)).toBe('1 second');
    });

    it('should format minutes and seconds', () => {
      expect(formatDurationVerbose(125000)).toBe('2 minutes, 5 seconds');
    });

    it('should format 1 minute singular', () => {
      expect(formatDurationVerbose(65000)).toBe('1 minute, 5 seconds');
    });

    it('should format hours, minutes, and seconds', () => {
      expect(formatDurationVerbose(3723000)).toBe('1 hour, 2 minutes, 3 seconds');
    });

    it('should format days', () => {
      expect(formatDurationVerbose(86400000)).toBe('1 day');
    });

    it('should handle zero duration', () => {
      expect(formatDurationVerbose(0)).toBe('0 seconds');
    });

    it('should handle negative duration as zero', () => {
      expect(formatDurationVerbose(-5000)).toBe('0 seconds');
    });
  });

  // ── formatDurationHHMMSS ────────────────────────────────────────────

  describe('formatDurationHHMMSS()', () => {
    it('should format as HH:MM:SS', () => {
      expect(formatDurationHHMMSS(3723000)).toBe('01:02:03');
    });

    it('should pad with zeros', () => {
      expect(formatDurationHHMMSS(5000)).toBe('00:00:05');
    });

    it('should handle zero', () => {
      expect(formatDurationHHMMSS(0)).toBe('00:00:00');
    });

    it('should handle large durations', () => {
      expect(formatDurationHHMMSS(36000000)).toBe('10:00:00');
    });

    it('should handle negative as zero', () => {
      expect(formatDurationHHMMSS(-1000)).toBe('00:00:00');
    });
  });

  // ── Date Boundary Helpers ───────────────────────────────────────────

  describe('getDayStart()', () => {
    it('should return midnight of the given date', () => {
      const date = new Date('2024-06-15T14:30:00');
      const start = getDayStart(date);
      const startDate = new Date(start);

      expect(startDate.getFullYear()).toBe(2024);
      expect(startDate.getMonth()).toBe(5); // June = 5
      expect(startDate.getDate()).toBe(15);
      expect(startDate.getHours()).toBe(0);
      expect(startDate.getMinutes()).toBe(0);
      expect(startDate.getSeconds()).toBe(0);
    });
  });

  describe('getWeekStart()', () => {
    it('should return Monday of the current week', () => {
      // Wednesday June 12, 2024
      const date = new Date('2024-06-12T14:30:00');
      const start = getWeekStart(date);
      const startDate = new Date(start);

      expect(startDate.getDate()).toBe(10); // Monday June 10
      expect(startDate.getHours()).toBe(0);
    });

    it('should return same day if already Monday', () => {
      // Monday June 10, 2024
      const date = new Date('2024-06-10T14:30:00');
      const start = getWeekStart(date);
      const startDate = new Date(start);

      expect(startDate.getDate()).toBe(10);
    });

    it('should handle Sunday correctly (go back 6 days)', () => {
      // Sunday June 16, 2024
      const date = new Date('2024-06-16T14:30:00');
      const start = getWeekStart(date);
      const startDate = new Date(start);

      expect(startDate.getDate()).toBe(10); // Monday June 10
    });
  });

  describe('getMonthStart()', () => {
    it('should return first day of the month', () => {
      const date = new Date('2024-06-15T14:30:00');
      const start = getMonthStart(date);
      const startDate = new Date(start);

      expect(startDate.getDate()).toBe(1);
      expect(startDate.getMonth()).toBe(5);
      expect(startDate.getHours()).toBe(0);
    });
  });

  describe('getYearStart()', () => {
    it('should return January 1 of the year', () => {
      const date = new Date('2024-06-15T14:30:00');
      const start = getYearStart(date);
      const startDate = new Date(start);

      expect(startDate.getMonth()).toBe(0); // January
      expect(startDate.getDate()).toBe(1);
      expect(startDate.getHours()).toBe(0);
    });
  });

  // ── isSameDay ───────────────────────────────────────────────────────

  describe('isSameDay()', () => {
    it('should return true for same day different times', () => {
      const a = new Date('2024-06-15T08:00:00').getTime();
      const b = new Date('2024-06-15T20:00:00').getTime();
      expect(isSameDay(a, b)).toBe(true);
    });

    it('should return false for different days', () => {
      const a = new Date('2024-06-15T08:00:00').getTime();
      const b = new Date('2024-06-16T08:00:00').getTime();
      expect(isSameDay(a, b)).toBe(false);
    });

    it('should accept Date objects', () => {
      const a = new Date('2024-06-15T08:00:00');
      const b = new Date('2024-06-15T20:00:00');
      expect(isSameDay(a, b)).toBe(true);
    });
  });

  // ── formatBytes ─────────────────────────────────────────────────────

  describe('formatBytes()', () => {
    it('should format bytes', () => {
      expect(formatBytes(500)).toBe('500 B');
    });

    it('should format zero bytes', () => {
      expect(formatBytes(0)).toBe('0 B');
    });

    it('should format kilobytes', () => {
      expect(formatBytes(1024)).toBe('1 KB');
    });

    it('should format megabytes', () => {
      expect(formatBytes(1048576)).toBe('1 MB');
    });

    it('should format gigabytes', () => {
      expect(formatBytes(1073741824)).toBe('1 GB');
    });

    it('should handle negative bytes as absolute', () => {
      expect(formatBytes(-1024)).toBe('1 KB');
    });
  });

  // ── formatCompactNumber ─────────────────────────────────────────────

  describe('formatCompactNumber()', () => {
    it('should format numbers under 1000 as-is', () => {
      expect(formatCompactNumber(42)).toBe('42');
      expect(formatCompactNumber(999)).toBe('999');
    });

    it('should format thousands with K suffix', () => {
      expect(formatCompactNumber(1200)).toBe('1.2K');
      expect(formatCompactNumber(15000)).toBe('15.0K');
    });

    it('should format millions with M suffix', () => {
      expect(formatCompactNumber(1500000)).toBe('1.5M');
    });

    it('should format billions with B suffix', () => {
      expect(formatCompactNumber(1500000000)).toBe('1.5B');
    });
  });
});
