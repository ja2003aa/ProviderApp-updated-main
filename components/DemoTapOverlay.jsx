import * as Device from 'expo-device';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Platform, StyleSheet, View } from 'react-native';

/** Matches iOS Simulator “Show Single Touches”. */
const DOT_SIZE = 32;
const DOT_RADIUS = DOT_SIZE / 2;
const FADE_MS = 200;

const TapOverlayContext = createContext(null);

function isTapOverlayEnabled() {
  if (Platform.OS === 'web') return false;
  if (process.env.EXPO_PUBLIC_SHOW_TAPS === '0') return false;
  if (process.env.EXPO_PUBLIC_SHOW_TAPS === '1') return true;
  return __DEV__ && Device.isDevice === false;
}

function TapDot({ x, y, fading, onGone }) {
  const opacity = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (!fading) return undefined;
    const animation = Animated.timing(opacity, {
      toValue: 0,
      duration: FADE_MS,
      useNativeDriver: true,
    });
    animation.start(({ finished }) => {
      if (finished) onGone?.();
    });
    return () => animation.stop();
  }, [fading, onGone, opacity]);

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.dot,
        {
          left: x - DOT_RADIUS,
          top: y - DOT_RADIUS,
          opacity,
        },
      ]}
    />
  );
}

function TapDotsHost({ markers, onGone }) {
  return (
    <View pointerEvents="none" style={styles.overlay}>
      {Object.entries(markers).map(([id, marker]) => (
        <TapDot
          key={id}
          x={marker.x}
          y={marker.y}
          fading={marker.fading}
          onGone={() => onGone(id)}
        />
      ))}
    </View>
  );
}

export function TapOverlayProvider({ children }) {
  const enabled = useMemo(() => isTapOverlayEnabled(), []);
  const [markers, setMarkers] = useState({});

  const upsertTouches = useCallback((nativeEvent, fadingIds = []) => {
    if (!enabled) return;
    setMarkers((prev) => {
      const next = { ...prev };
      for (const touch of nativeEvent.touches || []) {
        next[String(touch.identifier)] = {
          x: touch.pageX,
          y: touch.pageY,
          fading: false,
        };
      }
      for (const id of fadingIds) {
        if (next[id]) next[id] = { ...next[id], fading: true };
      }
      return next;
    });
  }, [enabled]);

  const removeMarker = useCallback((id) => {
    setMarkers((prev) => {
      if (!prev[id]) return prev;
      const next = { ...prev };
      delete next[id];
      return next;
    });
  }, []);

  const value = useMemo(
    () => ({ enabled, upsertTouches, removeMarker }),
    [enabled, upsertTouches, removeMarker]
  );

  return (
    <TapOverlayContext.Provider value={value}>
      <View style={styles.root}>
        {children}
        {enabled ? <TapDotsHost markers={markers} onGone={removeMarker} /> : null}
      </View>
    </TapOverlayContext.Provider>
  );
}

export function TapTouchCapture({ children, style }) {
  const overlay = useContext(TapOverlayContext);
  const enabled = overlay?.enabled;
  const wrapStyle = style ?? styles.root;

  const onTouchStart = useCallback(
    (event) => {
      overlay?.upsertTouches(event.nativeEvent);
    },
    [overlay]
  );

  const onTouchMove = useCallback(
    (event) => {
      overlay?.upsertTouches(event.nativeEvent);
    },
    [overlay]
  );

  const onTouchEnd = useCallback(
    (event) => {
      const fadingIds = (event.nativeEvent.changedTouches || []).map((touch) =>
        String(touch.identifier)
      );
      overlay?.upsertTouches(event.nativeEvent, fadingIds);
    },
    [overlay]
  );

  if (!enabled) {
    return <View style={wrapStyle}>{children}</View>;
  }

  return (
    <View
      style={wrapStyle}
      onTouchStart={onTouchStart}
      onTouchMove={onTouchMove}
      onTouchEnd={onTouchEnd}
      onTouchCancel={onTouchEnd}
    >
      {children}
    </View>
  );
}

export default TapTouchCapture;

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    direction: 'ltr',
  },
  dot: {
    position: 'absolute',
    width: DOT_SIZE,
    height: DOT_SIZE,
    borderRadius: DOT_RADIUS,
    backgroundColor: 'rgba(128, 128, 128, 0.5)',
    borderWidth: 2,
    borderColor: 'rgb(128, 128, 128)',
  },
});
