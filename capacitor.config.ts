import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  appId: 'app.dimebox',
  appName: 'Dime Box',
  webDir: 'dist',
  android: {
    // Data lives in the WebView's IndexedDB; never allow plain-HTTP content.
    allowMixedContent: false,
  },
  plugins: {
    // The app is always light: keep the status bar icons dark even when the phone is in dark mode.
    SystemBars: { style: 'LIGHT' },
  },
}

export default config
