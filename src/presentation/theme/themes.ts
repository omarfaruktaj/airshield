/**
 * Theme definitions with full color tokens for AirShield.
 *
 * Three themes are supported:
 * - LightTheme: Clean, bright interface
 * - DarkTheme: Dark interface for low-light conditions
 * - OledTheme: True black background for OLED screens
 */

// ── Color Token Types ────────────────────────────────────────────────

export interface ColorTokens {
  background: string;
  foreground: string;
  primary: string;
  primaryForeground: string;
  secondary: string;
  secondaryForeground: string;
  accent: string;
  accentForeground: string;
  muted: string;
  mutedForeground: string;
  destructive: string;
  destructiveForeground: string;
  card: string;
  cardForeground: string;
  border: string;
  input: string;
  ring: string;
  success: string;
  successForeground: string;
  warning: string;
  warningForeground: string;
  info: string;
  infoForeground: string;
  // Overlay
  overlay: string;
  // Skeleton
  skeleton: string;
  skeletonHighlight: string;

  // ── Semantic aliases (used by UI components) ─────────────────────
  /** Primary text color */
  text: string;
  /** Secondary / helper text color */
  textSecondary: string;
  /** Tertiary / placeholder text color */
  textTertiary: string;
  /** Inverse text (light on dark or dark on light) */
  textInverse: string;
  /** Surface / card background */
  surface: string;
  /** Secondary surface (slightly different shade) */
  surfaceSecondary: string;
  /** Tertiary surface (subtle backgrounds, input fills) */
  surfaceTertiary: string;
  /** Error / destructive color */
  error: string;
  /** Light success background tint */
  successLight: string;
  /** Light warning background tint */
  warningLight: string;
  /** Light error background tint */
  errorLight: string;
  /** Light info background tint */
  infoLight: string;
  /** Lighter border for subtle separators */
  borderLight: string;
}

export interface SpacingTokens {
  xs: number;
  sm: number;
  md: number;
  lg: number;
  xl: number;
  xxl: number;
}

export interface TypographyTokens {
  fontFamily: {
    regular: string;
    medium: string;
    semiBold: string;
    bold: string;
    mono: string;
  };
  fontSize: {
    xs: number;
    sm: number;
    md: number;
    lg: number;
    xl: number;
    xxl: number;
    xxxl: number;
  };
  lineHeight: {
    xs: number;
    sm: number;
    md: number;
    lg: number;
    xl: number;
    xxl: number;
    xxxl: number;
  };
  fontWeight: {
    regular: string;
    medium: string;
    semiBold: string;
    bold: string;
  };
}

export interface BorderRadiusTokens {
  none: number;
  sm: number;
  md: number;
  lg: number;
  xl: number;
  full: number;
}

export interface ShadowTokens {
  sm: {
    shadowColor: string;
    shadowOffset: { width: number; height: number };
    shadowOpacity: number;
    shadowRadius: number;
    elevation: number;
  };
  md: {
    shadowColor: string;
    shadowOffset: { width: number; height: number };
    shadowOpacity: number;
    shadowRadius: number;
    elevation: number;
  };
  lg: {
    shadowColor: string;
    shadowOffset: { width: number; height: number };
    shadowOpacity: number;
    shadowRadius: number;
    elevation: number;
  };
}

export interface ThemeTokens {
  name: string;
  isDark: boolean;
  colors: ColorTokens;
  spacing: SpacingTokens;
  typography: TypographyTokens;
  borderRadius: BorderRadiusTokens;
  shadows: ShadowTokens;
}

// ── Shared Tokens ────────────────────────────────────────────────────

const sharedSpacing: SpacingTokens = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
};

const sharedTypography: TypographyTokens = {
  fontFamily: {
    regular: 'System',
    medium: 'System',
    semiBold: 'System',
    bold: 'System',
    mono: 'Courier',
  },
  fontSize: {
    xs: 10,
    sm: 12,
    md: 14,
    lg: 16,
    xl: 18,
    xxl: 22,
    xxxl: 28,
  },
  lineHeight: {
    xs: 14,
    sm: 16,
    md: 20,
    lg: 24,
    xl: 26,
    xxl: 30,
    xxxl: 36,
  },
  fontWeight: {
    regular: '400',
    medium: '500',
    semiBold: '600',
    bold: '700',
  },
};

const sharedBorderRadius: BorderRadiusTokens = {
  none: 0,
  sm: 4,
  md: 8,
  lg: 12,
  xl: 16,
  full: 9999,
};

// ── Light Theme ──────────────────────────────────────────────────────

export const LightTheme: ThemeTokens = {
  name: 'light',
  isDark: false,
  colors: {
    background: '#ffffff',
    foreground: '#0f172a',
    primary: '#10b981',
    primaryForeground: '#ffffff',
    secondary: '#f1f5f9',
    secondaryForeground: '#0f172a',
    accent: '#06b6d4',
    accentForeground: '#ffffff',
    muted: '#f1f5f9',
    mutedForeground: '#64748b',
    destructive: '#ef4444',
    destructiveForeground: '#ffffff',
    card: '#ffffff',
    cardForeground: '#0f172a',
    border: '#e2e8f0',
    input: '#e2e8f0',
    ring: '#10b981',
    success: '#22c55e',
    successForeground: '#ffffff',
    warning: '#f59e0b',
    warningForeground: '#ffffff',
    info: '#3b82f6',
    infoForeground: '#ffffff',
    overlay: 'rgba(0, 0, 0, 0.5)',
    skeleton: '#e2e8f0',
    skeletonHighlight: '#f1f5f9',
    // Semantic aliases
    text: '#0f172a',
    textSecondary: '#64748b',
    textTertiary: '#94a3b8',
    textInverse: '#ffffff',
    surface: '#ffffff',
    surfaceSecondary: '#f1f5f9',
    surfaceTertiary: '#e2e8f0',
    error: '#ef4444',
    successLight: '#dcfce7',
    warningLight: '#fef3c7',
    errorLight: '#fee2e2',
    infoLight: '#dbeafe',
    borderLight: '#f1f5f9',
  },
  spacing: sharedSpacing,
  typography: sharedTypography,
  borderRadius: sharedBorderRadius,
  shadows: {
    sm: {
      shadowColor: '#000000',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.05,
      shadowRadius: 2,
      elevation: 1,
    },
    md: {
      shadowColor: '#000000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.1,
      shadowRadius: 4,
      elevation: 3,
    },
    lg: {
      shadowColor: '#000000',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.15,
      shadowRadius: 8,
      elevation: 6,
    },
  },
};

// ── Dark Theme ───────────────────────────────────────────────────────

export const DarkTheme: ThemeTokens = {
  name: 'dark',
  isDark: true,
  colors: {
    background: '#0f172a',
    foreground: '#f1f5f9',
    primary: '#34d399',
    primaryForeground: '#0f172a',
    secondary: '#1e293b',
    secondaryForeground: '#f1f5f9',
    accent: '#22d3ee',
    accentForeground: '#0f172a',
    muted: '#1e293b',
    mutedForeground: '#94a3b8',
    destructive: '#f87171',
    destructiveForeground: '#0f172a',
    card: '#1e293b',
    cardForeground: '#f1f5f9',
    border: '#334155',
    input: '#334155',
    ring: '#34d399',
    success: '#4ade80',
    successForeground: '#0f172a',
    warning: '#fbbf24',
    warningForeground: '#0f172a',
    info: '#60a5fa',
    infoForeground: '#0f172a',
    overlay: 'rgba(0, 0, 0, 0.7)',
    skeleton: '#334155',
    skeletonHighlight: '#475569',
    // Semantic aliases
    text: '#f1f5f9',
    textSecondary: '#94a3b8',
    textTertiary: '#64748b',
    textInverse: '#0f172a',
    surface: '#1e293b',
    surfaceSecondary: '#334155',
    surfaceTertiary: '#475569',
    error: '#f87171',
    successLight: 'rgba(74, 222, 128, 0.15)',
    warningLight: 'rgba(251, 191, 36, 0.15)',
    errorLight: 'rgba(248, 113, 113, 0.15)',
    infoLight: 'rgba(96, 165, 250, 0.15)',
    borderLight: '#1e293b',
  },
  spacing: sharedSpacing,
  typography: sharedTypography,
  borderRadius: sharedBorderRadius,
  shadows: {
    sm: {
      shadowColor: '#000000',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.2,
      shadowRadius: 2,
      elevation: 1,
    },
    md: {
      shadowColor: '#000000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.3,
      shadowRadius: 4,
      elevation: 3,
    },
    lg: {
      shadowColor: '#000000',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.4,
      shadowRadius: 8,
      elevation: 6,
    },
  },
};

// ── OLED Theme ───────────────────────────────────────────────────────

export const OledTheme: ThemeTokens = {
  name: 'oled',
  isDark: true,
  colors: {
    background: '#000000',
    foreground: '#f1f5f9',
    primary: '#34d399',
    primaryForeground: '#000000',
    secondary: '#0a0a0a',
    secondaryForeground: '#f1f5f9',
    accent: '#22d3ee',
    accentForeground: '#000000',
    muted: '#0a0a0a',
    mutedForeground: '#94a3b8',
    destructive: '#f87171',
    destructiveForeground: '#000000',
    card: '#0a0a0a',
    cardForeground: '#f1f5f9',
    border: '#1a1a2e',
    input: '#1a1a2e',
    ring: '#34d399',
    success: '#4ade80',
    successForeground: '#000000',
    warning: '#fbbf24',
    warningForeground: '#000000',
    info: '#60a5fa',
    infoForeground: '#000000',
    overlay: 'rgba(0, 0, 0, 0.85)',
    skeleton: '#1a1a2e',
    skeletonHighlight: '#2a2a3e',
    // Semantic aliases
    text: '#f1f5f9',
    textSecondary: '#94a3b8',
    textTertiary: '#64748b',
    textInverse: '#000000',
    surface: '#0a0a0a',
    surfaceSecondary: '#1a1a2e',
    surfaceTertiary: '#2a2a3e',
    error: '#f87171',
    successLight: 'rgba(74, 222, 128, 0.12)',
    warningLight: 'rgba(251, 191, 36, 0.12)',
    errorLight: 'rgba(248, 113, 113, 0.12)',
    infoLight: 'rgba(96, 165, 250, 0.12)',
    borderLight: '#0a0a0a',
  },
  spacing: sharedSpacing,
  typography: sharedTypography,
  borderRadius: sharedBorderRadius,
  shadows: {
    sm: {
      shadowColor: '#000000',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.3,
      shadowRadius: 2,
      elevation: 1,
    },
    md: {
      shadowColor: '#000000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.4,
      shadowRadius: 4,
      elevation: 3,
    },
    lg: {
      shadowColor: '#000000',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.5,
      shadowRadius: 8,
      elevation: 6,
    },
  },
};

// ── Theme Map ────────────────────────────────────────────────────────

export const themes: Record<ThemeMode, ThemeTokens> = {
  light: LightTheme,
  dark: DarkTheme,
  oled: OledTheme,
};

// ── Theme Mode Type ──────────────────────────────────────────────────

export type ThemeMode = 'light' | 'dark' | 'oled';

/**
 * Get a theme by its mode name.
 */
export function getTheme(mode: ThemeMode): ThemeTokens {
  return themes[mode];
}
