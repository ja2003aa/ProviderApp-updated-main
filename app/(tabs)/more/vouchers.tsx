import { Ionicons } from '@expo/vector-icons';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  Share,
  StyleSheet,
  Text,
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
import { PromoCodeEditorModal } from '../../../components/promoCodes/PromoCodeEditorModal';
import { AppHeader, MoreSubpageHeader } from '../../../components/ui';
import { useAuth } from '../../../context/AuthContext';
import { useTabScreenBottomPadding } from '../../../hooks/useTabScreenBottomPadding';
import { stylistFirebaseService } from '../../../lib/stylist/firebase-service';
import { formatGregorianDateNumeric } from '../../../lib/chat/saudiTime';
import {
  PROMO_QUICK_TEMPLATES,
  buildPromoShareMessage,
  formatPromoDiscountLabel,
  formatPromoUsageLabel,
  getPromoCodeStatusMeta,
  resolvePromoCodeStatus,
  type PromoCodeEditorPayload,
  type PromoQuickTemplate,
  type StylistPromoCode,
} from '../../../lib/promoCodes/stylistPromoCodeModel';
import {
  createStylistPromoCode,
  deleteStylistPromoCode,
  setStylistPromoCodeActive,
  subscribeStylistPromoCodes,
  updateStylistPromoCode,
} from '../../../lib/promoCodes/stylistPromoCodeService';
import { DesignSystem } from '../../../utils/designSystem';

const DS = DesignSystem.colors;
const BRAND = DS.primary;
const BRAND_DARK = '#6B4FA3';
const TEXT_RTL = {
  textAlign: 'right' as const,
  writingDirection: 'rtl' as const,
};
const CARD_ROW_LTR = { direction: 'ltr' as const };

function SectionTitle({ children }: { children: string }) {
  return (
    <View style={styles.sectionTitleWrap}>
      <Text style={styles.sectionTitle}>{children}</Text>
    </View>
  );
}

type PromoCodeCardProps = {
  promo: StylistPromoCode;
  onShare: (promo: StylistPromoCode) => void;
  onEdit: (promo: StylistPromoCode) => void;
  onToggle: (promo: StylistPromoCode) => void;
  onDelete: (promo: StylistPromoCode) => void;
};

function PromoCodeCard({ promo, onShare, onEdit, onToggle, onDelete }: PromoCodeCardProps) {
  const status = resolvePromoCodeStatus(promo);
  const statusMeta = getPromoCodeStatusMeta(status);
  const discountLabel = formatPromoDiscountLabel(promo);
  const endAt =
    promo.endAt && typeof (promo.endAt as { toDate?: () => Date }).toDate === 'function'
      ? (promo.endAt as { toDate: () => Date }).toDate()
      : promo.endAt instanceof Date
        ? promo.endAt
        : null;

  return (
    <View style={styles.codeRow}>
      <View style={[styles.codeRowTop, CARD_ROW_LTR]}>
        <Text style={styles.codeText}>{promo.code}</Text>
        <View style={[styles.statusBadge, { backgroundColor: statusMeta.background }]}>
          <Text style={[styles.statusBadgeText, { color: statusMeta.color }]}>{statusMeta.label}</Text>
        </View>
      </View>

      {promo.label ? <Text style={styles.codeLabelText}>{promo.label}</Text> : null}

      <View style={[styles.codeMetaRow, CARD_ROW_LTR]}>
        <Text style={styles.codeMetaText}>خصم {discountLabel}</Text>
        <Text style={styles.codeMetaText}>·</Text>
        <Text style={styles.codeMetaText}>{formatPromoUsageLabel(promo)}</Text>
        {endAt ? (
          <>
            <Text style={styles.codeMetaText}>·</Text>
            <Text style={styles.codeMetaText}>ينتهي {formatGregorianDateNumeric(endAt)}</Text>
          </>
        ) : null}
      </View>

      <View style={[styles.codeActions, CARD_ROW_LTR]}>
        <Pressable style={styles.actionChip} onPress={() => onShare(promo)}>
          <Ionicons name="share-social-outline" size={15} color={BRAND_DARK} />
          <Text style={styles.actionChipText}>مشاركة</Text>
        </Pressable>
        <Pressable style={styles.actionChip} onPress={() => onEdit(promo)}>
          <Ionicons name="create-outline" size={15} color={BRAND_DARK} />
          <Text style={styles.actionChipText}>تعديل</Text>
        </Pressable>
        <Pressable style={styles.actionChip} onPress={() => onToggle(promo)}>
          <Ionicons
            name={promo.isActive === false ? 'play-outline' : 'pause-outline'}
            size={15}
            color={BRAND_DARK}
          />
          <Text style={styles.actionChipText}>{promo.isActive === false ? 'تفعيل' : 'إيقاف'}</Text>
        </Pressable>
        {Number(promo.usageCount || 0) === 0 ? (
          <Pressable style={styles.actionChip} onPress={() => onDelete(promo)}>
            <Ionicons name="trash-outline" size={15} color="#C24141" />
            <Text style={[styles.actionChipText, { color: '#C24141' }]}>حذف</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

export default function PromoCodesScreen() {
  const tabBottomPadding = useTabScreenBottomPadding();
  const { user, firebaseUser } = useAuth();

  const stylistId = useMemo(
    () => user?.stylistId || firebaseUser?.uid || user?.id || '',
    [user?.stylistId, user?.id, firebaseUser?.uid]
  );

  const [promoCodes, setPromoCodes] = useState<StylistPromoCode[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingPromo, setEditingPromo] = useState<StylistPromoCode | Partial<StylistPromoCode> | null>(
    null
  );
  const [saving, setSaving] = useState(false);
  const [ownerName, setOwnerName] = useState(user?.name || '');

  const [fontsLoaded] = useFonts({
    NotoNaskhArabic_400Regular,
    NotoNaskhArabic_500Medium,
    NotoNaskhArabic_600SemiBold,
    NotoNaskhArabic_700Bold,
  });

  useEffect(() => {
    if (!stylistId) {
      setPromoCodes([]);
      setLoading(false);
      return undefined;
    }

    setLoading(true);
    const unsubscribe = subscribeStylistPromoCodes(
      stylistId,
      (items) => {
        setPromoCodes(items);
        setLoading(false);
        setRefreshing(false);
      },
      (error) => {
        console.error('PromoCodesScreen subscribe error:', error);
        setLoading(false);
        setRefreshing(false);
        Alert.alert('خطأ', 'تعذر تحميل أكواد الخصم.');
      }
    );

    return unsubscribe;
  }, [stylistId]);

  useEffect(() => {
    let cancelled = false;
    if (!stylistId) {
      setOwnerName(user?.name || '');
      return undefined;
    }

    stylistFirebaseService
      .getStylist(stylistId)
      .then((profile) => {
        if (cancelled) return;
        setOwnerName(profile?.name || user?.name || '');
      })
      .catch(() => {
        if (!cancelled) {
          setOwnerName(user?.name || '');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [stylistId, user?.name]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    setTimeout(() => setRefreshing(false), 600);
  }, []);

  const stats = useMemo(() => {
    const activeCount = promoCodes.filter((promo) => resolvePromoCodeStatus(promo) === 'active').length;
    const totalUses = promoCodes.reduce((sum, promo) => sum + Number(promo.usageCount || 0), 0);
    return { activeCount, totalUses };
  }, [promoCodes]);

  const openCreate = (template?: PromoQuickTemplate) => {
    if (template) {
      const endAt = template.durationDays
        ? new Date(Date.now() + template.durationDays * 24 * 60 * 60 * 1000)
        : null;
      setEditingPromo({
        code: '',
        label: template.title,
        discountType: template.discountType,
        value: template.value,
        isActive: true,
        maxUsesPerUser: template.maxUsesPerUser ?? null,
        startAt: null,
        endAt,
      });
    } else {
      setEditingPromo(null);
    }
    setEditorOpen(true);
  };

  const handleShare = async (promo: StylistPromoCode) => {
    const message = buildPromoShareMessage(
      promo.code,
      formatPromoDiscountLabel(promo),
      ownerName
    );
    try {
      await Share.share({ message });
    } catch (error: any) {
      Alert.alert('تعذر المشاركة', error?.message || 'حاولي مرة أخرى.');
    }
  };

  const handleToggle = async (promo: StylistPromoCode) => {
    if (!stylistId) return;
    try {
      await setStylistPromoCodeActive(stylistId, promo.id, promo.isActive === false);
    } catch (error: any) {
      Alert.alert('خطأ', error?.message || 'تعذر تحديث حالة الكود.');
    }
  };

  const handleDelete = (promo: StylistPromoCode) => {
    Alert.alert('حذف الكود', `هل تريدين حذف كود ${promo.code}؟`, [
      { text: 'إلغاء', style: 'cancel' },
      {
        text: 'حذف',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteStylistPromoCode(stylistId, promo.id, promo.usageCount);
          } catch (error: any) {
            Alert.alert('خطأ', error?.message || 'تعذر حذف الكود.');
          }
        },
      },
    ]);
  };

  const handleSave = async (payload: PromoCodeEditorPayload) => {
    if (!stylistId) return;

    setSaving(true);
    try {
      if (editingPromo?.id) {
        await updateStylistPromoCode(stylistId, editingPromo.id, payload);
      } else {
        await createStylistPromoCode(stylistId, payload);
      }
      setEditorOpen(false);
      setEditingPromo(null);
    } catch (error: any) {
      Alert.alert('خطأ', error?.message || 'تعذر حفظ كود الخصم.');
    } finally {
      setSaving(false);
    }
  };

  if (!fontsLoaded) {
    return null;
  }

  if (loading && promoCodes.length === 0) {
    return (
      <SafeAreaView style={styles.container} edges={['left', 'right']}>
        <AppHeader />
        <MoreSubpageHeader title="أكواد الخصم" />
        <View style={styles.loadingWrap}>
          <ActivityIndicator size="large" color={BRAND_DARK} />
          <Text style={styles.loadingText}>جاري التحميل...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['left', 'right']}>
      <AppHeader />
      <MoreSubpageHeader title="أكواد الخصم" />
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: tabBottomPadding + 72 }]}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        <View style={styles.heroCard}>
          <View style={[styles.heroInner, CARD_ROW_LTR]}>
            <View style={styles.heroIconWrap}>
              <Ionicons name="pricetag-outline" size={28} color={BRAND_DARK} />
            </View>
            <View style={styles.heroTextBlock}>
              <Text style={styles.heroTitle}>امنحي عميلاتك خصماً مميزاً</Text>
              <Text style={styles.heroBody}>
                أنشئي أكواد خصم وشاركيها بسهولة. الخصم يُطبّق على قيمة الخدمات فقط قبل رسوم التوصيل.
              </Text>
            </View>
          </View>
          <View style={[styles.statsRow, CARD_ROW_LTR]}>
            <View style={styles.statPill}>
              <Text style={styles.statValue}>{stats.activeCount}</Text>
              <Text style={styles.statLabel}>أكواد نشطة</Text>
            </View>
            <View style={styles.statPill}>
              <Text style={styles.statValue}>{stats.totalUses}</Text>
              <Text style={styles.statLabel}>إجمالي الاستخدام</Text>
            </View>
          </View>
        </View>

        <View style={styles.card}>
          <SectionTitle>قوالب سريعة</SectionTitle>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.templatesRow}>
            {PROMO_QUICK_TEMPLATES.map((template) => (
              <Pressable key={template.id} style={styles.templateCard} onPress={() => openCreate(template)}>
                <Text style={styles.templateTitle}>{template.title}</Text>
                <Text style={styles.templateSubtitle}>{template.subtitle}</Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>

        <View style={styles.card}>
          <SectionTitle>أكوادي</SectionTitle>
          {promoCodes.length === 0 ? (
            <View style={styles.emptyState}>
              <View style={styles.emptyTextBlock}>
                <Text style={styles.emptyTitle}>لا توجد أكواد بعد</Text>
                <Text style={styles.emptySubtitle}>
                  أنشئي أول كود خصم وشاركيه مع عميلاتك.
                </Text>
              </View>
            </View>
          ) : (
            promoCodes.map((promo, index) => (
              <View
                key={promo.id}
                style={index < promoCodes.length - 1 ? styles.codeRowDivider : undefined}
              >
                <PromoCodeCard
                  promo={promo}
                  onShare={handleShare}
                  onEdit={(item) => {
                    setEditingPromo(item);
                    setEditorOpen(true);
                  }}
                  onToggle={handleToggle}
                  onDelete={handleDelete}
                />
              </View>
            ))
          )}
        </View>
      </ScrollView>

      <Pressable style={[styles.fab, { bottom: tabBottomPadding + 16 }]} onPress={() => openCreate()}>
        <Ionicons name="add" size={28} color="#FFFFFF" />
      </Pressable>

      <PromoCodeEditorModal
        visible={editorOpen}
        promo={editingPromo}
        saving={saving}
        onClose={() => {
          if (!saving) {
            setEditorOpen(false);
            setEditingPromo(null);
          }
        }}
        onSave={handleSave}
      />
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
    gap: 16,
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
  statsRow: {
    flexDirection: 'row',
    gap: 10,
    width: '100%',
  },
  statPill: {
    flex: 1,
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 12,
    backgroundColor: '#f9f9fb',
    borderWidth: 1,
    borderColor: '#ececf0',
  },
  statValue: {
    fontFamily: 'NotoNaskhArabic_700Bold',
    fontSize: 20,
    color: DS.textPrimary,
    ...TEXT_RTL,
    width: '100%',
  },
  statLabel: {
    marginTop: 4,
    fontFamily: 'NotoNaskhArabic_400Regular',
    fontSize: 12,
    color: DS.textSecondary,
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
  sectionTitle: {
    fontFamily: 'NotoNaskhArabic_700Bold',
    fontSize: 16,
    color: DS.textPrimary,
    ...TEXT_RTL,
  },
  templatesRow: {
    gap: 10,
    paddingBottom: 2,
    ...CARD_ROW_LTR,
  },
  templateCard: {
    width: 148,
    borderRadius: 14,
    padding: 14,
    backgroundColor: '#f9f9fb',
    borderWidth: 1,
    borderColor: '#ececf0',
  },
  templateTitle: {
    fontFamily: 'NotoNaskhArabic_600SemiBold',
    fontSize: 15,
    color: DS.textPrimary,
    ...TEXT_RTL,
    width: '100%',
    marginBottom: 4,
  },
  templateSubtitle: {
    fontFamily: 'NotoNaskhArabic_400Regular',
    fontSize: 12,
    lineHeight: 18,
    color: DS.textSecondary,
    ...TEXT_RTL,
    width: '100%',
  },
  codeRow: {
    paddingVertical: 4,
  },
  codeRowDivider: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#ececf0',
    marginBottom: 12,
    paddingBottom: 12,
  },
  codeRowTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    width: '100%',
  },
  codeText: {
    flex: 1,
    minWidth: 0,
    fontFamily: 'NotoNaskhArabic_700Bold',
    fontSize: 17,
    color: DS.textPrimary,
    letterSpacing: 0.6,
    textAlign: 'right',
    writingDirection: 'ltr',
  },
  codeLabelText: {
    marginTop: 6,
    fontFamily: 'NotoNaskhArabic_500Medium',
    fontSize: 14,
    color: DS.textSecondary,
    ...TEXT_RTL,
    width: '100%',
  },
  statusBadge: {
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
    flexShrink: 0,
  },
  statusBadgeText: {
    fontFamily: 'NotoNaskhArabic_600SemiBold',
    fontSize: 12,
  },
  codeMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 8,
    width: '100%',
    justifyContent: 'flex-end',
  },
  codeMetaText: {
    fontFamily: 'NotoNaskhArabic_400Regular',
    fontSize: 13,
    color: DS.textSecondary,
    ...TEXT_RTL,
  },
  codeActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 12,
    width: '100%',
    justifyContent: 'flex-end',
  },
  actionChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: 'rgba(0, 0, 0, 0.05)',
  },
  actionChipText: {
    fontFamily: 'NotoNaskhArabic_600SemiBold',
    fontSize: 13,
    color: BRAND_DARK,
    ...TEXT_RTL,
  },
  emptyState: {
    width: '100%',
    paddingVertical: 8,
  },
  emptyTextBlock: {
    ...CARD_ROW_LTR,
    width: '100%',
    alignItems: 'flex-end',
    gap: 8,
  },
  emptyTitle: {
    fontFamily: 'NotoNaskhArabic_600SemiBold',
    fontSize: 17,
    color: DS.textPrimary,
    ...TEXT_RTL,
    width: '100%',
  },
  emptySubtitle: {
    fontFamily: 'NotoNaskhArabic_400Regular',
    fontSize: 14,
    lineHeight: 22,
    color: DS.textSecondary,
    ...TEXT_RTL,
    width: '100%',
  },
  fab: {
    position: 'absolute',
    left: 20,
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: BRAND,
    alignItems: 'center',
    justifyContent: 'center',
    ...Platform.select({
      ios: {
        shadowColor: BRAND_DARK,
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.28,
        shadowRadius: 16,
      },
      android: { elevation: 6 },
    }),
  },
});
