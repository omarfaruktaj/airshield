/**
 * Tailwind CSS / NativeWind configuration for AirShield.
 *
 * Extends the default Tailwind config with:
 * - AirShield design tokens (shield-green, shield-dark, accent colors)
 * - NativeWind v4 preset for React Native compatibility
 * - Custom font family mappings
 * - Extended spacing, border-radius, and shadow scales
 */

/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './app/**/*.{ts,tsx}',
    './src/**/*.{ts,tsx}',
    './components/**/*.{ts,tsx}',
  ],
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      colors: {
        // ── AirShield Brand Colors ───────────────────────────────────
        'shield-green': {
          50: '#ecfdf5',
          100: '#d1fae5',
          200: '#a7f3d0',
          300: '#6ee7b7',
          400: '#34d399',
          500: '#10b981',
          600: '#059669',
          700: '#047857',
          800: '#065f46',
          900: '#064e3b',
          950: '#022c22',
        },
        'shield-dark': {
          50: '#f8fafc',
          100: '#f1f5f9',
          200: '#e2e8f0',
          300: '#cbd5e1',
          400: '#94a3b8',
          500: '#64748b',
          600: '#475569',
          700: '#334155',
          800: '#1e293b',
          900: '#0f172a',
          950: '#020617',
        },
        accent: {
          cyan: '#06b6d4',
          'cyan-light': '#22d3ee',
          amber: '#f59e0b',
          'amber-light': '#fbbf24',
          red: '#ef4444',
          'red-light': '#f87171',
        },
      },
      fontFamily: {
        sans: ['System'],
        mono: ['Courier'],
      },
      spacing: {
        '4.5': '18px',
        '13': '52px',
        '15': '60px',
        '18': '72px',
      },
      borderRadius: {
        '4xl': '2rem',
      },
      boxShadow: {
        'shield-sm': '0px 1px 2px rgba(0, 0, 0, 0.05)',
        'shield-md': '0px 2px 4px rgba(0, 0, 0, 0.1)',
        'shield-lg': '0px 4px 8px rgba(0, 0, 0, 0.15)',
      },
    },
  },
  plugins: [],
};
