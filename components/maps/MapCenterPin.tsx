import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, View } from 'react-native';

const ACCENT = '#9884b4';

/**
 * Fixed center pin overlay — works without native AIRMapMarker (Expo Go / partial native builds).
 */
export default function MapCenterPin() {
  return (
    <View style={styles.wrap} pointerEvents="none">
      <View style={styles.pin}>
        <View style={styles.circle} />
        <View style={styles.tail} />
      </View>
      <View style={styles.shadow}>
        <Ionicons name="ellipse" size={14} color="rgba(0,0,0,0.15)" />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 10,
  },
  pin: {
    alignItems: 'center',
    marginBottom: 28,
  },
  circle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: ACCENT,
    borderWidth: 3,
    borderColor: '#fff',
  },
  tail: {
    width: 0,
    height: 0,
    borderLeftWidth: 6,
    borderRightWidth: 6,
    borderTopWidth: 10,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderTopColor: ACCENT,
    marginTop: -2,
  },
  shadow: {
    position: 'absolute',
    bottom: '50%',
    marginBottom: 8,
    opacity: 0.6,
  },
});
