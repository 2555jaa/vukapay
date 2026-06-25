import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.vukapay.app',
  appName: 'Vuka Pay',
  webDir: 'dist',

  android: {
    // Avoiding cleartext by default. If your API uses HTTP, enable cleartext for Android.
    allowMixedContent: false,
  },

  plugins: {
    SplashScreen: {
      launchAutoHide: true,
      android: {
        backgroundColor: '#ffffff',
      },
    },
  },
};

export default config;