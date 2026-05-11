import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  TextInput,
} from 'react-native';
import * as Location from 'expo-location';
import { Ionicons } from '@expo/vector-icons';
import { useFonts, NotoNaskhArabic_400Regular, NotoNaskhArabic_500Medium, NotoNaskhArabic_600SemiBold } from '@expo-google-fonts/noto-naskh-arabic';

interface LocationPickerProps {
  visible: boolean;
  initialCoords?: { latitude: number; longitude: number } | null;
  onSelect: (coords: { latitude: number; longitude: number }) => void;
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

  const [latText, setLatText] = useState('');
  const [lngText, setLngText] = useState('');
  const [selectedCoords, setSelectedCoords] = useState<{ latitude: number; longitude: number } | null>(
    initialCoords || null
  );
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (visible) {
      if (initialCoords) {
        setSelectedCoords(initialCoords);
        setLatText(String(initialCoords.latitude));
        setLngText(String(initialCoords.longitude));
      } else {
        setLatText('');
        setLngText('');
        setSelectedCoords(null);
        getCurrentLocation();
      }
    }
  }, [visible, initialCoords]);

  const parseCoordsFromInputs = (): { latitude: number; longitude: number } | null => {
    const lat = parseFloat(latText.replace(',', '.'));
    const lng = parseFloat(lngText.replace(',', '.'));
    if (Number.isFinite(lat) && Number.isFinite(lng) && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180) {
      return { latitude: lat, longitude: lng };
    }
    return null;
  };

  const getCurrentLocation = async () => {
    try {
      setLoading(true);
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert(
          'الإذن مطلوب',
          'نحتاج إلى إذن الموقع لتحديد موقعك الحالي',
          [{ text: 'حسناً' }]
        );
        setLoading(false);
        return;
      }

      const location = await Location.getCurrentPositionAsync({});
      const coords = {
        latitude: location.coords.latitude,
        longitude: location.coords.longitude,
      };

      setSelectedCoords(coords);
      setLatText(coords.latitude.toFixed(6));
      setLngText(coords.longitude.toFixed(6));
    } catch (error) {
      console.error('Error getting location:', error);
      Alert.alert('خطأ', 'تعذّر تحديد الموقع الحالي');
    } finally {
      setLoading(false);
    }
  };

  const handleConfirm = () => {
    const fromInputs = parseCoordsFromInputs();
    const coords = fromInputs || selectedCoords;
    if (coords) {
      onSelect(coords);
      onClose();
    } else {
      Alert.alert('تنبيه', 'يرجى إدخال إحداثيات صحيحة أو استخدام موقعي الحالي');
    }
  };

  const canConfirm = parseCoordsFromInputs() !== null || selectedCoords !== null;

  if (!fontsLoaded) {
    return null;
  }

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={false}
      onRequestClose={onClose}
    >
      <View style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity onPress={onClose} style={styles.closeButton}>
            <Ionicons name="close" size={24} color="#333" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>اختر الموقع</Text>
          <View style={styles.placeholder} />
        </View>

        <View style={styles.body}>
          <Text style={styles.hint}>
            الخريطة غير متوفرة في Expo Go. يمكنك استخدام موقعك الحالي أو تعديل الإحداثيات يدوياً.
          </Text>

          <Text style={styles.label}>خط العرض (latitude)</Text>
          <TextInput
            style={styles.input}
            value={latText}
            onChangeText={(t) => {
              setLatText(t);
              const p = parseFloat(t.replace(',', '.'));
              const q = parseFloat(lngText.replace(',', '.'));
              if (Number.isFinite(p) && Number.isFinite(q)) {
                setSelectedCoords({ latitude: p, longitude: q });
              }
            }}
            keyboardType="decimal-pad"
            placeholder="24.713600"
            placeholderTextColor="#aaa"
            textAlign="right"
          />

          <Text style={styles.label}>خط الطول (longitude)</Text>
          <TextInput
            style={styles.input}
            value={lngText}
            onChangeText={(t) => {
              setLngText(t);
              const p = parseFloat(latText.replace(',', '.'));
              const q = parseFloat(t.replace(',', '.'));
              if (Number.isFinite(p) && Number.isFinite(q)) {
                setSelectedCoords({ latitude: p, longitude: q });
              }
            }}
            keyboardType="decimal-pad"
            placeholder="46.675300"
            placeholderTextColor="#aaa"
            textAlign="right"
          />

          {loading && (
            <View style={styles.loadingBox}>
              <ActivityIndicator size="large" color="#9884b4" />
              <Text style={styles.loadingText}>جاري تحديد الموقع...</Text>
            </View>
          )}
        </View>

        <View style={styles.footer}>
          <TouchableOpacity
            style={styles.currentLocationButton}
            onPress={getCurrentLocation}
            disabled={loading}
          >
            <Ionicons name="locate" size={20} color="#fff" />
            <Text style={styles.currentLocationButtonText}>موقعي الحالي</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.confirmButton, !canConfirm && styles.confirmButtonDisabled]}
            onPress={handleConfirm}
            disabled={!canConfirm}
          >
            <Text style={styles.confirmButtonText}>تأكيد</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
    backgroundColor: '#fff',
  },
  headerTitle: {
    fontFamily: 'NotoNaskhArabic_600SemiBold',
    fontSize: 18,
    color: '#333',
  },
  closeButton: {
    padding: 8,
  },
  placeholder: {
    width: 40,
  },
  body: {
    flex: 1,
    padding: 16,
  },
  hint: {
    fontFamily: 'NotoNaskhArabic_400Regular',
    fontSize: 14,
    color: '#666',
    textAlign: 'right',
    marginBottom: 20,
    lineHeight: 22,
  },
  label: {
    fontFamily: 'NotoNaskhArabic_500Medium',
    fontSize: 14,
    color: '#333',
    textAlign: 'right',
    marginBottom: 6,
  },
  input: {
    borderWidth: 1,
    borderColor: '#e0e0e0',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
    marginBottom: 16,
    backgroundColor: '#fafafa',
  },
  loadingBox: {
    alignItems: 'center',
    marginTop: 8,
  },
  loadingText: {
    marginTop: 12,
    fontFamily: 'NotoNaskhArabic_400Regular',
    fontSize: 14,
    color: '#666',
  },
  footer: {
    flexDirection: 'row',
    padding: 16,
    gap: 12,
    borderTopWidth: 1,
    borderTopColor: '#e0e0e0',
    backgroundColor: '#fff',
  },
  currentLocationButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#666',
    borderRadius: 8,
    gap: 8,
  },
  currentLocationButtonText: {
    fontFamily: 'NotoNaskhArabic_500Medium',
    fontSize: 16,
    color: '#fff',
  },
  confirmButton: {
    flex: 1,
    paddingVertical: 12,
    backgroundColor: '#9884b4',
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmButtonDisabled: {
    backgroundColor: '#ccc',
    opacity: 0.6,
  },
  confirmButtonText: {
    fontFamily: 'NotoNaskhArabic_600SemiBold',
    fontSize: 16,
    color: '#fff',
  },
});
