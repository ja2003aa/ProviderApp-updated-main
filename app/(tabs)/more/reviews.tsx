import { useCallback, useMemo, useState } from "react";
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import {
  useFonts,
  NotoNaskhArabic_400Regular,
  NotoNaskhArabic_500Medium,
  NotoNaskhArabic_600SemiBold,
  NotoNaskhArabic_700Bold,
} from "@expo-google-fonts/noto-naskh-arabic";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "expo-router";
import { collection, getDocs, orderBy, query, Timestamp } from "firebase/firestore";
import { ClientPersonAvatar } from "../../../components/clients/ClientNameWithAvatar";
import { AppHeader, MoreSubpageHeader } from "../../../components/ui";
import { useAuth } from "../../../context/AuthContext";
import { useTabScreenBottomPadding } from "../../../hooks/useTabScreenBottomPadding";
import { normalizeAvatarColorIndex, resolveUserAvatarUrl } from "../../../lib/avatar/personAvatar";
import { formatChatInboxTime } from "../../../lib/chat/saudiTime";
import { db } from "../../../lib/firebase";
import { SafeAreaView } from "react-native-safe-area-context";
import { DesignSystem } from "../../../utils/designSystem";

const DS = DesignSystem.colors;
const CARD_ROW_LTR = { direction: "ltr" as const };
const STAR_COLOR = "#f5b800";

/** ظل البطاقات — مثل بطاقات الصفحة الرئيسية */
const CARD_SHADOW = {
  shadowColor: "#000000",
  shadowOffset: { width: 0, height: 4 },
  shadowOpacity: 0.08,
  shadowRadius: 12,
  elevation: 4,
} as const;

const TEXT_RTL = {
  textAlign: "right" as const,
  writingDirection: "rtl" as const,
};

type ReviewListItem = {
  id: string;
  rating: number;
  comment: string;
  reviewerName: string;
  reviewerUserId: string | null;
  reviewerAvatarUrl: string | null;
  reviewerAvatarColorIndex: number | null;
  orderDateLabel: string;
  createdAtMs: number;
};

function StarRating({ rating, size = 16 }: { rating: number; size?: number }) {
  const rounded = Math.round(rating);
  return (
    <View style={styles.starRow}>
      {Array.from({ length: 5 }).map((_, idx) => (
        <Ionicons
          key={`star-${idx}`}
          name={idx < rounded ? "star" : "star-outline"}
          size={size}
          color={STAR_COLOR}
        />
      ))}
    </View>
  );
}

function ReviewCard({ item, stylistId }: { item: ReviewListItem; stylistId: string }) {
  return (
    <View style={styles.reviewCard}>
      <View style={[styles.reviewCardInner, CARD_ROW_LTR]}>
        <View style={styles.starsColumn}>
          <StarRating rating={item.rating} size={17} />
          <Text style={styles.ratingValue}>{item.rating.toFixed(1)}</Text>
        </View>

        <View style={styles.reviewContent}>
          <View style={[styles.reviewerHead, CARD_ROW_LTR]}>
            <View style={styles.reviewerMeta}>
              <Text style={styles.reviewerName} numberOfLines={1}>
                {item.reviewerName}
              </Text>
              <Text style={styles.orderDate}>{item.orderDateLabel}</Text>
            </View>
            <ClientPersonAvatar
              name={item.reviewerName}
              userId={item.reviewerUserId}
              stylistId={stylistId}
              imageUri={item.reviewerAvatarUrl}
              colorIndex={item.reviewerAvatarColorIndex}
              size={40}
            />
          </View>

          {!!item.comment && (
            <View style={styles.commentBox}>
              <Text style={styles.commentText}>{item.comment}</Text>
            </View>
          )}
        </View>
      </View>
    </View>
  );
}

function toMillis(value: unknown): number | null {
  if (value instanceof Timestamp) return value.toMillis();
  if (value instanceof Date) return value.getTime();
  if (typeof value === "string") {
    const ms = Date.parse(value);
    return Number.isNaN(ms) ? null : ms;
  }
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (value && typeof value === "object" && "seconds" in (value as any)) {
    const seconds = Number((value as any).seconds);
    if (Number.isFinite(seconds)) return seconds * 1000;
  }
  return null;
}

function formatDate(ms: number | null): string {
  if (!ms) return "غير محدد";
  return formatChatInboxTime(ms) || "غير محدد";
}

function resolveReviewerUserId(raw: Record<string, any>): string | null {
  const snapshot = raw.userSnapshot as Record<string, unknown> | undefined;
  const candidate =
    raw.userId ?? raw.clientUserId ?? snapshot?.id ?? snapshot?.userId ?? snapshot?.uid;
  return typeof candidate === "string" && candidate.trim() ? candidate.trim() : null;
}

function resolveReviewerAvatarUrl(raw: Record<string, any>): string | null {
  const snapshot = raw.userSnapshot as Record<string, unknown> | undefined;
  const direct =
    (typeof raw.clientAvatarUrl === "string" && raw.clientAvatarUrl.trim()) ||
    (typeof raw.avatarUrl === "string" && raw.avatarUrl.trim()) ||
    null;
  return direct || resolveUserAvatarUrl(snapshot) || resolveUserAvatarUrl(raw);
}

function resolveReviewerAvatarColorIndex(raw: Record<string, any>): number | null {
  const snapshot = raw.userSnapshot as Record<string, unknown> | undefined;
  return normalizeAvatarColorIndex(
    raw.clientAvatarColorIndex ??
      raw.avatarColorIndex ??
      snapshot?.clientAvatarColorIndex ??
      snapshot?.avatarColorIndex
  );
}

function normalizeReview(docId: string, raw: Record<string, any>): ReviewListItem {
  const rawRating = Number(raw.rating ?? raw.stars ?? 0);
  const rating = Number.isFinite(rawRating) ? Math.max(0, Math.min(5, rawRating)) : 0;
  const comment = String(raw.comment ?? raw.review ?? raw.text ?? "").trim();
  const snapshot = raw.userSnapshot as Record<string, unknown> | undefined;
  const reviewerName = String(
    raw.userName ?? raw.clientName ?? snapshot?.name ?? raw.customerName ?? "عميلة"
  ).trim();
  const orderDateMs =
    toMillis(raw.orderDate) ??
    toMillis(raw.orderCreatedAt) ??
    toMillis(raw.createdAt) ??
    toMillis(raw.updatedAt);

  return {
    id: docId,
    rating,
    comment,
    reviewerName: reviewerName || "عميلة",
    reviewerUserId: resolveReviewerUserId(raw),
    reviewerAvatarUrl: resolveReviewerAvatarUrl(raw),
    reviewerAvatarColorIndex: resolveReviewerAvatarColorIndex(raw),
    orderDateLabel: formatDate(orderDateMs),
    createdAtMs: orderDateMs ?? 0,
  };
}

export default function ReviewsScreen() {
  const tabBottomPadding = useTabScreenBottomPadding();
  const { user, firebaseUser } = useAuth();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [reviews, setReviews] = useState<ReviewListItem[]>([]);

  const [fontsLoaded] = useFonts({
    NotoNaskhArabic_400Regular,
    NotoNaskhArabic_500Medium,
    NotoNaskhArabic_600SemiBold,
    NotoNaskhArabic_700Bold,
  });

  const stylistId = useMemo(
    () => user?.stylistId || firebaseUser?.uid || user?.id || "",
    [user?.stylistId, user?.id, firebaseUser?.uid]
  );

  const loadReviews = useCallback(async () => {
    if (!stylistId) {
      setReviews([]);
      setLoading(false);
      return;
    }

    try {
      const reviewsRef = collection(db, "stylists", stylistId, "reviews");
      let snapshot;
      try {
        snapshot = await getDocs(query(reviewsRef, orderBy("createdAt", "desc")));
      } catch {
        snapshot = await getDocs(reviewsRef);
      }

      const items = snapshot.docs
        .map((reviewDoc) => normalizeReview(reviewDoc.id, reviewDoc.data() as Record<string, any>))
        .sort((a, b) => b.createdAtMs - a.createdAtMs);

      setReviews(items);
    } catch (error) {
      console.error("Failed to load stylist reviews", error);
      setReviews([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [stylistId]);

  useFocusEffect(
    useCallback(() => {
      setLoading(true);
      loadReviews();
    }, [loadReviews])
  );

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    loadReviews();
  }, [loadReviews]);

  const averageRating = useMemo(() => {
    if (!reviews.length) return 0;
    const total = reviews.reduce((sum, item) => sum + item.rating, 0);
    return total / reviews.length;
  }, [reviews]);

  if (!fontsLoaded) {
    return null;
  }

  return (
    <SafeAreaView style={styles.container} edges={["left", "right"]}>
      <AppHeader />
      <MoreSubpageHeader title="التقييمات" />

      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={DS.primary} />
        </View>
      ) : (
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={[styles.scrollContent, { paddingBottom: tabBottomPadding }]}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={DS.primary} />
          }
        >
          <View style={styles.summaryCard}>
            <View style={[styles.summaryInner, CARD_ROW_LTR]}>
              <View style={styles.summaryIconWrap}>
                <Ionicons name="star" size={28} color={STAR_COLOR} />
              </View>
              <View style={styles.summaryTextBlock}>
                <Text style={styles.summaryValue}>{averageRating.toFixed(1)}</Text>
                <View style={styles.summaryStars}>
                  <StarRating rating={averageRating} size={14} />
                </View>
                <Text style={styles.summaryCount}>
                  {reviews.length} {reviews.length === 1 ? "تقييم" : "تقييمات"}
                </Text>
              </View>
            </View>
          </View>

          {reviews.length === 0 ? (
            <View style={styles.emptyCard}>
              <View style={styles.emptyIconWrap}>
                <Ionicons name="chatbubble-ellipses-outline" size={40} color={DS.primaryLight} />
              </View>
              <Text style={styles.emptyTitle}>لا توجد تقييمات حتى الآن</Text>
              <Text style={styles.emptySubtitle}>
                ستظهر هنا تقييمات العميلات فور وصولها.
              </Text>
            </View>
          ) : (
            <>
              <View style={styles.sectionTitleWrap}>
                <Text style={styles.sectionTitle}>آخر التقييمات</Text>
              </View>
              {reviews.map((item) => (
                <ReviewCard key={item.id} item={item} stylistId={stylistId} />
              ))}
            </>
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: DesignSystem.colors.screenGrouped,
  },
  scroll: {
    flex: 1,
    backgroundColor: DesignSystem.colors.screenGrouped,
  },
  centered: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  scrollContent: {
    paddingHorizontal: DesignSystem.spacing.base,
    paddingTop: DesignSystem.spacing.base,
    gap: 12,
  },
  summaryCard: {
    backgroundColor: DS.white,
    borderRadius: DesignSystem.borderRadius.lg,
    padding: DesignSystem.spacing.lg,
    marginBottom: 4,
    ...CARD_SHADOW,
  },
  summaryInner: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: DesignSystem.spacing.base,
    width: "100%",
    overflow: "visible",
  },
  summaryIconWrap: {
    width: 56,
    height: 56,
    borderRadius: 16,
    backgroundColor: "rgba(245, 184, 0, 0.12)",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
    marginTop: 4,
  },
  summaryTextBlock: {
    flex: 1,
    alignItems: "flex-end",
    minWidth: 0,
    overflow: "visible",
    paddingVertical: 2,
  },
  summaryValue: {
    fontSize: 36,
    fontFamily: DesignSystem.typography.fontFamily.bold,
    color: DS.textPrimary,
    ...TEXT_RTL,
    width: "100%",
    lineHeight: 50,
    paddingTop: 4,
    overflow: "visible",
  },
  summaryStars: {
    marginTop: 8,
    alignSelf: "flex-end",
  },
  summaryCount: {
    marginTop: 6,
    fontSize: DesignSystem.typography.fontSize.sm,
    fontFamily: DesignSystem.typography.fontFamily.medium,
    color: DS.primary,
    ...TEXT_RTL,
    width: "100%",
  },
  starRow: {
    flexDirection: "row",
    gap: 2,
  },
  sectionTitleWrap: {
    ...CARD_ROW_LTR,
    alignItems: "flex-end",
    width: "100%",
    marginTop: 4,
    marginBottom: 2,
    paddingHorizontal: 2,
  },
  sectionTitle: {
    fontSize: DesignSystem.typography.fontSize.sm,
    fontFamily: DesignSystem.typography.fontFamily.semiBold,
    color: DS.textTertiary,
    ...TEXT_RTL,
  },
  emptyCard: {
    borderRadius: DesignSystem.borderRadius.lg,
    backgroundColor: DS.white,
    padding: DesignSystem.spacing.xl,
    alignItems: "flex-end",
    ...CARD_SHADOW,
  },
  emptyIconWrap: {
    width: "100%",
    alignItems: "center",
    marginBottom: DesignSystem.spacing.md,
  },
  emptyTitle: {
    fontSize: DesignSystem.typography.fontSize.lg,
    fontFamily: DesignSystem.typography.fontFamily.bold,
    color: DS.textPrimary,
    ...TEXT_RTL,
    width: "100%",
  },
  emptySubtitle: {
    marginTop: DesignSystem.spacing.sm,
    fontSize: DesignSystem.typography.fontSize.base,
    fontFamily: DesignSystem.typography.fontFamily.regular,
    color: DS.textSecondary,
    ...TEXT_RTL,
    width: "100%",
    lineHeight: 22,
  },
  reviewCard: {
    borderRadius: DesignSystem.borderRadius.lg,
    backgroundColor: DS.white,
    marginBottom: 2,
    ...CARD_SHADOW,
  },
  reviewCardInner: {
    flexDirection: "row",
    alignItems: "stretch",
    width: "100%",
    minHeight: 120,
  },
  starsColumn: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: DesignSystem.spacing.base,
    paddingHorizontal: DesignSystem.spacing.md,
    backgroundColor: DS.white,
    borderRightWidth: StyleSheet.hairlineWidth,
    borderRightColor: DS.borderLight,
    minWidth: 88,
    flexShrink: 0,
    gap: 6,
    borderTopLeftRadius: DesignSystem.borderRadius.lg,
    borderBottomLeftRadius: DesignSystem.borderRadius.lg,
  },
  reviewContent: {
    flex: 1,
    minWidth: 0,
    padding: DesignSystem.spacing.base,
    gap: DesignSystem.spacing.sm,
    justifyContent: "center",
  },
  ratingValue: {
    fontSize: DesignSystem.typography.fontSize.lg,
    fontFamily: DesignSystem.typography.fontFamily.bold,
    color: DS.textPrimary,
  },
  reviewerHead: {
    flexDirection: "row",
    alignItems: "center",
    gap: DesignSystem.spacing.sm,
    width: "100%",
  },
  reviewerMeta: {
    flex: 1,
    minWidth: 0,
    alignItems: "flex-end",
  },
  reviewerName: {
    fontSize: DesignSystem.typography.fontSize.md,
    fontFamily: DesignSystem.typography.fontFamily.bold,
    ...TEXT_RTL,
    color: DS.textPrimary,
    width: "100%",
  },
  orderDate: {
    marginTop: 3,
    fontSize: DesignSystem.typography.fontSize.sm,
    fontFamily: DesignSystem.typography.fontFamily.regular,
    ...TEXT_RTL,
    color: DS.textTertiary,
  },
  commentBox: {
    backgroundColor: "#fafafa",
    borderRadius: DesignSystem.borderRadius.sm + 2,
    paddingVertical: 10,
    paddingHorizontal: 12,
    width: "100%",
  },
  commentText: {
    fontSize: DesignSystem.typography.fontSize.base,
    fontFamily: DesignSystem.typography.fontFamily.regular,
    lineHeight: 22,
    ...TEXT_RTL,
    color: DS.textSecondary,
    width: "100%",
  },
});
