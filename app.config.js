const path = require('path');
const appJson = require('./app.json');

try {
  require('dotenv').config({ path: path.resolve(__dirname, '.env') });
} catch {
  // dotenv optional; Expo CLI also loads EXPO_PUBLIC_* from .env
}

/** @type {import('@expo/config').ExpoConfig} */
module.exports = () => {
  const mapsKey = process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY?.trim() || '';
  const { expo } = appJson;

  const plugins = [...(expo.plugins || [])];
  if (mapsKey && !plugins.some((p) => p === './plugins/withGoogleMapsPod.js')) {
    plugins.push('./plugins/withGoogleMapsPod.js');
  }

  return {
    expo: {
      ...expo,
      plugins,
      ios: {
        ...expo.ios,
        config: {
          ...(expo.ios?.config || {}),
          ...(mapsKey ? { googleMapsApiKey: mapsKey } : {}),
        },
      },
      android: {
        ...expo.android,
        config: {
          ...(expo.android?.config || {}),
          ...(mapsKey ? { googleMaps: { apiKey: mapsKey } } : {}),
        },
      },
    },
  };
};
