/**
 * useSchedules - Hook for schedule CRUD operations and background task management.
 * Updated to work with the async repository-backed useScheduleStore.
 */

import { useEffect, useCallback } from 'react';
import { useScheduleStore } from '@/presentation/view-models/useScheduleStore';
import type { ScheduleFormData } from '@/presentation/view-models/useScheduleStore';
import { ScheduleRule } from '@/domain/entities/ScheduleRule';

export interface UseSchedulesReturn {
  schedules: ScheduleRule[];
  isLoading: boolean;
  error: string | null;

  // Actions
  addSchedule: (data: ScheduleFormData) => Promise<ScheduleRule>;
  removeSchedule: (id: string) => Promise<void>;
  toggleSchedule: (id: string) => Promise<void>;
  updateSchedule: (id: string, data: Partial<ScheduleFormData>) => Promise<void>;
  refreshSchedules: () => Promise<void>;
  clearError: () => void;

  // Computed
  activeSchedules: ScheduleRule[];
  nextScheduledAction: ScheduleRule | null;
}

export function useSchedules(): UseSchedulesReturn {
  const store = useScheduleStore();

  // Load schedules on mount
  useEffect(() => {
    store.loadSchedules();
  }, []);

  const refreshSchedules = useCallback(async () => {
    await store.loadSchedules();
  }, [store]);

  return {
    schedules: store.schedules,
    isLoading: store.isLoading,
    error: store.error,

    addSchedule: store.addSchedule,
    removeSchedule: store.removeSchedule,
    toggleSchedule: store.toggleSchedule,
    updateSchedule: store.updateSchedule,
    refreshSchedules,
    clearError: store.clearError,

    activeSchedules: store.activeSchedules(),
    nextScheduledAction: store.nextScheduledAction(),
  };
}
