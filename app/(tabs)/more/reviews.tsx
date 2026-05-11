import { useCallback, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Modal,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import { collection, doc, getDoc, getDocs, orderBy, query, Timestamp } from "firebase/firestore";
import { AppHeader } from "../../../components/ui";
import { useAuth } from "../../../context/AuthContext";
import { db } from "../../../lib/firebase";

type ReviewListItem = {
  id: string;
  rating: number;
  comment: string;
  reviewerName: string;
  orderId: string | null;
  bookingId: string | null;
  orderDateLabel: string;
  createdAtMs: number;
};

type LinkedOrderDetails = {
  orderId: string | null;
  bookingId: string | null;
  orderDateLabel: string;
  orderStatus: string;
  paymentStatus: string;
  totalAmount: number | null;
  serviceCount: number;
  customerName: string;
};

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
  return new Date(ms).toLocaleDateString("ar-SA", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

function normalizeReview(docId: string, raw: Record<string, any>): ReviewListItem {
  const rawRating = Number(raw.rating ?? raw.stars ?? 0);
  const rating = Number.isFinite(rawRating) ? Math.max(0, Math.min(5, rawRating)) : 0;
  const comment = String(raw.comment ?? raw.review ?? raw.text ?? "").trim();
  const reviewerName = String(
    raw.userName ?? raw.clientName ?? raw.userSnapshot?.name ?? raw.customerName ?? "عميلة"
  ).trim();
  const orderId = raw.orderId ? String(raw.orderId) : null;
  const bookingId = raw.bookingId ? String(raw.bookingId) : null;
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
    orderId,
    bookingId,
    orderDateLabel: formatDate(orderDateMs),
    createdAtMs: orderDateMs ?? 0,
  };
}

export default function ReviewsScreen() {
  const router = useRouter();
  const { user, firebaseUser } = useAuth();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [reviews, setReviews] = useState<ReviewListItem[]>([]);
  const [selectedDetails, setSelectedDetails] = useState<LinkedOrderDetails | null>(null);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [detailsVisible, setDetailsVisible] = useState(false);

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

  const openOrderDetails = useCallback(async (item: ReviewListItem) => {
    setDetailsVisible(true);
    setDetailsLoading(true);

    try {
      let resolvedOrderId = item.orderId;
      if (!resolvedOrderId && item.bookingId) {
        const bookingRef = doc(db, "bookings", item.bookingId);
        const bookingSnap = await getDoc(bookingRef);
        if (bookingSnap.exists()) {
          const bookingData = bookingSnap.data() as Record<string, any>;
          if (bookingData.orderId) {
            resolvedOrderId = String(bookingData.orderId);
          }
        }
      }

      if (resolvedOrderId) {
        setDetailsVisible(false);
        router.push({
          pathname: "/sales",
          params: {
            orderId: resolvedOrderId,
            bookingId: item.bookingId ?? "",
          },
        });
        return;
      }

      const fallback: LinkedOrderDetails = {
        orderId: item.orderId,
        bookingId: item.bookingId,
        orderDateLabel: item.orderDateLabel,
        orderStatus: "غير محدد",
        paymentStatus: "غير محدد",
        totalAmount: null,
        serviceCount: 0,
        customerName: item.reviewerName,
      };

      if (!item.orderId) {
        Alert.alert("لا يوجد طلب مرتبط", "هذا التقييم لا يحتوي على طلب مرتبط يمكن فتحه حالياً.");
        setSelectedDetails(fallback);
        return;
      }

      const orderRef = doc(db, "orders", item.orderId);
      const orderSnap = await getDoc(orderRef);

      if (!orderSnap.exists()) {
        setSelectedDetails(fallback);
        return;
      }

      const orderData = orderSnap.data() as Record<string, any>;
      const orderDateMs =
        toMillis(orderData.createdAt) ?? toMillis(orderData.updatedAt) ?? toMillis(orderData.date);
      const items = Array.isArray(orderData.items) ? orderData.items : [];
      const customerName = String(
        orderData.clientName ?? orderData.userSnapshot?.name ?? item.reviewerName ?? "غير محدد"
      );

      setSelectedDetails({
        orderId: item.orderId,
        bookingId: item.bookingId ?? (orderData.bookingId ? String(orderData.bookingId) : null),
        orderDateLabel: formatDate(orderDateMs) === "غير محدد" ? item.orderDateLabel : formatDate(orderDateMs),
        orderStatus: String(orderData.orderStatus ?? orderData.status ?? "غير محدد"),
        paymentStatus: String(orderData.paymentStatus ?? "غير محدد"),
        totalAmount: typeof orderData.total === "number" ? orderData.total : null,
        serviceCount: items.length,
        customerName,
      });
    } catch (error) {
      console.error("Failed to load linked order details", error);
      setSelectedDetails({
        orderId: item.orderId,
        bookingId: item.bookingId,
        orderDateLabel: item.orderDateLabel,
        orderStatus: "غير محدد",
        paymentStatus: "غير محدد",
        totalAmount: null,
        serviceCount: 0,
        customerName: item.reviewerName,
      });
    } finally {
      setDetailsLoading(false);
    }
  }, []);

  const averageRating = useMemo(() => {
    if (!reviews.length) return 0;
    const total = reviews.reduce((sum, item) => sum + item.rating, 0);
    return total / reviews.length;
  }, [reviews]);

  return (
    <View style={styles.container}>
      <AppHeader />
      <View style={styles.headerRow}>
        <Text style={styles.title}>التقييمات والمراجعات</Text>
      </View>

      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color="#b190d8" />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        >
          <View style={styles.summaryCard}>
            <Text style={styles.summaryValue}>{averageRating.toFixed(1)}</Text>
            <Text style={styles.summaryLabel}>متوسط التقييم ({reviews.length})</Text>
          </View>

          {reviews.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyTitle}>لا توجد مراجعات حتى الآن</Text>
              <Text style={styles.emptySubtitle}>ستظهر هنا تقييمات العميلات مع تفاصيل الطلب.</Text>
            </View>
          ) : (
            reviews.map((item) => (
              <View key={item.id} style={styles.reviewCard}>
                <View style={styles.reviewHead}>
                  <View style={styles.ratingRow}>
                    {Array.from({ length: 5 }).map((_, idx) => (
                      <Ionicons
                        key={`${item.id}-star-${idx}`}
                        name={idx < Math.round(item.rating) ? "star" : "star-outline"}
                        size={18}
                        color="#f4c400"
                      />
                    ))}
                  </View>
                  <Text style={styles.ratingValue}>{item.rating.toFixed(1)}</Text>
                </View>

                <Text style={styles.reviewerName}>{item.reviewerName}</Text>
                <Text style={styles.orderDate}>تاريخ الطلب: {item.orderDateLabel}</Text>
                {!!item.comment && <Text style={styles.commentText}>{item.comment}</Text>}

                <TouchableOpacity style={styles.detailsButton} onPress={() => openOrderDetails(item)}>
                  <Ionicons name="document-text-outline" size={16} color="#6f4ea1" />
                  <Text style={styles.detailsButtonText}>عرض تفاصيل الحجز / الطلب</Text>
                </TouchableOpacity>
              </View>
            ))
          )}
        </ScrollView>
      )}

      <Modal
        visible={detailsVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setDetailsVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>تفاصيل الطلب</Text>
              <TouchableOpacity onPress={() => setDetailsVisible(false)}>
                <Ionicons name="close" size={22} color="#666" />
              </TouchableOpacity>
            </View>

            {detailsLoading ? (
              <View style={styles.modalLoading}>
                <ActivityIndicator size="small" color="#b190d8" />
              </View>
            ) : selectedDetails ? (
              <View style={styles.modalBody}>
                <Text style={styles.modalLine}>العميلة: {selectedDetails.customerName}</Text>
                <Text style={styles.modalLine}>تاريخ الطلب: {selectedDetails.orderDateLabel}</Text>
                <Text style={styles.modalLine}>رقم الطلب: {selectedDetails.orderId || "غير متوفر"}</Text>
                <Text style={styles.modalLine}>رقم الحجز: {selectedDetails.bookingId || "غير متوفر"}</Text>
                <Text style={styles.modalLine}>حالة الطلب: {selectedDetails.orderStatus}</Text>
                <Text style={styles.modalLine}>حالة الدفع: {selectedDetails.paymentStatus}</Text>
                <Text style={styles.modalLine}>عدد الخدمات: {selectedDetails.serviceCount}</Text>
                <Text style={styles.modalLine}>
                  الإجمالي: {selectedDetails.totalAmount != null ? `${selectedDetails.totalAmount} ر.س` : "غير محدد"}
                </Text>
              </View>
            ) : null}
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#fff",
  },
  headerRow: {
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 10,
  },
  title: {
    fontSize: 24,
    fontWeight: "700",
    textAlign: "right",
    color: "#1f1f1f",
  },
  centered: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  scrollContent: {
    paddingHorizontal: 14,
    paddingBottom: 28,
    gap: 12,
  },
  summaryCard: {
    backgroundColor: "#ffffff",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#f0eef7",
    alignItems: "center",
    paddingVertical: 16,
    marginBottom: 4,
  },
  summaryValue: {
    fontSize: 34,
    fontWeight: "700",
    color: "#1f1f1f",
  },
  summaryLabel: {
    marginTop: 4,
    fontSize: 14,
    color: "#6f6f7b",
  },
  emptyCard: {
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#ececec",
    backgroundColor: "#fff",
    padding: 18,
    alignItems: "center",
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#232323",
  },
  emptySubtitle: {
    marginTop: 8,
    fontSize: 14,
    color: "#777",
    textAlign: "center",
  },
  reviewCard: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#ececf3",
    backgroundColor: "#fff",
    padding: 14,
    gap: 8,
  },
  reviewHead: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  ratingRow: {
    flexDirection: "row",
    gap: 2,
  },
  ratingValue: {
    fontSize: 20,
    fontWeight: "700",
    color: "#1f1f1f",
  },
  reviewerName: {
    fontSize: 17,
    fontWeight: "700",
    textAlign: "right",
    color: "#212121",
  },
  orderDate: {
    fontSize: 14,
    textAlign: "right",
    color: "#5f5f6b",
  },
  commentText: {
    fontSize: 15,
    lineHeight: 23,
    textAlign: "right",
    color: "#2f2f2f",
  },
  detailsButton: {
    marginTop: 4,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#d8caeb",
    backgroundColor: "#f7f2ff",
    paddingVertical: 10,
    paddingHorizontal: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  detailsButtonText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#6f4ea1",
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.35)",
    justifyContent: "flex-end",
  },
  modalCard: {
    backgroundColor: "#fff",
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingBottom: 22,
    minHeight: 280,
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#f0f0f0",
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: "#212121",
  },
  modalLoading: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 30,
  },
  modalBody: {
    paddingHorizontal: 16,
    paddingTop: 14,
    gap: 8,
  },
  modalLine: {
    fontSize: 15,
    textAlign: "right",
    color: "#2f2f2f",
  },
});
