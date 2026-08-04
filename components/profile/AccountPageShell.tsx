import React from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Platform,
} from 'react-native';
import {
  useFonts,
  NotoNaskhArabic_400Regular,
  NotoNaskhArabic_500Medium,
  NotoNaskhArabic_600SemiBold,
  NotoNaskhArabic_700Bold,
} from '@expo-google-fonts/noto-naskh-arabic';
import { useRouter } from 'expo-router';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppHeader, MoreSubpageHeader, ACCOUNT_SETUP_HREF } from '../ui';
import { accountPageStyles as styles } from './account-page-styles';
import { useTabScreenBottomPadding } from '../../hooks/useTabScreenBottomPadding';
import { goBackOrReplace } from '../../lib/navigation/goBackOrReplace';

const TAB_BAR_HEIGHT = Platform.OS === 'ios' ? 49 : 56;

type Props = {
  title: string;
  loading?: boolean;
  saving?: boolean;
  onSave?: () => void;
  showSaveButton?: boolean;
  children: React.ReactNode;
};

export function AccountPageShell({
  title,
  loading = false,
  saving = false,
  onSave,
  showSaveButton = true,
  children,
}: Props) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const tabBottomPadding = useTabScreenBottomPadding(16);
  const bottomBarInset = TAB_BAR_HEIGHT + insets.bottom + 8;

  const [fontsLoaded] = useFonts({
    NotoNaskhArabic_400Regular,
    NotoNaskhArabic_500Medium,
    NotoNaskhArabic_600SemiBold,
    NotoNaskhArabic_700Bold,
  });

  if (!fontsLoaded || loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loading}>
          <ActivityIndicator size="large" />
          <Text style={styles.loadingText}>جاري التحميل...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['left', 'right']}>
      <AppHeader />
      <MoreSubpageHeader
        title={title}
        onBack={() => goBackOrReplace(router, ACCOUNT_SETUP_HREF)}
      />
      <View style={styles.pageBody}>
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={[styles.content, { paddingBottom: showSaveButton && onSave ? 16 : tabBottomPadding }]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {children}
        </ScrollView>

        {showSaveButton && onSave ? (
          <View style={[styles.saveFooter, { marginBottom: bottomBarInset }]}>
            <TouchableOpacity
              style={[styles.saveBtn, saving && styles.saveBtnDisabled]}
              onPress={onSave}
              disabled={saving}
            >
              <Text style={styles.saveBtnText}>
                {saving ? 'جاري الحفظ...' : 'حفظ التغييرات'}
              </Text>
            </TouchableOpacity>
          </View>
        ) : null}
      </View>
    </SafeAreaView>
  );
}
