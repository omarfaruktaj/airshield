import { ThemeConfig, ThemeColors } from '@/domain/entities/ThemeConfig';

describe('ThemeConfig Entity', () => {
  // ── Factory: create() ────────────────────────────────────────────────

  describe('create()', () => {
    it('should create a light theme config', () => {
      const config = ThemeConfig.create({ themeName: 'light' });

      expect(config.themeName).toBe('light');
      expect(config.isOled).toBe(false);
      expect(config.isDark).toBe(false);
      expect(config.colors.primary).toBe(ThemeConfig.lightColors.primary);
      expect(config.colors.background).toBe(ThemeConfig.lightColors.background);
    });

    it('should create a dark theme config', () => {
      const config = ThemeConfig.create({ themeName: 'dark' });

      expect(config.themeName).toBe('dark');
      expect(config.isOled).toBe(false);
      expect(config.isDark).toBe(true);
      expect(config.colors.primary).toBe(ThemeConfig.darkColors.primary);
    });

    it('should create an OLED theme config', () => {
      const config = ThemeConfig.create({ themeName: 'dark', isOled: true });

      expect(config.isOled).toBe(true);
      expect(config.isDark).toBe(true);
      expect(config.colors.background).toBe(ThemeConfig.oledColors.background);
    });

    it('should override specific colors', () => {
      const config = ThemeConfig.create({
        themeName: 'light',
        colors: { primary: '#FF0000' },
      });

      expect(config.colors.primary).toBe('#FF0000');
      // Other colors should still be from the light palette
      expect(config.colors.background).toBe(ThemeConfig.lightColors.background);
    });
  });

  // ── Factory: reconstitute() ─────────────────────────────────────────

  describe('reconstitute()', () => {
    it('should restore from persistence data', () => {
      const config = ThemeConfig.reconstitute({
        themeName: 'dark',
        colors: { ...ThemeConfig.darkColors },
        isOled: false,
      });

      expect(config.themeName).toBe('dark');
      expect(config.isDark).toBe(true);
    });
  });

  // ── Immutability ────────────────────────────────────────────────────

  describe('immutability', () => {
    it('should be frozen after creation', () => {
      const config = ThemeConfig.create({ themeName: 'light' });
      expect(Object.isFrozen(config)).toBe(true);
    });

    it('should freeze colors object', () => {
      const config = ThemeConfig.create({ themeName: 'light' });
      expect(Object.isFrozen(config.colors)).toBe(true);
    });
  });

  // ── withOled() ─────────────────────────────────────────────────────

  describe('withOled()', () => {
    it('should switch to OLED colors', () => {
      const config = ThemeConfig.create({ themeName: 'dark', isOled: false });
      const oledConfig = config.withOled(true);

      expect(config.isOled).toBe(false);
      expect(oledConfig.isOled).toBe(true);
      expect(oledConfig.colors.background).toBe(ThemeConfig.oledColors.background);
    });

    it('should switch back to dark colors from OLED', () => {
      const config = ThemeConfig.create({ themeName: 'dark', isOled: true });
      const darkConfig = config.withOled(false);

      expect(darkConfig.isOled).toBe(false);
      expect(darkConfig.colors.background).toBe(ThemeConfig.darkColors.background);
    });

    it('should use light colors when switching off OLED in light mode', () => {
      const config = ThemeConfig.create({ themeName: 'light' });
      const updated = config.withOled(false);

      expect(updated.colors.background).toBe(ThemeConfig.lightColors.background);
    });
  });

  // ── withTheme() ────────────────────────────────────────────────────

  describe('withTheme()', () => {
    it('should switch from light to dark', () => {
      const config = ThemeConfig.create({ themeName: 'light' });
      const darkConfig = config.withTheme('dark');

      expect(config.themeName).toBe('light');
      expect(darkConfig.themeName).toBe('dark');
      expect(darkConfig.colors.primary).toBe(ThemeConfig.darkColors.primary);
    });

    it('should preserve OLED setting when switching theme', () => {
      const config = ThemeConfig.create({ themeName: 'dark', isOled: true });
      const lightConfig = config.withTheme('light');

      expect(lightConfig.isOled).toBe(true);
    });
  });

  // ── Computed Getters ────────────────────────────────────────────────

  describe('isDark', () => {
    it('should return false for light theme', () => {
      const config = ThemeConfig.create({ themeName: 'light' });
      expect(config.isDark).toBe(false);
    });

    it('should return true for dark theme', () => {
      const config = ThemeConfig.create({ themeName: 'dark' });
      expect(config.isDark).toBe(true);
    });
  });

  // ── Static Color Palettes ──────────────────────────────────────────

  describe('static color palettes', () => {
    it('should have all required color keys in light palette', () => {
      const requiredKeys: (keyof ThemeColors)[] = [
        'primary',
        'primaryForeground',
        'background',
        'surface',
        'surfaceVariant',
        'text',
        'textSecondary',
        'error',
        'warning',
        'success',
        'border',
      ];

      for (const key of requiredKeys) {
        expect(ThemeConfig.lightColors[key]).toBeDefined();
      }
    });

    it('should have all required color keys in dark palette', () => {
      const requiredKeys: (keyof ThemeColors)[] = [
        'primary',
        'primaryForeground',
        'background',
        'surface',
        'surfaceVariant',
        'text',
        'textSecondary',
        'error',
        'warning',
        'success',
        'border',
      ];

      for (const key of requiredKeys) {
        expect(ThemeConfig.darkColors[key]).toBeDefined();
      }
    });

    it('should have all required color keys in OLED palette', () => {
      const requiredKeys: (keyof ThemeColors)[] = [
        'primary',
        'primaryForeground',
        'background',
        'surface',
        'surfaceVariant',
        'text',
        'textSecondary',
        'error',
        'warning',
        'success',
        'border',
      ];

      for (const key of requiredKeys) {
        expect(ThemeConfig.oledColors[key]).toBeDefined();
      }
    });
  });

  // ── Static Defaults ────────────────────────────────────────────────

  describe('static defaults', () => {
    it('should have a defaultLight instance', () => {
      expect(ThemeConfig.defaultLight.themeName).toBe('light');
      expect(ThemeConfig.defaultLight.isDark).toBe(false);
    });

    it('should have a defaultDark instance', () => {
      expect(ThemeConfig.defaultDark.themeName).toBe('dark');
      expect(ThemeConfig.defaultDark.isDark).toBe(true);
    });

    it('should have an oledDark instance', () => {
      expect(ThemeConfig.oledDark.themeName).toBe('oled'); // themeName is 'oled'
      expect(ThemeConfig.oledDark.isOled).toBe(true);
    });
  });
});
