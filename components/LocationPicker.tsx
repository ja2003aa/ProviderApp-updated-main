import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  useFonts,
  NotoNaskhArabic_400Regular,
  NotoNaskhArabic_500Medium,
  NotoNaskhArabic_600SemiBold,
} from '@expo-google-fonts/noto-naskh-arabic';
import type MapView from 'react-native-maps';
import GoogleMapView from './maps/GoogleMapView';
import MapCenterPin from './maps/MapCenterPin';
import {
  DEFAULT_MAP_CENTER,
  MAP_REGION_DELTA,
  MAP_REGION_DELTA_WIDE,
} from '../lib/maps/constants';
import { isValidCoordinate, regionFromCoordinate, type Coordinates } from '../lib/maps/coordinates';
import { ensureForegroundLocationPermission, getCurrentCoordinates } from '../lib/maps/location';

const ACCENT = '#9884b4';
const DEFAULT_REGION = regionFromCoordinate(DEFAULT_MAP_CENTER, MAP_REGION_DELTA_WIDE)!;

interface LocationPickerProps {
  visible: boolean;
  initialCoords?: Coordinates | null;
  onSelect: (coords: Coordinates) => void;
  onClose: () => void;
}

export default function LocationPicker({
  visible,
  initialCoords,
  onSelect,
  onClose,
}: LocationPickerProps) {
  const [fontsLoaded] = useFonts({
    NotoNaskhArabic_400Regular,
    NotoNaskhArabic_500Medium,
    NotoNaskhArabic_600SemiBold,
  });

  const mapRef = useRef<MapView>(null);
  const [selectedCoords, setSelectedCoords] = useState<Coordinates | null>(initialCoords ?? null);
  const [loading, setLoading] = useState(false);

  const animateTo = useCallback((coord: Coordinates, wide = false) => {
    mapRef.current?.animateToRegion(
      regionFromCoordinate(coord, wide ? MAP_REGION_DELTA_WIDE : MAP_REGION_DELTA)!,
      500
    );
  }, []);

  useEffect(() => {
    if (!visible) return;

    if (initialCoords && isValidCoordinate(initialCoords)) {
      setSelectedCoords(initialCoords);
      setTimeout(() => animateTo(initialCoords), 300);
    } else {
      setSelectedCoords(null);
      (async () => {
        setLoading(true);
        const coord = await getCurrentCoordinates();
        if (coord) {
          setSelectedCoords(coord);
          animateTo(coord);
        }
        setLoading(false);
      })();
    }
  }, [visible, initialCoords, animateTo]);

  const handleMapPress = (event: { nativeEvent: { coordinate: Coordinates } }) => {
    const { latitude, longitude } = event.nativeEvent.coordinate;
    const coord = { latitude, longitude };
    setSelectedCoords(coord);
    animateTo(coord);
  };

  const handleRegionChangeComplete = (region: {
    latitude: number;
    longitude: number;
  }) => {
    setSelectedCoords({
      latitude: region.latitude,
      longitude: region.longitude,
    });
  };

  const handleCurrentLocation = async () => {
    setLoading(true);
    const granted = await ensureForegroundLocationPermission();
    if (!granted) {
      Alert.alert('الإذن مطلوب', 'نحتاج إذن الموقع لتحديد موقع الاستديو على الخريطة.', [
        { text: 'حسناً' },
      ]);
      setLoading(false);
      return;
    }

    const coord = await getCurrentCoordinates();
    if (coord) {
      setSelectedCoords(coord);
      animateTo(coord);
    } else {
      Alert.alert('تنبيه', 'تعذّر تحديد الموقع الحالي. جرّبي النقر على الخريطة.');
    }
    setLoading(false);
  };

  const handleConfirm = () => {
    if (isValidCoordinate(selectedCoords)) {
      onSelect(selectedCoords);
      onClose();
    } else {
      Alert.alert('تنبيه', 'يرجى تحديد موقع على الخريطة أو استخدام «موقعي الحالي».');
    }
  };

  if (!fontsLoaded) return null;

  const initialRegion =
    regionFromCoordinate(selectedCoords ?? initialCoords, MAP_REGION_DELTA) ?? DEFAULT_REGION;

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity onPress={onClose} style={styles.iconButton} accessibilityLabel="إغلاق">
            <Ionicons name="close" size={24} color="#333" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>تحديد موقع الاستديو</Text>
          <View style={styles.headerSpacer} />
        </View>

        <View style={styles.mapWrap}>
          <GoogleMapView
            ref={mapRef}
            style={styles.map}
            initialRegion={initialRegion}
            showsUserLocation
            showsMyLocationButton={false}
            onPress={handleMapPress}
            onLongPress={handleMapPress}
            onRegionChangeComplete={handleRegionChangeComplete}
          />
          <MapCenterPin />

          {loading ? (
            <View style={styles.loadingOverlay}>
              <ActivityIndicator size="large" color={ACCENT} />
            </View>
          ) : null}

          <TouchableOpacity
            style={styles.locateFab}
            onPress={handleCurrentLocation}
            disabled={loading}
            activeOpacity={0.85}
          >
            <Ionicons name="locate" size={22} color="#fff" />
            <Text style={styles.locateFabText}>موقعي الحالي</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.footer}>
          <Text style={styles.hint}>
            انقري على الخريطة لوضع الدبوس، أو استخدمي موقعك الحالي ثم اضغطي تأكيد.
          </Text>
          {selectedCoords ? (
            <Text style={styles.coordsText}>
              {selectedCoords.latitude.toFixed(6)}, {selectedCoords.longitude.toFixed(6)}
            </Text>
          ) : null}
          <TouchableOpacity
            style={[styles.confirmButton, !selectedCoords && styles.confirmDisabled]}
            onPress={handleConfirm}
            disabled={!selectedCoords}
          >
            <Text style={styles.confirmText}>تأكيد الموقع</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#ffffff' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#e8e8e8',
  },
  headerTitle: {
    fontFamily: 'NotoNaskhArabic_600SemiBold',
    fontSize: 18,
    color: '#333',
  },
  iconButton: { padding: 8 },
  headerSpacer: { width: 40 },
  mapWrap: { flex: 1, position: 'relative' },
  map: { flex: 1 },
  loadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(255,255,255,0.5)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  locateFab: {
    position: 'absolute',
    bottom: 20,
    right: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#666',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 24,
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
  },
  locateFabText: {
    fontFamily: 'NotoNaskhArabic_500Medium',
    fontSize: 14,
    color: '#fff',
  },
  footer: {
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: '#e8e8e8',
    gap: 10,
  },
  hint: {
    fontFamily: 'NotoNaskhArabic_400Regular',
    fontSize: 14,
    color: '#666',
    textAlign: 'right',
    lineHeight: 22,
  },
  coordsText: {
    fontFamily: 'NotoNaskhArabic_500Medium',
    fontSize: 13,
    color: ACCENT,
    textAlign: 'center',
  },
  confirmButton: {
    backgroundColor: ACCENT,
    paddingVertical: 14,
    borderRadius: 10,
    alignItems: 'center',
  },
  confirmDisabled: { opacity: 0.5 },
  confirmText: {
    fontFamily: 'NotoNaskhArabic_600SemiBold',
    fontSize: 16,
    color: '#fff',
  },
});
