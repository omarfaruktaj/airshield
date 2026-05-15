/**
 * useScheduleStore - Zustand store for schedule management.
 *
 * Manages schedule CRUD operations with persistence via IScheduleRepository.
 * Provides computed getters for active schedules and next trigger time.
 * Uses the domain repository interface via DI infrastructure — NO direct
 * imports from the data layer.
 */

import { create } from 'zustand';
import { ScheduleRule } from '@/domain/entities/ScheduleRule';
import { ScheduleAction, DayOfWeek } from '@/domain/types/enums';
import { getServiceContainer } from '@/infrastructure/di/ServiceContainer';

// ── Types ────────────────────────────────────────────────────────────

export interface ScheduleFormData {
  name: string;
  startTime: string;
  endTime: string;
  daysOfWeek: DayOfWeek[];
  action: ScheduleAction;
}

export interface ScheduleState {
  schedules: ScheduleRule[];
  isLoading: boolean;
  error: string | null;
}

export interface ScheduleActions {
  addSchedule: (data: ScheduleFormData) => Promise<ScheduleRule>;
  removeSchedule: (id: string) => Promise<void>;
  toggleSchedule: (id: string) => Promise<void>;
  updateSchedule: (id: string, data: Partial<ScheduleFormData>) => Promise<void>;
  loadSchedules: () => Promise<void>;
  clearError: () => void;

  // Computed
  activeSchedules: () => ScheduleRule[];
  nextScheduledAction: () => ScheduleRule | null;
}

// ── Helpers ──────────────────────────────────────────────────────────

/** Safely get the schedule repository, returns null if not available */
function safeGetScheduleRepo() {
  try {
    return getServiceContainer().getScheduleRepository();
  } catch {
    return null;
  }
}

// ── Store ────────────────────────────────────────────────────────────

export const useScheduleStore = create<ScheduleState & ScheduleActions>((set, get) => ({
  schedules: [],
  isLoading: false,
  error: null,

  loadSchedules: async () => {
    set({ isLoading: true });
    try {
      const repo = safeGetScheduleRepo();
      if (!repo) {
        set({ schedules: [], isLoading: false, error: null });
        return;
      }

      const result = await repo.getScheduleRules();
      if (result.ok) {
        set({ schedules: result.value, isLoading: false, error: null });
      } else {
        set({ error: result.error.message, isLoading: false });
      }
    } catch (e) {
      set({ error: String(e), isLoading: false });
    }
  },

  addSchedule: async (data: ScheduleFormData) => {
    try {
      const repo = safeGetScheduleRepo();
      if (!repo) {
        throw new Error('Repository not available');
      }

      const result = await repo.addScheduleRule({
        name: data.name,
        startTime: data.startTime,
        endTime: data.endTime,
        daysOfWeek: data.daysOfWeek,
        isEnabled: true,
        action: data.action,
      });

      if (!result.ok) {
        set({ error: result.error.message });
        throw new Error(result.error.message);
      }

      // Refresh schedules from repository
      const allResult = await repo.getScheduleRules();
      if (allResult.ok) {
        set({ schedules: allResult.value, error: null });
      }

      return result.value;
    } catch (e) {
      set({ error: String(e) });
      throw e;
    }
  },

  removeSchedule: async (id: string) => {
    try {
      const repo = safeGetScheduleRepo();
      if (!repo) {
        set({ error: 'Repository not available' });
        return;
      }

      const result = await repo.removeScheduleRule(id);
      if (result.ok) {
        // Refresh schedules from repository
        const allResult = await repo.getScheduleRules();
        if (allResult.ok) {
          set({ schedules: allResult.value, error: null });
        }
      } else {
        set({ error: result.error.message });
      }
    } catch (e) {
      set({ error: String(e) });
    }
  },

  toggleSchedule: async (id: string) => {
    try {
      const repo = safeGetScheduleRepo();
      if (!repo) {
        set({ error: 'Repository not available' });
        return;
      }

      const result = await repo.toggleScheduleRule(id);
      if (result.ok) {
        // Refresh schedules from repository
        const allResult = await repo.getScheduleRules();
        if (allResult.ok) {
          set({ schedules: allResult.value, error: null });
        }
      } else {
        set({ error: result.error.message });
      }
    } catch (e) {
      set({ error: String(e) });
    }
  },

  updateSchedule: async (id: string, data: Partial<ScheduleFormData>) => {
    try {
      const repo = safeGetScheduleRepo();
      if (!repo) {
        set({ error: 'Repository not available' });
        return;
      }

      const result = await repo.updateScheduleRule(id, {
        ...(data.name !== undefined && { name: data.name }),
        ...(data.startTime !== undefined && { startTime: data.startTime }),
        ...(data.endTime !== undefined && { endTime: data.endTime }),
        ...(data.daysOfWeek !== undefined && { daysOfWeek: data.daysOfWeek }),
        ...(data.action !== undefined && { action: data.action }),
      });

      if (result.ok) {
        // Refresh schedules from repository
        const allResult = await repo.getScheduleRules();
        if (allResult.ok) {
          set({ schedules: allResult.value, error: null });
        }
      } else {
        set({ error: result.error.message });
      }
    } catch (e) {
      set({ error: String(e) });
    }
  },

  clearError: () => {
    set({ error: null });
  },

  // ── Computed Getters ───────────────────────────────────────────────

  activeSchedules: () => {
    const now = new Date();
    return get().schedules.filter((s) => s.isActiveAt(now));
  },

  nextScheduledAction: () => {
    const enabledSchedules = get().schedules.filter((s) => s.isEnabled);
    if (enabledSchedules.length === 0) return null;

    const now = new Date();
    let closest: ScheduleRule | null = null;
    let closestDiff = Infinity;

    for (const schedule of enabledSchedules) {
      if (!schedule.daysOfWeek.includes(now.getDay() as DayOfWeek)) continue;

      const parts = schedule.startTime.split(':').map(Number);
      const startH = parts[0] ?? 0;
      const startM = parts[1] ?? 0;
      const startMinutes = startH * 60 + startM;
      const currentMinutes = now.getHours() * 60 + now.getMinutes();

      let diff = startMinutes - currentMinutes;
      if (diff < 0) diff += 24 * 60; // Next day

      if (diff < closestDiff) {
        closestDiff = diff;
        closest = schedule;
      }
    }

    return closest;
  },
}));
