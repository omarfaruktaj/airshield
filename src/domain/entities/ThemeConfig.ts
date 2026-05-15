/**
 * Entity representing theme/appearance configuration.
 * Controls the visual presentation of the app.
 */
export class ThemeConfig {
  public readonly themeName: string;
  public readonly colors: ThemeColors;
  public readonly isOled: boolean;

  private constructor(props: {
    themeName: string;
    colors: ThemeColors;
    isOled: boolean;
  }) {
    this.themeName = props.themeName;
    this.colors = Object.freeze({ ...props.colors });
    this.isOled = props.isOled;
    Object.freeze(this);
  }

  /**
   * Light theme color palette.
   */
  public static readonly lightColors: ThemeColors = {
    primary: '#10B981',
    primaryForeground: '#FFFFFF',
    background: '#F9FAFB',
    surface: '#FFFFFF',
    surfaceVariant: '#F3F4F6',
    text: '#111827',
    textSecondary: '#6B7280',
    error: '#EF4444',
    warning: '#F59E0B',
    success: '#10B981',
    border: '#E5E7EB',
  };

  /**
   * Dark theme color palette.
   */
  public static readonly darkColors: ThemeColors = {
    primary: '#34D399',
    primaryForeground: '#111827',
    background: '#111827',
    surface: '#1F2937',
    surfaceVariant: '#374151',
    text: '#F9FAFB',
    textSecondary: '#9CA3AF',
    error: '#F87171',
    warning: '#FBBF24',
    success: '#34D399',
    border: '#374151',
  };

  /**
   * OLED dark theme (true black) color palette.
   */
  public static readonly oledColors: ThemeColors = {
    primary: '#34D399',
    primaryForeground: '#000000',
    background: '#000000',
    surface: '#0A0A0A',
    surfaceVariant: '#1A1A1A',
    text: '#F9FAFB',
    textSecondary: '#9CA3AF',
    error: '#F87171',
    warning: '#FBBF24',
    success: '#34D399',
    border: '#1A1A1A',
  };

  /**
   * Default light theme.
   */
  public static readonly defaultLight = new ThemeConfig({
    themeName: 'light',
    colors: { ...ThemeConfig.lightColors },
    isOled: false,
  });

  /**
   * Default dark theme.
   */
  public static readonly defaultDark = new ThemeConfig({
    themeName: 'dark',
    colors: { ...ThemeConfig.darkColors },
    isOled: false,
  });

  /**
   * OLED dark theme.
   */
  public static readonly oledDark = new ThemeConfig({
    themeName: 'oled',
    colors: { ...ThemeConfig.oledColors },
    isOled: true,
  });

  /**
   * Factory method to create a ThemeConfig.
   */
  public static create(props: {
    themeName: string;
    colors?: Partial<ThemeColors>;
    isOled?: boolean;
  }): ThemeConfig {
    const baseColors =
      props.themeName === 'light'
        ? ThemeConfig.lightColors
        : props.isOled
          ? ThemeConfig.oledColors
          : ThemeConfig.darkColors;

    const colors: ThemeColors = { ...baseColors, ...props.colors };

    return new ThemeConfig({
      themeName: props.themeName,
      colors,
      isOled: props.isOled ?? false,
    });
  }

  /**
   * Reconstitute ThemeConfig from persistence.
   */
  public static reconstitute(props: {
    themeName: string;
    colors: ThemeColors;
    isOled: boolean;
  }): ThemeConfig {
    return new ThemeConfig(props);
  }

  /**
   * Create a new config with OLED mode toggled.
   */
  public withOled(isOled: boolean): ThemeConfig {
    const baseColors = isOled
      ? ThemeConfig.oledColors
      : this.themeName === 'light'
        ? ThemeConfig.lightColors
        : ThemeConfig.darkColors;
    return new ThemeConfig({
      ...this,
      isOled,
      colors: { ...baseColors },
    });
  }

  /**
   * Create a new config with switched theme.
   */
  public withTheme(themeName: string): ThemeConfig {
    const baseColors =
      themeName === 'light'
        ? ThemeConfig.lightColors
        : this.isOled
          ? ThemeConfig.oledColors
          : ThemeConfig.darkColors;
    return new ThemeConfig({
      themeName,
      isOled: this.isOled,
      colors: { ...baseColors },
    });
  }

  /**
   * Whether the current theme is dark.
   */
  public get isDark(): boolean {
    return this.themeName !== 'light';
  }
}

/**
 * Color palette definition for themes.
 */
export interface ThemeColors {
  primary: string;
  primaryForeground: string;
  background: string;
  surface: string;
  surfaceVariant: string;
  text: string;
  textSecondary: string;
  error: string;
  warning: string;
  success: string;
  border: string;
}
