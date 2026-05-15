/**
 * ThemeProvider - Context provider for theme management in AirShield.
 *
 * Features:
 * - Supports light, dark, and OLED themes
 * - Persists theme choice in MMKV
 * - Provides theme tokens and color values
 * - Supports system theme following
 */

import React, { createContext, useCallback, useEffect, useMemo, useState } from 'react';
import { useColorScheme } from 'react-native';
import { StorageKeys } from '@/shared/constants/AppConstants';
import type { MmkvStorage } from '@/data/local/MmkvStorage';
import { ThemeMode, ThemeTokens, themes, LightTheme, DarkTheme } from './themes';

// ── Context Types ────────────────────────────────────────────────────

export interface ThemeContextValue {
  /** Current resolved theme tokens */
  theme: ThemeTokens;
  /** Current theme mode preference (may be 'system') */
  themeMode: ThemeMode | 'system';
  /** The actual resolved mode (never 'system') */
  resolvedMode: ThemeMode;
  /** Whether the current theme is dark */
  isDark: boolean;
  /** Set theme mode */
  setThemeMode: (mode: ThemeMode | 'system') => void;
  /** Toggle between light and dark (or OLED if currently dark) */
  toggleTheme: () => void;
  /** Available theme modes */
  availableModes: ReadonlyArray<{ value: ThemeMode | 'system'; label: string }>;
}

// ── Context ──────────────────────────────────────────────────────────

const ThemeContext = createContext<ThemeContextValue | null>(null);

ThemeContext.displayName = 'ThemeContext';

// ── Provider Props ───────────────────────────────────────────────────

interface ThemeProviderProps {
  /** MMKV storage instance for persisting theme choice */
  storage: MmkvStorage;
  children: React.ReactNode;
}

// ── Available Modes ──────────────────────────────────────────────────

const AVAILABLE_MODES = [
  { value: 'system' as const, label: 'Follow System' },
  { value: 'light' as const, label: 'Light' },
  { value: 'dark' as const, label: 'Dark' },
  { value: 'oled' as const, label: 'OLED Black' },
] satisfies ReadonlyArray<{ value: ThemeMode | 'system'; label: string }>;

// ── Helper: Resolve theme mode ───────────────────────────────────────

function resolveThemeMode(
  preference: ThemeMode | 'system',
  systemColorScheme: import('react-native').ColorSchemeName,
): ThemeMode {
  if (preference !== 'system') return preference;
  return systemColorScheme === 'dark' ? 'dark' : 'light';
}

// ── Provider ─────────────────────────────────────────────────────────

/**
 * Theme provider component.
 *
 * Wrap your root component to provide theme context:
 * ```tsx
 * <ThemeProvider storage={mmkv}>
 *   <App />
 * </ThemeProvider>
 * ```
 */
export function ThemeProvider({ storage, children }: ThemeProviderProps) {
  const systemColorScheme = useColorScheme();

  // Read persisted preference
  const [themeMode, setThemeModeState] = useState<ThemeMode | 'system'>(() => {
    const stored = storage.getString(StorageKeys.THEME_PREFERENCE);
    if (stored === 'light' || stored === 'dark' || stored === 'oled' || stored === 'system') {
      return stored;
    }
    return 'system';
  });

  // Resolve the actual theme based on preference and system setting
  const resolvedMode = useMemo(
    () => resolveThemeMode(themeMode, systemColorScheme),
    [themeMode, systemColorScheme],
  );

  const theme = useMemo(() => themes[resolvedMode], [resolvedMode]);

  const isDark = theme.isDark;

  // Persist theme mode changes
  const setThemeMode = useCallback(
    (mode: ThemeMode | 'system') => {
      setThemeModeState(mode);
      storage.set(StorageKeys.THEME_PREFERENCE, mode);
    },
    [storage],
  );

  // Toggle between light and dark/oled
  const toggleTheme = useCallback(() => {
    if (themeMode === 'system') {
      // If following system, switch to opposite of current system theme
      setThemeMode(systemColorScheme === 'dark' ? 'light' : 'dark');
    } else if (themeMode === 'light') {
      setThemeMode('dark');
    } else if (themeMode === 'dark') {
      setThemeMode('oled');
    } else {
      // OLED -> light
      setThemeMode('light');
    }
  }, [themeMode, systemColorScheme, setThemeMode]);

  // Re-read theme from storage when app returns from background
  useEffect(() => {
    const stored = storage.getString(StorageKeys.THEME_PREFERENCE);
    if (stored === 'light' || stored === 'dark' || stored === 'oled' || stored === 'system') {
      if (stored !== themeMode) {
        setThemeModeState(stored);
      }
    }
  }, [storage, themeMode]);

  const contextValue = useMemo<ThemeContextValue>(
    () => ({
      theme,
      themeMode,
      resolvedMode,
      isDark,
      setThemeMode,
      toggleTheme,
      availableModes: AVAILABLE_MODES,
    }),
    [theme, themeMode, resolvedMode, isDark, setThemeMode, toggleTheme],
  );

  return <ThemeContext.Provider value={contextValue}>{children}</ThemeContext.Provider>;
}

// ── Hook ─────────────────────────────────────────────────────────────

/**
 * Access the current theme and theme management functions.
 *
 * Must be used within a <ThemeProvider>.
 *
 * ```tsx
 * const { theme, isDark, toggleTheme, setThemeMode } = useTheme();
 * ```
 */
export function useTheme(): ThemeContextValue {
  const context = React.useContext(ThemeContext);

  if (!context) {
    throw new Error(
      'useTheme must be used within a <ThemeProvider>. ' +
        'Wrap your root component with <ThemeProvider>.',
    );
  }

  return context;
}

// ── Export Context ───────────────────────────────────────────────────

export { ThemeContext };
