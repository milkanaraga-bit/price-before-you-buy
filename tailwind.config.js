/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./App.tsx', './src/**/*.{js,jsx,ts,tsx}'],
  presets: [require('nativewind/preset')],
  // 'class' (not 'media') so the in-app theme toggle (useUiStore) can
  // override the OS setting instead of only ever following it.
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        // Primary brand green — the "save money" color across the app
        // (best-price badges, primary buttons, active nav state).
        primary: {
          50: '#EFFCF3',
          100: '#D7F6E1',
          200: '#B0EDC5',
          300: '#7EDCA3',
          400: '#48C57E',
          500: '#22A85F',
          600: '#16A34A',
          700: '#117D3B',
          800: '#0F6431',
          900: '#0D5229',
        },
        // Warm accent for "savings" call-outs (₱ saved, best-price ribbon)
        // — a green-on-green highlight doesn't stand out, so this is
        // deliberately the one non-green brand color.
        accent: {
          50: '#FFF8EB',
          100: '#FFEBC2',
          200: '#FFD98A',
          300: '#FFC152',
          400: '#FFA826',
          500: '#F58F0B',
          600: '#D97206',
          700: '#B35507',
          800: '#8F420C',
          900: '#75360D',
        },
        danger: {
          100: '#FEE2E2',
          500: '#EF4444',
          700: '#B91C1C',
        },
        surface: {
          light: '#FFFFFF',
          dark: '#0F1712',
        },
      },
      fontFamily: {
        sans: ['System'],
      },
    },
  },
  plugins: [],
};
