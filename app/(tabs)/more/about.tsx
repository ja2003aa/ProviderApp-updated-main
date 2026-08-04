import React from 'react';
import { View, Text, ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  useFonts,
  NotoNaskhArabic_400Regular,
  NotoNaskhArabic_500Medium,
  NotoNaskhArabic_600SemiBold,
  NotoNaskhArabic_700Bold,
} from '@expo-google-fonts/noto-naskh-arabic';
import { AppHeader, MoreSubpageHeader } from '../../../components/ui';
import { DesignSystem } from '../../../utils/designSystem';
import { useTabScreenBottomPadding } from '../../../hooks/useTabScreenBottomPadding';

const APP_VERSION = '1.0.0';

export default function AboutPage() {
  const tabBottomPadding = useTabScreenBottomPadding();
  const [fontsLoaded] = useFonts({
    NotoNaskhArabic_400Regular,
    NotoNaskhArabic_500Medium,
    NotoNaskhArabic_600SemiBold,
    NotoNaskhArabic_700Bold,
  });

  if (!fontsLoaded) {
    return null;
  }

  return (
    <SafeAreaView style={styles.container} edges={['left', 'right']}>
      <AppHeader />
      <MoreSubpageHeader title="حول التطبيق" />
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: tabBottomPadding }]} showsVerticalScrollIndicator={false}>
        <View style={styles.card}>
          <Text style={styles.appName}>زينة</Text>
          <Text style={styles.tagline}>تطبيق إدارة الصالونات والخدمات التجميلية</Text>
          <Text style={styles.version}>الإصدار {APP_VERSION}</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f2f2f7',
  },
  content: {
    padding: 16,
  },
  card: {
    backgroundColor: DesignSystem.colors.white,
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
    gap: 10,
  },
  appName: {
    fontSize: 22,
    fontFamily: 'NotoNaskhArabic_700Bold',
    color: DesignSystem.colors.textPrimary,
    textAlign: 'center',
  },
  tagline: {
    fontSize: 15,
    fontFamily: 'NotoNaskhArabic_400Regular',
    color: DesignSystem.colors.textSecondary,
    textAlign: 'center',
    lineHeight: 24,
    writingDirection: 'rtl',
  },
  version: {
    marginTop: 8,
    fontSize: 14,
    fontFamily: 'NotoNaskhArabic_500Medium',
    color: DesignSystem.colors.textTertiary,
    textAlign: 'center',
  },
});
