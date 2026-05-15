/**
 * useTranslation - Hook wrapping i18next useTranslation with typed keys.
 *
 * Provides type-safe translation key access for AirShield components.
 */

import { useTranslation as useI18nextTranslation } from 'react-i18next';
import type { TranslationKey } from './i18n';

// ── Return Type ──────────────────────────────────────────────────────

export interface UseTranslationReturn {
  /** Translate a key with type-safe key argument */
  t: (key: TranslationKey, options?: Record<string, string | number>) => string;
  /** Current language code */
  i18n: {
    language: string;
    changeLanguage: (lng: string) => Promise<void>;
    options: {
      resources?: Record<string, { translation: Record<string, unknown> }>;
    };
  };
  /** Ready flag - true when translations are loaded */
  ready: boolean;
}

// ── Hook ─────────────────────────────────────────────────────────────

/**
 * Type-safe translation hook for AirShield.
 *
 * Usage:
 * ```tsx
 * const { t } = useTranslation();
 * return <Text>{t('shield.title')}</Text>;
 * ```
 *
 * For interpolation:
 * ```tsx
 * const { t } = useTranslation();
 * return <Text>{t('settings.version', { version: '1.0.0' })}</Text>;
 * ```
 */
export function useTranslation(): UseTranslationReturn {
  const { t, i18n, ready } = useI18nextTranslation();

  return {
    t: (key: TranslationKey, options?: Record<string, string | number>) =>
      t(key, options) as string,
    i18n: {
      language: i18n.language,
      changeLanguage: async (lng: string) => {
        await i18n.changeLanguage(lng);
      },
      options: i18n.options as UseTranslationReturn['i18n']['options'],
    },
    ready,
  };
}
