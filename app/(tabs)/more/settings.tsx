import React from "react";
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  Linking,
  Alert,
} from "react-native";
import { useFonts, NotoNaskhArabic_400Regular, NotoNaskhArabic_500Medium, NotoNaskhArabic_600SemiBold, NotoNaskhArabic_700Bold } from "@expo-google-fonts/noto-naskh-arabic";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useAuth } from "../../../context/AuthContext";
import { usePermissions } from "../../../hooks/usePermissions";
import { AppHeader } from "../../../components/ui";
import { SafeAreaView } from "react-native-safe-area-context";
import { DesignSystem } from "../../../utils/designSystem";

const ACCENT = DesignSystem.colors.primary;

export default function SettingsPage() {
  const [fontsLoaded] = useFonts({
    NotoNaskhArabic_400Regular,
    NotoNaskhArabic_500Medium,
    NotoNaskhArabic_600SemiBold,
    NotoNaskhArabic_700Bold,
  });

  const { user } = useAuth();
  const { isEmployee } = usePermissions();

  const settingsOptions = [
    {
      id: "terms",
      label: "شروط الاستخدام",
      icon: "document-text-outline",
      onPress: () => {
        Alert.alert("شروط الاستخدام", "سيتم فتح صفحة شروط الاستخدام قريباً");
      },
    },
    {
      id: "privacy",
      label: "سياسة الخصوصية",
      icon: "shield-checkmark-outline",
      onPress: () => {
        Alert.alert("سياسة الخصوصية", "سيتم فتح صفحة سياسة الخصوصية قريباً");
      },
    },
    {
      id: "help",
      label: "المساعدة والدعم",
      icon: "help-circle-outline",
      onPress: () => {
        Alert.alert("المساعدة والدعم", "سيتم فتح صفحة المساعدة قريباً");
      },
    },
    {
      id: "contact",
      label: "اتصل بنا",
      icon: "mail-outline",
      onPress: () => {
        Linking.openURL("mailto:support@zaina-app.com").catch(() => {
          Alert.alert("خطأ", "تعذّر فتح تطبيق البريد الإلكتروني");
        });
      },
    },
    {
      id: "about",
      label: "حول التطبيق",
      icon: "information-circle-outline",
      onPress: () => {
        Alert.alert(
          "حول التطبيق",
          "تطبيق زينة\nالإصدار: 1.0.0\n\nتطبيق إدارة الصالونات والخدمات التجميلية"
        );
      },
    },
  ];

  if (!fontsLoaded) {
    return (
      <SafeAreaView style={styles.container}>
        <AppHeader />
        <View style={styles.loading}>
          <Text style={styles.loadingText}>جاري التحميل...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['left', 'right']}>
      <AppHeader />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.headerRow}>
            <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
              <Ionicons name="arrow-back" size={24} color="#333" />
            </TouchableOpacity>
            <Text style={styles.headerTitle}>الإعدادات</Text>
          </View>
        </View>

        {/* Settings Options */}
        <View style={styles.section}>
          {settingsOptions.map((option, index) => (
            <TouchableOpacity
              key={option.id}
              style={[
                styles.option,
                index === settingsOptions.length - 1 && styles.optionLast,
              ]}
              onPress={option.onPress}
            >
              <View style={styles.optionLeft}>
                <View style={styles.iconContainer}>
                  <Ionicons name={option.icon as any} size={22} color={ACCENT} />
                </View>
                <Text style={styles.optionLabel}>{option.label}</Text>
              </View>
              <Ionicons name="chevron-back" size={20} color="#ccc" />
            </TouchableOpacity>
          ))}
        </View>

        {/* App Version */}
        <View style={styles.footer}>
          <Text style={styles.footerText}>الإصدار 1.0.0</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#ffffff',
  },
  loading: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 10,
    fontSize: 16,
    fontFamily: 'NotoNaskhArabic_400Regular',
    color: '#666',
  },
  content: {
    padding: 20,
  },
  header: {
    marginBottom: 20,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-start',
    gap: 10,
  },
  backButton: {
    padding: 5,
  },
  headerTitle: {
    fontSize: 24,
    fontFamily: 'NotoNaskhArabic_700Bold',
    color: '#333',
    textAlign: 'right',
  },
  section: {
    backgroundColor: '#fff',
    borderRadius: 15,
    overflow: 'hidden',
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 3,
  },
  option: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 16,
    paddingHorizontal: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  optionLast: {
    borderBottomWidth: 0,
  },
  optionLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  iconContainer: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: 'rgba(152, 132, 180, 0.1)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  optionLabel: {
    fontSize: 16,
    fontFamily: 'NotoNaskhArabic_500Medium',
    color: '#333',
    textAlign: 'right',
  },
  footer: {
    alignItems: 'center',
    paddingVertical: 20,
  },
  footerText: {
    fontSize: 14,
    fontFamily: 'NotoNaskhArabic_400Regular',
    color: '#999',
  },
});
