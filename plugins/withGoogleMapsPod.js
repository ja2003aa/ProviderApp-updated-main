/**
 * Ensures react-native-google-maps is linked on iOS when ios.config.googleMapsApiKey is set.
 * Expo prebuild usually applies this; use if the ios/ folder was created before react-native-maps.
 */
const { IOSConfig } = require('@expo/config-plugins');

/** @type {import('@expo/config-plugins').ConfigPlugin} */
module.exports = function withGoogleMapsPod(config) {
  return IOSConfig.Maps.withMaps(config);
};
