/**
 * i18n configuration for AirShield.
 *
 * - English is the default language with inline resources
 * - Other languages can be lazy-loaded
 * - Uses expo-localization for automatic device language detection
 */

import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { getLocales } from 'expo-localization';
import en from './en.json';
import { logger } from '@/infrastructure/monitoring/Logger';

// ── Type Definitions ─────────────────────────────────────────────────

/** Deep key-of type for type-safe translation keys */
type DeepKeys<T> = T extends object
  ? {
      [K in keyof T & string]: T[K] extends object ? `${K}.${DeepKeys<T[K]>}` : K;
    }[keyof T & string]
  : never;

export type TranslationKey = DeepKeys<typeof en>;

// ── Language Resources ───────────────────────────────────────────────

const resources = {
  en: { translation: en },
};

// ── Supported Languages ──────────────────────────────────────────────

// Only list languages that have actual translation resources.
// To add a new language:
// 1. Create a translation file (e.g., src/infrastructure/i18n/es.json)
// 2. Import it and add it to the `resources` object above
// 3. Add the language entry here
export const SUPPORTED_LANGUAGES = [
  { code: 'en', name: 'English', nativeName: 'English' },
] as const;

export type SupportedLanguageCode = (typeof SUPPORTED_LANGUAGES)[number]['code'];

// ── Device Language Detection ────────────────────────────────────────

function getDeviceLanguage(): string {
  try {
    const locales = getLocales();
    if (locales && locales.length > 0) {
      return locales[0]?.languageCode ?? 'en';
    }
  } catch {
    // Fallback to English
  }
  return 'en';
}

// ── i18next Initialization ───────────────────────────────────────────

const deviceLanguage = getDeviceLanguage();

i18n.use(initReactI18next).init({
  resources,
  lng: deviceLanguage,
  fallbackLng: 'en',
  ns: ['translation'],
  defaultNS: 'translation',

  interpolation: {
    escapeValue: false, // React already handles XSS
  },

  // Performance optimizations
  load: 'languageOnly', // Use 'en' instead of 'en-US'
  nonExplicitSupportedLngs: true,

  // Missing key handling
  saveMissing: __DEV__,
  missingKeyHandler: (lngs, ns, key) => {
    if (__DEV__) {
      logger.warn('i18n', `Missing translation key: "${key}" for language: ${lngs.join(', ')}`);
    }
  },

  react: {
    useSuspense: false, // Avoid suspense issues on React Native
  },
});

export default i18n;
