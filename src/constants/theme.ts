// Raw color values for contexts NativeWind's className can't reach:
// React Navigation's theme object, chart series colors, StatusBar style.
// Keep this in sync with tailwind.config.js `theme.extend.colors` — those
// drive className-based styling, this drives everything else.
export const colors = {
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
  neutral: {
    0: '#FFFFFF',
    50: '#F7F8F7',
    100: '#EEF1EE',
    200: '#DBE0DA',
    300: '#B7C0B5',
    400: '#8A968A',
    500: '#657065',
    600: '#4B554B',
    700: '#374037',
    800: '#232B23',
    900: '#141A14',
  },
  surface: {
    light: '#FFFFFF',
    dark: '#0F1712',
  },
} as const;

export const navigationLightTheme = {
  dark: false,
  colors: {
    primary: colors.primary[600],
    background: colors.neutral[50],
    card: colors.surface.light,
    text: colors.neutral[900],
    border: colors.neutral[200],
    notification: colors.accent[500],
  },
  fonts: {
    regular: { fontFamily: 'System', fontWeight: '400' as const },
    medium: { fontFamily: 'System', fontWeight: '500' as const },
    bold: { fontFamily: 'System', fontWeight: '700' as const },
    heavy: { fontFamily: 'System', fontWeight: '800' as const },
  },
};

export const navigationDarkTheme = {
  dark: true,
  colors: {
    primary: colors.primary[400],
    background: colors.surface.dark,
    card: colors.neutral[800],
    text: colors.neutral[50],
    border: colors.neutral[700],
    notification: colors.accent[400],
  },
  fonts: navigationLightTheme.fonts,
};
