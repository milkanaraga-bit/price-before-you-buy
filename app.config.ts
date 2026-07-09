import type { ExpoConfig, ConfigContext } from 'expo/config';

// Dynamic config (not app.json) specifically so native build values like
// the Google Maps API keys can be read from the environment at build time
// instead of being hardcoded into version-controlled config. EAS Build
// injects these from its configured environment variables/secrets; local
// builds read them from a .env file (see .env.example).
export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: 'Price Before You Buy',
  slug: 'price-before-you-buy',
  scheme: 'pricebeforeyoubuy',
  version: '0.1.0',
  orientation: 'portrait',
  icon: './assets/images/icon.png',
  userInterfaceStyle: 'automatic',
  assetBundlePatterns: ['**/*'],
  ios: {
    supportsTablet: false,
    bundleIdentifier: 'ph.pricebeforeyoubuy.app',
    infoPlist: {
      NSCameraUsageDescription:
        'We use your camera to scan product barcodes so we can show you prices instantly.',
      NSLocationWhenInUseUsageDescription:
        'We use your location to show nearby stores and their prices.',
      NSPhotoLibraryUsageDescription:
        'We use your photo library so you can attach a shelf price photo or receipt to a price report.',
    },
    config: {
      googleMapsApiKey: process.env.GOOGLE_MAPS_IOS_API_KEY,
    },
  },
  android: {
    package: 'ph.pricebeforeyoubuy.app',
    adaptiveIcon: {
      foregroundImage: './assets/images/adaptive-icon.png',
      backgroundColor: '#16A34A',
    },
    permissions: [
      'CAMERA',
      'ACCESS_COARSE_LOCATION',
      'ACCESS_FINE_LOCATION',
      'POST_NOTIFICATIONS',
    ],
    config: {
      googleMaps: {
        apiKey: process.env.GOOGLE_MAPS_ANDROID_API_KEY,
      },
    },
  },
  web: {
    favicon: './assets/images/favicon.png',
  },
  plugins: [
    [
      'expo-camera',
      {
        cameraPermission:
          'We use your camera to scan product barcodes so we can show you prices instantly.',
      },
    ],
    [
      'expo-location',
      {
        locationWhenInUsePermission:
          'We use your location to show nearby stores and their prices.',
      },
    ],
    [
      'expo-notifications',
      {
        icon: './assets/images/icon.png',
        color: '#16A34A',
      },
    ],
    'expo-secure-store',
    [
      'expo-splash-screen',
      {
        image: './assets/images/splash-icon.png',
        imageWidth: 200,
        resizeMode: 'contain',
        backgroundColor: '#ffffff',
        dark: {
          backgroundColor: '#0F1712',
        },
      },
    ],
  ],
  extra: {
    eas: {
      projectId: process.env.EAS_PROJECT_ID ?? 'REPLACE_WITH_EAS_PROJECT_ID',
    },
  },
});
