import React from 'react';
import { Platform, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { isMapViewNativeLinked } from '../../lib/maps/mapNative';

type Props = {
  style?: ViewStyle;
};

export function MapsUnavailable({ style }: Props) {
  return (
    <View style={[styles.box, style]}>
      <Text style={styles.title}>الخريطة غير متوفرة في هذا التطبيق</Text>
      <Text style={styles.body}>
        مكتبة الخرائط موجودة في المشروع، لكن{' '}
        <Text style={styles.bold}>Dev Client</Text> الحالي بُني قبل إضافتها.
      </Text>
      <Text style={styles.steps}>
        {Platform.OS === 'ios'
          ? '1. أوقفي Metro\n2. من مجلد المشروع:\n   npm run ios\n3. افتحي التطبيق الجديد على المحاكي/الجهاز'
          : '1. أوقفي Metro\n2. npm run android\n3. افتحي التطبيق الجديد'}
      </Text>
      <Text style={styles.note}>لا تستخدمي Expo Go — الخرائط تعمل فقط في Dev Client بعد إعادة البناء.</Text>
    </View>
  );
}

export function useMapsNativeReady(): boolean {
  return isMapViewNativeLinked();
}

const styles = StyleSheet.create({
  box: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#f5f5f5',
    padding: 28,
  },
  title: {
    fontFamily: 'NotoNaskhArabic_600SemiBold',
    fontSize: 17,
    color: '#333',
    textAlign: 'center',
    marginBottom: 12,
  },
  body: {
    fontFamily: 'NotoNaskhArabic_400Regular',
    fontSize: 14,
    color: '#555',
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 16,
  },
  bold: {
    fontFamily: 'NotoNaskhArabic_600SemiBold',
  },
  steps: {
    fontFamily: 'NotoNaskhArabic_500Medium',
    fontSize: 14,
    color: '#9884b4',
    textAlign: 'center',
    lineHeight: 24,
    marginBottom: 12,
  },
  note: {
    fontFamily: 'NotoNaskhArabic_400Regular',
    fontSize: 12,
    color: '#888',
    textAlign: 'center',
    lineHeight: 20,
  },
});
