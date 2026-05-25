import React, { forwardRef } from 'react';
import { Platform, StyleSheet, type ViewStyle } from 'react-native';
import MapView, { type MapViewProps } from 'react-native-maps';
import { hasGoogleMapsApiKey } from '../../lib/maps/googleMapsConfig';
import { isMapViewNativeLinked } from '../../lib/maps/mapNative';
import { getMapProvider } from '../../lib/maps/mapProvider';
import { MapsUnavailable } from './MapsUnavailable';

type Props = MapViewProps & {
  style?: ViewStyle;
};

const GoogleMapView = forwardRef<MapView, Props>(function GoogleMapView(
  { style, children, showsUserLocation = false, ...rest },
  ref
) {
  if (Platform.OS === 'web') {
    return <MapsUnavailable style={style} />;
  }

  if (!isMapViewNativeLinked()) {
    return <MapsUnavailable style={style} />;
  }

  if (!hasGoogleMapsApiKey()) {
    return <MapsUnavailable style={style} />;
  }

  const provider = getMapProvider();

  return (
    <MapView
      ref={ref}
      style={[styles.map, style]}
      {...(provider ? { provider } : {})}
      showsUserLocation={showsUserLocation}
      {...rest}
    >
      {children}
    </MapView>
  );
});

const styles = StyleSheet.create({
  map: { flex: 1 },
});

export default GoogleMapView;
