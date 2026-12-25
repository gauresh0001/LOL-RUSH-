const config = {
  appId: 'com.gaureshgames.lolrush',
  appName: 'LOL RUSH!',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
  android: {
    allowMixedContent: true,
    backgroundColor: '#0F1B3D',
    webContentsDebuggingEnabled: false,
  },
  plugins: {
    ScreenOrientation: {
      defaultOrientation: 'landscape-primary',
    },
    StatusBar: {
      overlaysWebView: true,
      style: 'DARK',
      backgroundColor: '#0F1B3D',
    },
    SplashScreen: {
      launchAutoHide: true,
      launchShowDuration: 1200,
      backgroundColor: '#0F1B3D',
      showSpinner: false,
    },
  },
};

export default config;
