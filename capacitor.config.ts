import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  appId: 'app.dimebox',
  appName: 'Dime Box',
  webDir: 'dist',
  android: {
    // Data lives in the WebView's IndexedDB; never allow plain-HTTP content.
    allowMixedContent: false,
  },
}

export default config
