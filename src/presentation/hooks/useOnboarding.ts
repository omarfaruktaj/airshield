/**
 * useOnboarding - Hook for onboarding state management.
 *
 * Tracks current step, completed steps, and persists
 * onboarding completion to MMKV. Handles permission requests.
 */

import { useCallback, useEffect, useState } from 'react';
import { StorageKeys } from '@/shared/constants/AppConstants';
import { mmkvStorage } from '@/data/local/MmkvStorage';
import { getServiceContainer } from '@/infrastructure/di/ServiceContainer';

// ── Types ──────────────────────────────────────────────────────────────

export const ONBOARDING_STEPS = [
  'welcome',
  'whyVpn',
  'vpnPermission',
  'blocklists',
  'complete',
] as const;

export type OnboardingStep = (typeof ONBOARDING_STEPS)[number];
export type OnboardingStepIndex = number;

interface UseOnboardingReturn {
  /** Current step index (0-based) */
  currentStep: OnboardingStepIndex;
  /** Current step name */
  currentStepName: OnboardingStep;
  /** Total number of steps */
  totalSteps: number;
  /** Whether onboarding has been completed previously */
  isCompleted: boolean;
  /** Whether a step is being animated */
  isAnimating: boolean;
  /** Go to the next step */
  goNext: () => void;
  /** Go to the previous step */
  goPrevious: () => void;
  /** Go to a specific step */
  goToStep: (step: OnboardingStepIndex) => void;
  /** Skip onboarding entirely */
  skip: () => void;
  /** Complete onboarding and mark as done */
  complete: () => void;
  /** Set animation state */
  setAnimating: (animating: boolean) => void;
  /** Whether we can go back */
  canGoBack: boolean;
  /** Whether we can go forward */
  canGoForward: boolean;
  /** Progress as a fraction (0-1) */
  progress: number;
  /** Selected blocklist IDs for the blocklist step */
  selectedBlocklists: string[];
  /** Toggle a blocklist selection */
  toggleBlocklist: (id: string) => void;
}

// ── MMKV Persistence ──────────────────────────────────────────────────

function loadCompletionStatus(): boolean {
  return mmkvStorage.getBoolean(StorageKeys.ONBOARDING_COMPLETED) ?? false;
}

function persistCompletion(completed: boolean): void {
  mmkvStorage.set(StorageKeys.ONBOARDING_COMPLETED, completed);
}

// ── Default blocklists (recommended ones) ─────────────────────────────

const DEFAULT_BLOCKLIST_IDS = ['easylist', 'easyprivacy', 'stevenblack-hosts'];

// ── Hook ──────────────────────────────────────────────────────────────

export function useOnboarding(): UseOnboardingReturn {
  const [currentStep, setCurrentStep] = useState<OnboardingStepIndex>(0);
  const [isCompleted, setIsCompleted] = useState<boolean>(loadCompletionStatus);
  const [isAnimating, setIsAnimating] = useState(false);
  const [selectedBlocklists, setSelectedBlocklists] = useState<string[]>(DEFAULT_BLOCKLIST_IDS);

  const totalSteps = ONBOARDING_STEPS.length;
  const currentStepName = ONBOARDING_STEPS[currentStep] ?? 'welcome';
  const canGoBack = currentStep > 0 && !isAnimating;
  const canGoForward = currentStep < totalSteps - 1 && !isAnimating;
  const progress = currentStep / (totalSteps - 1);

  const goNext = useCallback(() => {
    if (!canGoForward || isAnimating) return;
    setIsAnimating(true);
    setCurrentStep((prev) => Math.min(prev + 1, totalSteps - 1));
  }, [canGoForward, isAnimating, totalSteps]);

  const goPrevious = useCallback(() => {
    if (!canGoBack || isAnimating) return;
    setIsAnimating(true);
    setCurrentStep((prev) => Math.max(prev - 1, 0));
  }, [canGoBack, isAnimating]);

  const goToStep = useCallback(
    (step: OnboardingStepIndex) => {
      if (step < 0 || step >= totalSteps || isAnimating) return;
      setIsAnimating(true);
      setCurrentStep(step);
    },
    [totalSteps, isAnimating],
  );

  const skip = useCallback(() => {
    persistCompletion(true);
    setIsCompleted(true);
  }, []);

  const complete = useCallback(async () => {
    try {
      // Save choices to repository
      const container = getServiceContainer();
      const blocklistRepo = container.getBlocklistRepository();
      const updateUseCase = container.getUpdateBlocklistUseCase();
      
      const sourcesResult = await blocklistRepo.getSources();
      if (sourcesResult.ok) {
        for (const source of sourcesResult.value) {
          const shouldBeEnabled = selectedBlocklists.includes(source.id);
          // If the state is different from what user chose, toggle it
          if (source.isEnabled !== shouldBeEnabled) {
            await blocklistRepo.toggleSource(source.id);
          }
        }
      }
      
      // Trigger initial update of enabled lists to populate filter rules
      // We don't await this as it might take a while; the UI will show progress later
      updateUseCase.execute();
      
      persistCompletion(true);
      setIsCompleted(true);
    } catch (error) {
      // Fallback: still mark as completed so user isn't stuck
      persistCompletion(true);
      setIsCompleted(true);
    }
  }, [selectedBlocklists]);

  const setAnimating = useCallback((animating: boolean) => {
    setIsAnimating(animating);
  }, []);

  const toggleBlocklist = useCallback((id: string) => {
    setSelectedBlocklists((prev) => {
      if (prev.includes(id)) {
        return prev.filter((bid) => bid !== id);
      }
      return [...prev, id];
    });
  }, []);

  return {
    currentStep,
    currentStepName,
    totalSteps,
    isCompleted,
    isAnimating,
    goNext,
    goPrevious,
    goToStep,
    skip,
    complete,
    setAnimating,
    canGoBack,
    canGoForward,
    progress,
    selectedBlocklists,
    toggleBlocklist,
  };
}
