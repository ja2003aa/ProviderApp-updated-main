import { Platform, UIManager } from 'react-native';

const IOS_MAP_VIEW_NAMES = ['AIRGoogleMap', 'AIRMap'] as const;
const IOS_MARKER_NAMES = ['AIRGoogleMapMarker', 'AIRMapMarker'] as const;

function hasNativeView(name: string): boolean {
  try {
    return !!UIManager.hasViewManagerConfig(name);
  } catch {
    return false;
  }
}

/** Native map view (AIRMap or AIRGoogleMap) is registered in the current Dev Client binary. */
export function isMapViewNativeLinked(): boolean {
  if (Platform.OS === 'web') return false;
  if (Platform.OS === 'android') return hasNativeView('AIRMap');
  return IOS_MAP_VIEW_NAMES.some(hasNativeView);
}

export function isIosGoogleMapsLinked(): boolean {
  if (Platform.OS !== 'ios') return false;
  return hasNativeView('AIRGoogleMap');
}

export function isIosAppleMapsLinked(): boolean {
  if (Platform.OS !== 'ios') return false;
  return hasNativeView('AIRMap');
}

export function isMapMarkerNativeLinked(): boolean {
  if (Platform.OS === 'web') return false;
  if (Platform.OS === 'android') return hasNativeView('AIRMapMarker');
  if (isIosGoogleMapsLinked()) return hasNativeView('AIRGoogleMapMarker');
  return hasNativeView('AIRMapMarker');
}
