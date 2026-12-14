import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  // Mağazalarda kalıcı kimlik: yayından önce kesinleştirilmeli (sonradan değişmez)
  appId: 'com.cubeacademy.app',
  appName: 'Cube Academy',
  webDir: 'dist',
  backgroundColor: '#2340c9',
  plugins: {
    SplashScreen: { launchAutoHide: false, backgroundColor: '#2340c9', showSpinner: false },
    StatusBar: { overlaysWebView: false, backgroundColor: '#2340c9' }
  },
  android: { allowMixedContent: false }
};
export default config;
