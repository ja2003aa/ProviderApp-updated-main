import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  RefreshControl,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  useFonts,
  NotoNaskhArabic_400Regular,
  NotoNaskhArabic_500Medium,
  NotoNaskhArabic_600SemiBold,
  NotoNaskhArabic_700Bold,
} from '@expo-google-fonts/noto-naskh-arabic';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import { AppHeader, MoreSubpageHeader } from '../../../components/ui';
import { useAuth } from '../../../context/AuthContext';
import { useTabScreenBottomPadding } from '../../../hooks/useTabScreenBottomPadding';
import { copyTextToClipboard } from '../../../lib/copyToClipboard';
import {
  buildReferralShareMessage,
  getStylistReferralSummary,
} from '../../../lib/referral/firebase';
import type { StylistReferralSummary } from '../../../lib/referral/types';
import { DesignSystem } from '../../../utils/designSystem';

const DS = DesignSystem.colors;
const ACCENT = DesignSystem.colors.primaryLight;
const TEXT_RTL = {
  textAlign: 'right' as const,
  writingDirection: 'rtl' as const,
};
const CARD_ROW_LTR = { direction: 'ltr' as const };

function SectionTitle({ children }: { children: string }) {
  return (
    <View style={styles.sectionTitleWrap}>
      <Text style={styles.cardTitle}>{children}</Text>
    </View>
  );
}

function StatTile({
  label,
  value,
  icon,
}: {
  label: string;
  value: number;
  icon: keyof typeof Ionicons.glyphMap;
}) {
  return (
    <View style={styles.statTile}>
      <Ionicons name={icon} size={20} color={ACCENT} />
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

function StepRow({ index, text }: { index: number; text: string }) {
  return (
    <View style={[styles.stepRow, CARD_ROW_LTR]}>
      <Text style={styles.stepText}>{text}</Text>
      <View style={styles.stepBadge}>
        <Text style={styles.stepBadgeText}>{index}</Text>
      </View>
    </View>
  );
}

export default function ReferralPage() {
  const tabBottomPadding = useTabScreenBottomPadding();
  const { user } = useAuth();
  const stylistId = user?.stylistId || user?.id || '';

  const [summary, setSummary] = useState<StylistReferralSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [fontsLoaded] = useFonts({
    NotoNaskhArabic_400Regular,
    NotoNaskhArabic_500Medium,
    NotoNaskhArabic_600SemiBold,
    NotoNaskhArabic_700Bold,
  });

  const loadSummary = useCallback(async () => {
    if (!stylistId) {
      setSummary(null);
      setLoading(false);
      setRefreshing(false);
      return;
    }

    try {
      const data = await getStylistReferralSummary(stylistId);
      setSummary(data);
    } catch (error) {
      console.error('Error loading referral summary:', error);
      Alert.alert('خطأ', 'تعذر تحميل بيانات الدعوة. حاولي مرة أخرى.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [stylistId]);

  useFocusEffect(
    useCallback(() => {
      setLoading(true);
      void loadSummary();
    }, [loadSummary])
  );

  const onRefresh = () => {
    setRefreshing(true);
    void loadSummary();
  };

  const handleCopyCode = async () => {
    if (!summary?.referralCode) return;
    await copyTextToClipboard(summary.referralCode, 'تم نسخ كود الدعوة');
  };

  const handleShare = async () => {
    if (!summary?.referralCode) return;
    const message = buildReferralShareMessage(summary.referralCode);
    try {
      await Share.share({ message, title: 'دعوة صديقة' });
    } catch {
      Alert.alert('مشاركة الدعوة', message);
    }
  };

  if (!fontsLoaded) {
    return null;
  }

  if (loading && !summary) {
    return (
      <SafeAreaView style={styles.container} edges={['left', 'right']}>
        <AppHeader />
        <View style={styles.loadingWrap}>
          <ActivityIndicator size="large" color={ACCENT} />
          <Text style={styles.loadingText}>جاري التحميل...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['left', 'right']}>
      <AppHeader />
      <MoreSubpageHeader title="دعوة صديقة" />
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: tabBottomPadding }]}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        <View style={styles.heroCard}>
          <View style={[styles.heroInner, CARD_ROW_LTR]}>
            <View style={styles.heroIconWrap}>
              <Ionicons name="gift-outline" size={28} color={ACCENT} />
            </View>
            <View style={styles.heroTextBlock}>
              <Text style={styles.heroTitle}>شاركي كودك واحصلي على شهر مجاني</Text>
              <Text style={styles.heroBody}>
                كل خبيرة تنضم عبر كودك وتفعّل اشتراكها — تحصلين على شهر مجاني على اشتراكك.
                يُطبَّق الرصيد تلقائياً عند الدفع.
              </Text>
            </View>
          </View>
        </View>

        <View style={styles.card}>
          <SectionTitle>كود الدعوة</SectionTitle>
          <View style={styles.codeBox}>
            <Text style={styles.codeText} selectable>
              {summary?.referralCode ?? '—'}
            </Text>
          </View>
          <View style={[styles.actionsRow, CARD_ROW_LTR]}>
            <TouchableOpacity style={styles.secondaryBtn} onPress={handleCopyCode} activeOpacity={0.85}>
              <Ionicons name="copy-outline" size={18} color={ACCENT} />
              <Text style={styles.secondaryBtnText}>نسخ الكود</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.primaryBtn} onPress={handleShare} activeOpacity={0.85}>
              <Ionicons name="share-outline" size={18} color="#fff" />
              <Text style={styles.primaryBtnText}>مشاركة</Text>
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.card}>
          <SectionTitle>رصيدك</SectionTitle>
          <View style={styles.statsGrid}>
            <StatTile
              label="أشهر مجانية"
              value={summary?.stats.creditMonths ?? 0}
              icon="calendar-outline"
            />
            <StatTile
              label="إحالات ناجحة"
              value={summary?.stats.rewarded ?? 0}
              icon="checkmark-circle-outline"
            />
            <StatTile
              label="قيد الانتظار"
              value={summary?.stats.pending ?? 0}
              icon="time-outline"
            />
          </View>
        </View>

        <View style={styles.card}>
          <SectionTitle>كيف تعمل؟</SectionTitle>
          <StepRow index={1} text="شاركي كودك مع صديقة خبيرة." />
          <StepRow index={2} text="تسجّل بالكود أثناء طلب الانضمام." />
          <StepRow index={3} text="بعد تفعيلها ودفع أول اشتراك — يُضاف شهر مجاني لرصيدك." />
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
    gap: 12,
  },
  loadingWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  loadingText: {
    fontFamily: 'NotoNaskhArabic_500Medium',
    fontSize: 15,
    color: DS.textSecondary,
  },
  heroCard: {
    backgroundColor: DS.white,
    borderRadius: 16,
    padding: 20,
  },
  heroInner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    width: '100%',
  },
  heroTextBlock: {
    flex: 1,
    minWidth: 0,
    alignItems: 'flex-end',
    gap: 8,
  },
  heroIconWrap: {
    width: 56,
    height: 56,
    borderRadius: 16,
    backgroundColor: 'rgba(0, 0, 0, 0.06)',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    marginTop: 2,
  },
  heroTitle: {
    fontFamily: 'NotoNaskhArabic_700Bold',
    fontSize: 18,
    color: DS.textPrimary,
    ...TEXT_RTL,
    width: '100%',
    lineHeight: 28,
  },
  heroBody: {
    fontFamily: 'NotoNaskhArabic_400Regular',
    fontSize: 14,
    color: DS.textSecondary,
    lineHeight: 22,
    ...TEXT_RTL,
    width: '100%',
  },
  card: {
    backgroundColor: DS.white,
    borderRadius: 16,
    padding: 16,
    gap: 12,
  },
  sectionTitleWrap: {
    ...CARD_ROW_LTR,
    alignItems: 'flex-end',
    width: '100%',
  },
  cardTitle: {
    fontFamily: 'NotoNaskhArabic_700Bold',
    fontSize: 16,
    color: DS.textPrimary,
    ...TEXT_RTL,
  },
  codeBox: {
    backgroundColor: '#f2f2f7',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e5e5ea',
    paddingVertical: 16,
    paddingHorizontal: 12,
    alignItems: 'center',
  },
  codeText: {
    fontFamily: 'NotoNaskhArabic_700Bold',
    fontSize: 24,
    letterSpacing: 3,
    color: DS.textPrimary,
    writingDirection: 'ltr',
    textAlign: 'center',
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  primaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: ACCENT,
    borderRadius: 12,
    paddingVertical: 12,
  },
  primaryBtnText: {
    fontFamily: 'NotoNaskhArabic_600SemiBold',
    fontSize: 15,
    color: '#fff',
  },
  secondaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#fff',
    borderRadius: 12,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: ACCENT,
  },
  secondaryBtnText: {
    fontFamily: 'NotoNaskhArabic_600SemiBold',
    fontSize: 15,
    color: ACCENT,
  },
  statsGrid: {
    flexDirection: 'row',
    gap: 8,
    ...CARD_ROW_LTR,
  },
  statTile: {
    flex: 1,
    backgroundColor: '#f9f9fb',
    borderRadius: 12,
    paddingVertical: 14,
    paddingHorizontal: 8,
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    borderColor: '#ececf0',
  },
  statValue: {
    fontFamily: 'NotoNaskhArabic_700Bold',
    fontSize: 20,
    color: DS.textPrimary,
  },
  statLabel: {
    fontFamily: 'NotoNaskhArabic_400Regular',
    fontSize: 11,
    color: DS.textSecondary,
    textAlign: 'center',
    writingDirection: 'rtl',
  },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#ececf0',
    width: '100%',
  },
  stepText: {
    flex: 1,
    fontFamily: 'NotoNaskhArabic_400Regular',
    fontSize: 14,
    color: DS.textPrimary,
    lineHeight: 22,
    textAlign: 'right',
    writingDirection: 'rtl',
    minWidth: 0,
  },
  stepBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(0, 0, 0, 0.06)',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  stepBadgeText: {
    fontFamily: 'NotoNaskhArabic_700Bold',
    fontSize: 13,
    color: ACCENT,
  },
});
