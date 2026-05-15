/**
 * useTheme - Hook for accessing current theme and toggle function.
 *
 * Re-exports the useTheme hook from ThemeProvider for convenient access.
 */

export { useTheme } from './ThemeProvider';
export type { ThemeContextValue } from './ThemeProvider';
export type { ThemeMode, ThemeTokens, ColorTokens } from './themes';
export { themes, LightTheme, DarkTheme, OledTheme, getTheme } from './themes';
