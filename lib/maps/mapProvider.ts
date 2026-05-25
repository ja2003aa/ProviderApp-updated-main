import { Platform } from 'react-native';
import { PROVIDER_GOOGLE, type Provider } from 'react-native-maps';
import { isIosGoogleMapsLinked, isMapViewNativeLinked } from './mapNative';

/**
 * Google on Android and on iOS when AirGoogleMaps is in the Dev Client build.
 * Otherwise Apple Maps (undefined provider) when only AIRMap is linked.
 */
export function getMapProvider(): Provider | undefined {
  if (Platform.OS === 'web' || !isMapViewNativeLinked()) return undefined;
  if (Platform.OS === 'android') return PROVIDER_GOOGLE;
  if (isIosGoogleMapsLinked()) return PROVIDER_GOOGLE;
  return undefined;
}
