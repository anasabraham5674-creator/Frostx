import type { CapacitorConfig } from '@capacitor/cli';

/**
 * The packaged Android app.
 *
 * The web build is a static export in `out/`, bundled into the APK, so the app
 * opens with no server and no network. `CapacitorHttp` is enabled because the
 * board sits on the farm's LAN: the native bridge sends the control key header
 * without a CORS preflight and is not subject to mixed-content rules, which is
 * exactly what a browser page cannot do.
 */
const config: CapacitorConfig = {
  appId: 'com.frostx.app',
  appName: 'FrostX',
  webDir: 'out',
  android: {
    allowMixedContent: false,
  },
  server: {
    androidScheme: 'https',
  },
  plugins: {
    CapacitorHttp: {
      enabled: true,
    },
  },
};

export default config;
