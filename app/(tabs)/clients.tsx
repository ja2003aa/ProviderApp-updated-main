import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Linking,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  Alert,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFonts, NotoNaskhArabic_400Regular, NotoNaskhArabic_500Medium, NotoNaskhArabic_600SemiBold, NotoNaskhArabic_700Bold } from "@expo-google-fonts/noto-naskh-arabic";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, router } from "expo-router";
import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import { Platform } from "react-native";
import { formatSar, formatSarLtr } from "../../lib/currency/sar";
import { clientsFirebaseApi } from "../../lib/clients/firebase-clients-api";
import { providerFirebaseApi } from "../../lib/provider/firebase-provider-api";
import type { ClientProfile, ClientTag, ClientVisit, LifecycleStage, LoyaltyTag } from "../../lib/clients/types";
import { normalizeArabicDigits as normArDigits } from "../../lib/arabicDigits";
import { useAuth } from "../../context/AuthContext";
import { usePermissions } from "../../hooks/usePermissions";
import { useTabScreenBottomPadding } from "../../hooks/useTabScreenBottomPadding";
import { Card, Input, AppHeader, SarAmount } from "../../components/ui";
import { ClientPersonAvatar } from "../../components/clients/ClientNameWithAvatar";
import { ClientRatingBadge } from "../../components/clients/ClientRatingBadge";
import { collection, doc, getDoc, getDocs, limit, query as firestoreQuery, where } from "firebase/firestore";
import { db } from "../../lib/firebase";
import { DesignSystem } from "../../utils/designSystem";
import { subscribeToBookings } from "../../lib/calendar/firebase";
import {
  computeClientAppointmentSummary,
  getEffectiveUpcomingAppointment,
  parseBookingDateTime,
  type RawBookingForClient,
} from "../../lib/clients/clientAppointmentSummary";
import { resolveBookingVisitAmount } from "../../lib/clients/bookingVisitAmount";
import { normalizeToE164 } from "../../lib/clients/phone-utils";
import { bookingChatPath } from "../../lib/chat/providerBookingChatAccess";
import { ensureBookingChatForBooking, ensureClientSalonChat } from "../../lib/chat/bookingChatService";
import { fetchClientReviewsSummaries } from "../../lib/reviews/clientReviewsSummary";

const ACCENT = DesignSystem.colors.primary;
const CLIENTS_SCREEN_BG = "#f2f2f7";
const ACTION_ICON_NEUTRAL = {
  border: "#E8E8ED",
  icon: "#3A3A3C",
} as const;

/**
 * Visit card row only: fixed physical positions (price left, text column right).
 * Does not change app RTL — same pattern as CALENDAR_LTR_ROW in calendar.tsx.
 * Arabic copy uses writingDirection on Text, not a second layout direction.
 */
const VISIT_CARD_LTR_ROW = { direction: "ltr" as const };

/** Arabic block pinned to physical right; Text children keep writingDirection only. */
const PHYSICAL_END_COLUMN = {
  direction: "ltr" as const,
  alignItems: "flex-end" as const,
  width: "100%" as const,
};

function buildVisitHistoryFromPastBookings(pastBookings: RawBookingForClient[]) {
  return [...pastBookings]
    .sort((a, b) => {
      const aStart = parseBookingDateTime(a.date, a.time);
      const bStart = parseBookingDateTime(b.date, b.time);
      return bStart.getTime() - aStart.getTime();
    })
    .map((b) => ({
      id: b.id,
      service: b.serviceName || "موعد",
      staff: b.staffName || "",
      date: parseBookingDateTime(b.date, b.time).toISOString(),
      total: b.total ?? 0,
    }));
}

export default function ClientsScreen() {
  const tabBottomPadding = useTabScreenBottomPadding();
  const { user } = useAuth();
  const { isExpert } = usePermissions();
  
  const [fontsLoaded] = useFonts({
    NotoNaskhArabic_400Regular,
    NotoNaskhArabic_500Medium,
    NotoNaskhArabic_600SemiBold,
    NotoNaskhArabic_700Bold,
  });

  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [clients, setClients] = useState<ClientProfile[]>([]);
  const [clientRatings, setClientRatings] = useState<Record<string, number>>({});
  const [selected, setSelected] = useState<ClientProfile | null>(null);
  const [editClient, setEditClient] = useState<ClientProfile | null>(null);
  const [stylistId, setStylistId] = useState<string | null>(null);

  const attachAppointmentsToClients = useCallback(
    async (clients: ClientProfile[], salonId: string): Promise<ClientProfile[]> => {
      try {
        if (!salonId) return clients;

        const bookingsRef = collection(db, "bookings");
        const snapshot = await getDocs(
          firestoreQuery(bookingsRef, where("stylistId", "==", salonId))
        );

        const now = new Date();
        const bookingsByUser = new Map<string, RawBookingForClient[]>();
        const orderIds = new Set<string>();
        const bookingRows: Array<{
          docId: string;
          data: Record<string, unknown>;
          userId: string;
        }> = [];

        snapshot.forEach((docSnap) => {
          const data = docSnap.data() as Record<string, unknown>;
          const userId = data.userId as string | undefined;
          if (!userId?.trim()) return;

          const orderId = String(data.orderId || "").trim();
          if (orderId) orderIds.add(orderId);

          bookingRows.push({ docId: docSnap.id, data, userId });
        });

        const ordersById = new Map<string, Record<string, unknown>>();
        await Promise.all(
          [...orderIds].map(async (orderId) => {
            try {
              const orderSnap = await getDoc(doc(db, "orders", orderId));
              if (orderSnap.exists()) {
                ordersById.set(orderId, orderSnap.data() as Record<string, unknown>);
              }
            } catch (e) {
              console.warn("Failed to load order for visit amount:", orderId, e);
            }
          })
        );

        for (const { docId, data, userId } of bookingRows) {
          const orderId = String(data.orderId || "").trim();
          const order = orderId ? ordersById.get(orderId) : undefined;
          const total = resolveBookingVisitAmount(data, order, docId);

          const info: RawBookingForClient = {
            id: docId,
            userId,
            date: String(data.date || ""),
            time: (data.time || data.startTime || null) as string | null,
            endTime: (data.endTime || null) as string | null,
            serviceName:
              (data.serviceNameSnapshot || data.serviceName || null) as string | null,
            staffName:
              (data.providerNameSnapshot ||
                data.stylistNameSnapshot ||
                data.providerName ||
                null) as string | null,
            total,
            bookingStatus: (data.bookingStatus || null) as string | null,
          };
          const arr = bookingsByUser.get(userId) || [];
          arr.push(info);
          bookingsByUser.set(userId, arr);
        }

        const { getClientId } = await import("../../lib/clients/phone-utils");
        const { doc, updateDoc, Timestamp } = await import("firebase/firestore");

        return Promise.all(
          clients.map(async (client) => {
            const userId = (client as { userId?: string | null }).userId;
            const bookings = userId ? bookingsByUser.get(userId) || [] : [];
            const summary = computeClientAppointmentSummary(bookings, now);

            const updated: ClientProfile = {
              ...client,
              lastVisit: summary.lastVisit,
              upcomingAppointment: summary.upcomingAppointment,
            };

            if (!userId || !client.phone) return updated;

            const clientId = getClientId(salonId, client.phone);
            const clientRef = doc(db, "clients", clientId);
            const updateData: Record<string, unknown> = {
              upcomingAppointment: summary.upcomingAppointment
                ? {
                    id: summary.upcomingAppointment.id,
                    service: summary.upcomingAppointment.service,
                    staff: summary.upcomingAppointment.staff,
                    scheduledFor: Timestamp.fromDate(
                      new Date(summary.upcomingAppointment.scheduledFor)
                    ),
                    status: summary.upcomingAppointment.status,
                  }
                : null,
              updatedAt: Timestamp.now(),
            };

            if (summary.lastVisit) {
              updateData.lastVisit = {
                id: summary.lastVisit.id,
                service: summary.lastVisit.service,
                staff: summary.lastVisit.staff,
                date: Timestamp.fromDate(new Date(summary.lastVisit.date)),
                total: summary.lastVisit.total,
              };
            }

            const { pastBookings } = summary;
            const visitHistoryRows = buildVisitHistoryFromPastBookings(pastBookings);
            if (pastBookings.length > 0) {
              const totalMoneySpent = visitHistoryRows.reduce(
                (sum, v) => sum + (v.total || 0),
                0
              );
              updateData.totalVisits = pastBookings.length;
              updateData.totalMoneySpent = totalMoneySpent;
              updateData.averageTicket = totalMoneySpent / pastBookings.length;
              updateData.visitHistory = visitHistoryRows.map((v) => ({
                id: v.id,
                service: v.service,
                staff: v.staff,
                date: Timestamp.fromDate(new Date(v.date)),
                total: v.total,
              }));
            }

            try {
              await updateDoc(clientRef, updateData);
            } catch (e) {
              console.warn("Failed to sync client appointment fields:", clientId, e);
            }

            if (visitHistoryRows.length > 0) {
              const totalMoneySpent = visitHistoryRows.reduce(
                (sum, v) => sum + (v.total || 0),
                0
              );
              return {
                ...updated,
                visitHistory: visitHistoryRows,
                totalVisits: visitHistoryRows.length,
                totalMoneySpent,
                averageTicket: totalMoneySpent / visitHistoryRows.length,
              };
            }

            return updated;
          })
        );
      } catch (error) {
        console.warn("attachAppointmentsToClients failed:", error);
        return clients.map((c) => ({
          ...c,
          upcomingAppointment: getEffectiveUpcomingAppointment(c),
        }));
      }
    },
    []
  );

  // Load stylistId on mount
  useEffect(() => {
    const loadStylistId = async () => {
      try {
        console.log('🔍 Loading stylistId...', { userId: user?.id, userStylistId: user?.stylistId });
        // Always load provider profile to get stylistId (more reliable)
        // The profile.id is the stylistId
        console.log('📥 Loading provider profile to get stylistId...');
        const profile = await providerFirebaseApi.getProfile();
        console.log('✅ Got stylistId from profile:', profile.id);
        setStylistId(profile.id);
      } catch (error) {
        console.error('❌ Error loading stylistId:', error);
        // Try fallback: use user.stylistId if available
        if (user?.stylistId) {
          console.log('⚠️ Using fallback stylistId from user:', user.stylistId);
          setStylistId(user.stylistId);
        } else {
          Alert.alert('خطأ', 'فشل في تحميل بيانات الصالون. يرجى المحاولة مرة أخرى.');
        }
      }
    };
    if (user) {
      loadStylistId();
    }
  }, [user]);

  const load = useCallback(async () => {
    if (!stylistId) {
      console.log('⏳ Waiting for stylistId...');
      return;
    }

    setLoading(true);
    try {
      console.log('🔄 Loading clients for stylistId:', stylistId);
      // Use Firebase API with stylistId
      const list = await clientsFirebaseApi.listClientsFromClientAppBookings(
        stylistId,
        { query }
      );
      console.log('✅ Loaded clients (raw):', list.length, 'clients');
      console.log('📋 Client IDs:', list.map(c => c.id));

      // Attach lastVisit & upcomingAppointment based on bookings
      const enhanced = await attachAppointmentsToClients(list, stylistId);
      console.log('✅ Clients after attaching appointments:', enhanced.length);

      const userIds = enhanced
        .map((client) => client.userId)
        .filter((id): id is string => typeof id === "string" && id.trim().length > 0);
      const summaries = await fetchClientReviewsSummaries(userIds, stylistId);
      const ratings: Record<string, number> = {};
      summaries.forEach((summary, userId) => {
        if (summary.count > 0) {
          ratings[userId] = summary.averageRating;
        }
      });
      setClientRatings(ratings);
      setClients(enhanced);
      setSelected((prev) =>
        prev ? enhanced.find((c) => c.id === prev.id) ?? null : null
      );
    } catch (error) {
      console.error('❌ Error loading clients:', error);
      Alert.alert('خطأ', 'فشل في تحميل قائمة العميلات');
    } finally {
      setLoading(false);
    }
  }, [query, stylistId, attachAppointmentsToClients]);

  useEffect(() => {
    load();
  }, [load]);

  useFocusEffect(
    useCallback(() => {
      if (stylistId) load();
    }, [stylistId, load])
  );

  const loadRef = useRef(load);
  loadRef.current = load;

  useEffect(() => {
    if (!stylistId) return;
    let debounce: ReturnType<typeof setTimeout> | undefined;
    const unsubscribe = subscribeToBookings(
      stylistId,
      () => {
        if (debounce) clearTimeout(debounce);
        debounce = setTimeout(() => loadRef.current(), 500);
      },
      (err) => console.warn("Clients tab bookings subscription error:", err),
      undefined,
      true
    );
    return () => {
      if (debounce) clearTimeout(debounce);
      unsubscribe();
    };
  }, [stylistId]);

  const handleCall = async (phone: string) => {
    const raw = normArDigits((phone || "").trim());
    if (!raw) {
      Alert.alert("لا يوجد رقم", "هذه العميلة ليس لديها رقم جوال.");
      return;
    }

    const e164 = normalizeToE164(raw);
    const digits = e164.replace(/[^\d]/g, "");
    if (digits.length < 9) {
      Alert.alert("رقم غير صالح", "رقم جوال هذه العميلة غير مكتمل.");
      return;
    }

    // iOS: telprompt shows the system call sheet; Android: tel opens the dialer.
    const urls =
      Platform.OS === "ios"
        ? [`telprompt:${digits}`, `tel:+${digits}`, `tel:${digits}`]
        : [`tel:+${digits}`, `tel:${digits}`];

    console.log("📞 Dialing client phone:", { raw, e164, digits, urls });

    try {
      // Let the press animation finish before leaving the app (iOS can drop the open otherwise).
      await new Promise((resolve) => setTimeout(resolve, 80));

      let opened = false;
      for (const url of urls) {
        try {
          await Linking.openURL(url);
          opened = true;
          break;
        } catch (err) {
          console.warn("📞 openURL failed for", url, err);
        }
      }

      if (!opened) {
        Alert.alert(
          "تعذر الاتصال",
          Platform.OS === "ios"
            ? "لا يمكن فتح الاتصال من المحاكي. جرّبي على جهاز حقيقي، أو تأكدي من رقم الجوال."
            : "تأكدي من رقم الجوال وحاولي مرة أخرى."
        );
      }
    } catch (error) {
      console.error("📞 handleCall error:", error);
      Alert.alert("تعذر الاتصال", "حدث خطأ أثناء محاولة الاتصال.");
    }
  };

  const resolveClientBookingId = async (client: ClientProfile): Promise<string | null> => {
    const upcoming = getEffectiveUpcomingAppointment(client);
    if (upcoming?.id) return upcoming.id;
    if (client.lastVisit?.id) return client.lastVisit.id;
    if (client.visitHistory?.[0]?.id) return client.visitHistory[0].id;

    const userId = (client as { userId?: string | null }).userId;
    if (!userId || !stylistId) return null;

    try {
      const bookingsRef = collection(db, "bookings");
      const snapshot = await getDocs(
        firestoreQuery(
          bookingsRef,
          where("stylistId", "==", stylistId),
          where("userId", "==", userId),
          limit(25)
        )
      );
      if (snapshot.empty) return null;

      let bestId: string | null = null;
      let bestTs = -1;
      snapshot.forEach((snap) => {
        const data = snap.data() as { date?: string; time?: string; startTime?: string };
        const start = parseBookingDateTime(data.date || "", data.time || data.startTime || "");
        const ts = start.getTime();
        if (Number.isFinite(ts) && ts >= bestTs) {
          bestTs = ts;
          bestId = snap.id;
        }
      });
      return bestId || snapshot.docs[0]?.id || null;
    } catch (error) {
      console.warn("resolveClientBookingId failed:", error);
      return null;
    }
  };

  const handleOpenChat = async (client: ClientProfile) => {
    try {
      const userId = (client as { userId?: string | null }).userId;
      if (!userId || !stylistId) {
        Alert.alert(
          "تعذر فتح المحادثة",
          "لا يمكن فتح المحادثة بدون حساب عميلة مرتبط بتطبيق زينة."
        );
        return;
      }

      const bookingId = await resolveClientBookingId(client);
      let chatId: string;

      if (bookingId) {
        const bookingSnap = await getDoc(doc(db, "bookings", bookingId));
        const bookingData = bookingSnap.exists()
          ? (bookingSnap.data() as Record<string, unknown>)
          : {
              userId,
              stylistId,
              clientNameSnapshot: client.name,
            };

        if (!bookingData.userId || !bookingData.stylistId) {
          Alert.alert(
            "تعذر فتح المحادثة",
            "بيانات العميلة أو الحجز غير مكتملة لفتح المحادثة."
          );
          return;
        }

        chatId = await ensureBookingChatForBooking(bookingId, bookingData, {
          name: client.name,
          avatarUrl: client.avatarUrl ?? null,
          avatarColorIndex: client.avatarColorIndex ?? null,
        });
      } else {
        chatId = await ensureClientSalonChat(stylistId, userId, {
          name: client.name,
          avatarUrl: client.avatarUrl ?? null,
          avatarColorIndex: client.avatarColorIndex ?? null,
        });
      }

      router.push(bookingChatPath(chatId) as never);
    } catch (error) {
      console.error("💬 handleOpenChat error:", error);
      Alert.alert("تعذر فتح المحادثة", "حدث خطأ أثناء فتح المحادثة. حاولي مرة أخرى.");
    }
  };

  const formatDateTime = (iso?: string | null) => {
    if (!iso) return "—";
    try {
      const date = new Date(iso);
      return new Intl.DateTimeFormat("ar-SA-u-nu-latn", {
        dateStyle: "full",
        timeStyle: "short",
      }).format(date);
    } catch (error) {
      return iso;
    }
  };

  const formatDateDay = (iso?: string | null) => {
    if (!iso) return "—";
    try {
      const date = new Date(iso);
      return new Intl.DateTimeFormat("ar-SA-u-nu-latn", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
      }).format(date);
    } catch (error) {
      return iso;
    }
  };

  const normalizeArabicDigits = normArDigits;

  if (!fontsLoaded) {
    return null;
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: CLIENTS_SCREEN_BG }} edges={['left', 'right']}>
      <AppHeader />
      <View style={styles.header}>
        <Input
          placeholder="ابحث بالاسم أو الجوال"
          value={query}
          onChangeText={(t) => setQuery(normalizeArabicDigits(t))}
          icon="search"
          containerStyle={styles.searchContainer}
        />
      </View>

      <FlatList
        data={clients}
        keyExtractor={(item) => item.id}
        style={{ backgroundColor: CLIENTS_SCREEN_BG }}
        contentContainerStyle={{ padding: DesignSystem.spacing.base, paddingBottom: tabBottomPadding }}
        refreshing={loading}
        onRefresh={load}
        ListEmptyComponent={!loading ? (
          <View style={styles.emptyState}>
            <Ionicons name="people-outline" size={36} color={DesignSystem.colors.textTertiary} />
            <Text style={styles.emptyText}>لا يوجد عميلات بعد</Text>
            <Text style={styles.emptyHint}>
              تظهر هنا العميلات اللواتي حجزن من تطبيق زينة فقط.
            </Text>
          </View>
        ) : (
          <ActivityIndicator style={{ marginTop: 40 }} color={ACCENT} />
        )}
        renderItem={({ item }) => (
          <ClientCard
            client={item}
            averageClientRating={item.userId ? clientRatings[item.userId] : undefined}
            onPress={() => {
              console.log('Opening client card for:', item.name);
              setSelected(item);
            }}
            onCall={() => handleCall(item.phone || (item as { phoneE164?: string }).phoneE164 || "")}
            onChat={() => handleOpenChat(item)}
            formatDateTime={formatDateDay}
          />
        )}
        keyboardShouldPersistTaps="handled"
      />

      <ClientDetailModal
        visible={!!selected}
        client={selected}
        onClose={() => { 
          setSelected(null);
        }}
        onCall={handleCall}
        onChat={handleOpenChat}
        formatDateTime={formatDateTime}
        onUpdate={(updated) => {
          setClients((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
          setSelected(updated);
        }}
      />


      {/* inline edit handled inside ClientDetailModal */}

    </SafeAreaView>
  );
}

function ClientCard({
  client,
  averageClientRating,
  onPress,
  onCall,
  onChat,
  formatDateTime,
}: {
  client: ClientProfile;
  averageClientRating?: number;
  onPress: () => void;
  onCall: () => void;
  onChat: () => void;
  formatDateTime: (iso?: string | null) => string;
}) {
  const upcoming = getEffectiveUpcomingAppointment(client);
  const visits = client.totalVisits || 0;
  const spent = client.totalMoneySpent
    ? formatSar(client.totalMoneySpent)
    : formatSar(0);

  const metaLine = upcoming
    ? `موعد قادم · ${formatDateTime(upcoming.scheduledFor)}`
    : client.lastVisit
      ? `آخر زيارة · ${formatDateTime(client.lastVisit.date)}`
      : null;

  return (
    <Card variant="elevated" style={styles.cardContainer} padding={14}>
      <View style={styles.cardTopRow}>
        <Pressable style={styles.cardPressable} onPress={onPress}>
          <ClientPersonAvatar
            name={client.name}
            salonClientId={client.id}
            userId={client.userId}
            imageUri={client.avatarUrl}
            colorIndex={client.avatarColorIndex}
            size={48}
            style={styles.cardAvatar}
          />

          <View style={styles.cardMain}>
            <View style={styles.cardNameRow}>
              <Text style={styles.cardName} numberOfLines={1}>
                {client.name}
              </Text>
              <View style={styles.cardBadges}>
                {client.isBlocked && (
                  <View style={[styles.cardBadge, styles.cardBadgeBlocked]}>
                    <Ionicons name="ban" size={11} color="#d32f2f" />
                    <Text style={[styles.cardBadgeText, { color: "#d32f2f" }]}>محظورة</Text>
                  </View>
                )}
                {client.tags?.includes("vip") && (
                  <View style={[styles.cardBadge, styles.cardBadgeVip]}>
                    <Ionicons name="star" size={11} color="#c67a00" />
                    <Text style={[styles.cardBadgeText, { color: "#c67a00" }]}>VIP</Text>
                  </View>
                )}
                {client.tags?.includes("loyal") && !client.tags?.includes("vip") && (
                  <View style={[styles.cardBadge, styles.cardBadgeLoyal]}>
                    <Ionicons name="heart" size={11} color="#2e7d32" />
                    <Text style={[styles.cardBadgeText, { color: "#2e7d32" }]}>مخلصة</Text>
                  </View>
                )}
              </View>
            </View>

            {metaLine ? (
              <View style={[styles.cardMetaRow, PHYSICAL_END_COLUMN]}>
                <Text style={styles.cardMeta} numberOfLines={1}>
                  {`\u200F${metaLine}`}
                </Text>
              </View>
            ) : (
              <View style={PHYSICAL_END_COLUMN}>
                <Text style={styles.cardMetaMuted}>لا يوجد مواعيد بعد</Text>
              </View>
            )}

            <View style={styles.cardStatsRow}>
              <Text style={styles.cardStatText}>{visits} زيارة</Text>
              <View style={styles.cardStatDot} />
              <Text style={styles.cardStatText}>{spent}</Text>
              {(client.loyaltyPoints || 0) > 0 && (
                <>
                  <View style={styles.cardStatDot} />
                  <Text style={styles.cardStatText}>{client.loyaltyPoints} نقطة</Text>
                </>
              )}
            </View>
          </View>
        </Pressable>

        <View style={styles.cardSideColumn} pointerEvents="box-none">
          <ClientRatingBadge averageRating={averageClientRating} />
          <View style={styles.cardActions}>
            <ActionButton
              icon="call-outline"
              onPress={onCall}
            />
            <ActionButton
              icon="chatbubble-ellipses-outline"
              onPress={onChat}
            />
          </View>
        </View>
      </View>
    </Card>
  );
}

function ActionButton({
  icon,
  onPress,
  accent = ACTION_ICON_NEUTRAL.icon,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  onPress: () => void;
  accent?: string;
}) {
  return (
    <TouchableOpacity
      style={styles.actionBtn}
      onPress={onPress}
      activeOpacity={0.65}
      hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
      accessibilityRole="button"
    >
      <Ionicons name={icon} size={18} color={accent} />
    </TouchableOpacity>
  );
}

function FilterChip({ label, active, onPress }: { label: string; active?: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      style={[styles.filterChip, active ? styles.filterChipActive : styles.filterChipIdle]}
    >
      <Text style={[styles.filterChipText, active ? styles.filterChipTextActive : styles.filterChipTextIdle]}>
        {label}
      </Text>
    </Pressable>
  );
}

function ClientDetailModal({
  visible,
  client,
  onClose,
  onCall,
  onChat,
  formatDateTime,
  onUpdate,
}: {
  visible: boolean;
  client: ClientProfile | null;
  onClose: () => void;
  onCall: (phone: string) => void;
  onChat: (client: ClientProfile) => void;
  formatDateTime: (iso?: string | null) => string;
  onUpdate: (client: ClientProfile) => void;
}) {
  const { user } = useAuth();
  const [editMode, setEditMode] = useState(false);
  const [name, setName] = useState(client?.name ?? "");
  const [phone, setPhone] = useState(client?.phone ?? "");
  const [email, setEmail] = useState(client?.email ?? "");
  const [city, setCity] = useState(client?.city ?? "");
  const [district, setDistrict] = useState(client?.district ?? "");
  const [birthDate, setBirthDate] = useState(client?.birthDate ?? "");
  const [allergiesText, setAllergiesText] = useState((client?.allergies ?? []).join("\n"));
  const [preferencesText, setPreferencesText] = useState((client?.preferences ?? []).join("\n"));
  const [visitHistoryOpen, setVisitHistoryOpen] = useState(false);

  useEffect(() => {
    if (!client) return;
    // reset when client changes
    setEditMode(false);
    setName(client.name);
    setPhone(client.phone);
    setEmail(client.email ?? "");
    setCity(client.city ?? "");
    setDistrict(client.district ?? "");
    setBirthDate(client.birthDate ?? "");
    setAllergiesText((client.allergies ?? []).join("\n"));
    setPreferencesText((client.preferences ?? []).join("\n"));
  }, [client]);

  const normalizeArabicDigits = normArDigits;

  const canSave = name.trim().length > 1 && phone.trim().length > 6;

  if (!client) return null;

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView style={{ flex: 1, backgroundColor: "#fff" }}>
        <View style={[styles.detailHeader, { justifyContent: "space-between" }]}>
          <TouchableOpacity onPress={onClose} style={styles.closeBtn} activeOpacity={0.7}>
            <Ionicons name="close" size={22} color="#333" />
          </TouchableOpacity>
          <Text style={styles.detailTitle}>{editMode ? "تعديل البيانات" : client.name}</Text>
          {editMode ? (
            <Pressable
              onPress={() => {
                if (!canSave) return;
                onUpdate({
                  ...client,
                  name: name.trim(),
                  phone: phone.trim(),
                  email: email?.trim() || null,
                  city: city?.trim() || null,
                  district: district?.trim() || null,
                  birthDate: birthDate?.trim() || null,
                  allergies: allergiesText
                    .split(/\n+/)
                    .map((s) => s.trim())
                    .filter(Boolean),
                  preferences: preferencesText
                    .split(/\n+/)
                    .map((s) => s.trim())
                    .filter(Boolean),
                });
                setEditMode(false);
              }}
              style={styles.editBtn}
            >
              <Ionicons name="checkmark" size={20} color="#2e7d32" />
            </Pressable>
          ) : (
            <Pressable onPress={() => setEditMode(true)} style={styles.editBtn}>
              <Ionicons name="create-outline" size={20} color="#6b5a84" />
            </Pressable>
          )}
        </View>

        <ScrollView contentContainerStyle={styles.detailContent}>
          <View style={styles.detailCard}>
            {editMode ? (
              <>
                <DetailField label="الاسم">
                  <TextInput value={name} onChangeText={setName} style={styles.addInput} textAlign="right" />
                </DetailField>
                <DetailField label="الجوال">
                  <TextInput
                    value={phone}
                    onChangeText={(v) => setPhone(normalizeArabicDigits(v))}
                    style={styles.addInput}
                    keyboardType="phone-pad"
                    textAlign="right"
                  />
                </DetailField>
                <DetailField label="البريد">
                  <TextInput value={email} onChangeText={setEmail} style={styles.addInput} textAlign="right" />
                </DetailField>
                <DetailField label="المدينة">
                  <TextInput value={city} onChangeText={setCity} style={styles.addInput} textAlign="right" />
                </DetailField>
                <DetailField label="الحي">
                  <TextInput value={district} onChangeText={setDistrict} style={styles.addInput} textAlign="right" />
                </DetailField>
                <DetailField label="تاريخ الميلاد">
                  <TextInput
                    value={birthDate}
                    onChangeText={(v) => setBirthDate(normalizeArabicDigits(v))}
                    style={styles.addInput}
                    textAlign="right"
                    placeholder="YYYY-MM-DD"
                  />
                </DetailField>
                <DetailField label="الحساسية (سطر لكل بند)">
                  <TextInput
                    value={allergiesText}
                    onChangeText={setAllergiesText}
                    style={[styles.addInput, { height: 90 }]}
                    multiline
                    textAlign="right"
                    placeholder="مثال: PPD"
                  />
                </DetailField>
                <DetailField label="التفضيلات (سطر لكل بند)">
                  <TextInput
                    value={preferencesText}
                    onChangeText={setPreferencesText}
                    style={[styles.addInput, { height: 90 }]}
                    multiline
                    textAlign="right"
                    placeholder="مثال: موعد صباحي"
                  />
                </DetailField>
              </>
            ) : (
              <>
                <DetailRow icon="call-outline" label="الجوال" value={client.phone} onPress={() => onCall(client.phone)} />
                <DetailRow
                  icon="chatbubble-ellipses-outline"
                  label="المحادثة"
                  value="فتح المحادثة"
                  onPress={() => onChat(client)}
                />
                <DetailRow icon="location-outline" label="المدينة" value={client.city ?? "—"} />
                <DetailRow icon="home-outline" label="الحي" value={client.district ?? "—"} />
                <DetailRow
                  icon="sparkles-outline"
                  label="التفضيلات"
                  value={client.preferences?.join(" • ") || "—"}
                />
                <DetailRow
                  icon="medkit-outline"
                  label="الحساسية"
                  value={client.allergies?.length ? client.allergies.join(" • ") : "—"}
                />
              </>
            )}
          </View>

          <View style={styles.detailCard}>
            <Text style={styles.sectionTitle}>السجل والولاء</Text>
            <DetailRow
              icon="time-outline"
              label="آخر زيارة"
              value={client.lastVisit ? `${formatDateTime(client.lastVisit.date)} · ${client.lastVisit.service}` : "—"}
            />
            <DetailRow
              icon="calendar-outline"
              label="الموعد القادم"
              value={(() => {
                const upcoming = getEffectiveUpcomingAppointment(client);
                return upcoming
                  ? `${formatDateTime(upcoming.scheduledFor)} · ${upcoming.service}`
                  : "—";
              })()}
            />
            <DetailRow icon="people-outline" label="عدد الزيارات" value={String(client.totalVisits || 0)} />
            <DetailRow
              icon="cash-outline"
              label="إجمالي الإنفاق"
              value={client.totalMoneySpent ? formatSar(client.totalMoneySpent) : formatSar(0)}
            />
            <DetailRow
              icon="diamond-outline"
              label="النقاط"
              value={`${client.loyaltyPoints ?? 0} نقطة`}
            />
            <DetailRow
              icon="stats-chart-outline"
              label="متوسط الفاتورة"
              value={client.averageTicket ? formatSar(Math.round(client.averageTicket)) : "—"}
            />
            {/* VIP & Loyalty Tags */}
            {!editMode && (
              <View style={{ marginTop: 12, gap: 8 }}>
                <Text style={[styles.detailLabel, { marginBottom: 4 }]}>التصنيفات</Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                  <TouchableOpacity
                    style={[
                      styles.tagPill,
                      client.tags?.includes('vip')
                        ? { backgroundColor: '#fff3e0', borderColor: '#ff9800' }
                        : { backgroundColor: '#f5f5f5', borderColor: '#ddd' }
                    ]}
                    onPress={() => {
                      const newTags = client.tags?.includes('vip')
                        ? client.tags.filter(t => t !== 'vip')
                        : [...(client.tags || []), 'vip'];
                      onUpdate({ ...client, tags: newTags });
                    }}
                  >
                    <Ionicons
                      name={client.tags?.includes('vip') ? "star" : "star-outline"}
                      size={14}
                      color={client.tags?.includes('vip') ? "#ff9800" : "#999"}
                      style={{ marginLeft: 4 }}
                    />
                    <Text
                      style={[
                        styles.tagPillText,
                        { color: client.tags?.includes('vip') ? '#ff9800' : '#666' }
                      ]}
                    >
                      VIP
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[
                      styles.tagPill,
                      client.tags?.includes('loyal')
                        ? { backgroundColor: '#e8f5e9', borderColor: '#4caf50' }
                        : { backgroundColor: '#f5f5f5', borderColor: '#ddd' }
                    ]}
                    onPress={() => {
                      const newTags = client.tags?.includes('loyal')
                        ? client.tags.filter(t => t !== 'loyal')
                        : [...(client.tags || []), 'loyal'];
                      onUpdate({ ...client, tags: newTags });
                    }}
                  >
                    <Ionicons
                      name={client.tags?.includes('loyal') ? "heart" : "heart-outline"}
                      size={14}
                      color={client.tags?.includes('loyal') ? "#4caf50" : "#999"}
                      style={{ marginLeft: 4 }}
                    />
                    <Text
                      style={[
                        styles.tagPillText,
                        { color: client.tags?.includes('loyal') ? '#4caf50' : '#666' }
                      ]}
                    >
                      عميلة مخلصة
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}
            <View style={styles.previewHeader}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <Text style={styles.previewTitle}>آخر الزيارات</Text>
                {client.visitHistory.length > 0 && (
                  <TouchableOpacity onPress={() => setVisitHistoryOpen(true)}>
                    <Ionicons name="list-outline" size={20} color={ACCENT} />
                  </TouchableOpacity>
                )}
              </View>
              <Text style={styles.previewCount}>{client.visitHistory.length} زيارة</Text>
            </View>
            <View style={styles.previewVisitsWrap}>
              {client.visitHistory.length === 0 ? (
                <Text style={styles.detailEmpty}>لا توجد زيارات محفوظة</Text>
              ) : (
                client.visitHistory
                  .slice()
                  .sort((a, b) => b.date.localeCompare(a.date))
                  .slice(0, 3)
                  .map((visit) => (
                    <View key={visit.id} style={styles.previewVisitItem}>
                      <View style={[styles.visitCardRow, VISIT_CARD_LTR_ROW]}>
                        <Text style={styles.previewVisitPrice}>{formatVisitPrice(visit.total)}</Text>
                        <View style={styles.visitCardTextColumn}>
                          <Text style={styles.previewVisitService} numberOfLines={1}>
                            {visit.service}
                          </Text>
                          <Text style={styles.previewVisitMeta} numberOfLines={1}>
                            {formatDateTime(visit.date)}
                            {visit.staff ? ` · ${visit.staff}` : ""}
                          </Text>
                        </View>
                      </View>
                    </View>
                  ))
              )}
            </View>
          </View>

          {client.visitHistory.length > 0 ? (
            <View style={styles.detailCard}>
              <Text style={styles.sectionTitle}>الإحصائيات</Text>
              {(() => {
                const visits = client.visitHistory;
                const totalSpent = visits.reduce((sum, visit) => sum + (visit.total || 0), 0);
                const avgTicket = visits.length > 0 ? Math.round(totalSpent / visits.length) : 0;
                const amounts = visits.map((v) => v.total || 0).filter((a) => a > 0);
                const maxTicket = amounts.length > 0 ? Math.max(...amounts) : 0;
                const minTicket = amounts.length > 0 ? Math.min(...amounts) : 0;

                return (
                  <>
                    <DetailRow
                      icon="wallet-outline"
                      label="إجمالي الإنفاق"
                      value={<SarAmount amount={totalSpent} style={styles.detailValue} />}
                    />
                    <DetailRow
                      icon="cash-outline"
                      label="متوسط الفاتورة"
                      value={
                        avgTicket > 0 ? (
                          <SarAmount amount={avgTicket} style={styles.detailValue} />
                        ) : (
                          "—"
                        )
                      }
                    />
                    {maxTicket > 0 && (
                      <DetailRow
                        icon="trending-up-outline"
                        label="أكبر فاتورة"
                        value={<SarAmount amount={maxTicket} style={styles.detailValue} />}
                      />
                    )}
                    {minTicket > 0 && minTicket !== maxTicket && (
                      <DetailRow
                        icon="trending-down-outline"
                        label="أصغر فاتورة"
                        value={<SarAmount amount={minTicket} style={styles.detailValue} />}
                      />
                    )}
                  </>
                );
              })()}
            </View>
          ) : null}

          <View style={styles.detailCard}>
            <Text style={styles.sectionTitle}>الملاحظات</Text>
            {client.notes.length === 0 ? (
              <Text style={styles.detailEmpty}>لا توجد ملاحظات بعد</Text>
            ) : (
              client.notes.map((note) => (
                <View key={note.id} style={styles.noteItem}>
                  <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                    <Text style={styles.noteAuthor}>{note.author}</Text>
                    <Text style={styles.noteDate}>{new Intl.DateTimeFormat("ar-SA-u-nu-latn", { dateStyle: "medium", timeStyle: "short" }).format(new Date(note.createdAt))}</Text>
                  </View>
                  <Text style={styles.noteContent}>{note.content}</Text>
                </View>
              ))
            )}
          </View>

          {/* Block/Unblock Section */}
          <View style={styles.detailCard}>
            <Text style={styles.sectionTitle}>إدارة الحظر</Text>
            {client.isBlocked ? (
              <>
                <View style={[styles.blockedBanner, { backgroundColor: '#ffebee', borderColor: '#f44336' }]}>
                  <Ionicons name="ban" size={24} color="#f44336" />
                  <View style={{ flex: 1, marginRight: 12 }}>
                    <Text style={[styles.blockedText, { color: '#f44336' }]}>هذه العميلة محظورة</Text>
                    {client.blockedAt && (
                      <Text style={[styles.blockedSubtext, { color: '#d32f2f' }]}>
                        تم الحظر في: {new Intl.DateTimeFormat("ar-SA-u-nu-latn", { dateStyle: "medium", timeStyle: "short" }).format(new Date(client.blockedAt))}
                      </Text>
                    )}
                  </View>
                </View>
                <TouchableOpacity
                  style={[styles.blockButton, { backgroundColor: '#4caf50' }]}
                  onPress={() => {
                    Alert.alert(
                      "إلغاء الحظر",
                      `هل أنتِ متأكدة من إلغاء حظر ${client.name}؟\n\nستتمكن العميلة من حجز مواعيد مرة أخرى.`,
                      [
                        { text: "إلغاء", style: "cancel" },
                        {
                          text: "إلغاء الحظر",
                          style: "destructive",
                          onPress: () => {
                            onUpdate({
                              ...client,
                              isBlocked: false,
                              blockedBy: null,
                              blockedAt: null,
                            });
                          },
                        },
                      ]
                    );
                  }}
                >
                  <Ionicons name="checkmark-circle" size={20} color="#fff" />
                  <Text style={styles.blockButtonText}>إلغاء الحظر</Text>
                </TouchableOpacity>
              </>
            ) : (
              <TouchableOpacity
                style={[styles.blockButton, { backgroundColor: '#f44336' }]}
                onPress={() => {
                  Alert.alert(
                    "حظر العميلة",
                    `هل أنتِ متأكدة من حظر ${client.name}؟\n\nلن تتمكن العميلة من حجز أي مواعيد بعد الحظر.`,
                    [
                      { text: "إلغاء", style: "cancel" },
                      {
                        text: "حظر",
                        style: "destructive",
                        onPress: () => {
                          onUpdate({
                            ...client,
                            isBlocked: true,
                            blockedBy: user?.id || user?.employeeId || "system",
                            blockedAt: new Date().toISOString(),
                          });
                        },
                      },
                    ]
                  );
                }}
              >
                <Ionicons name="ban" size={20} color="#fff" />
                <Text style={styles.blockButtonText}>حظر العميلة</Text>
              </TouchableOpacity>
            )}
          </View>
        </ScrollView>
      </SafeAreaView>

      <VisitHistoryModal
        visible={visitHistoryOpen}
        client={client}
        onClose={() => setVisitHistoryOpen(false)}
        formatDateTime={formatDateTime}
      />
    </Modal>
  );
}

function formatVisitPrice(total?: number): string {
  if (!total || total <= 0) return "—";
  return formatSar(total);
}

function VisitHistoryModal({
  visible,
  client,
  onClose,
  formatDateTime,
}: {
  visible: boolean;
  client: ClientProfile | null;
  onClose: () => void;
  formatDateTime: (iso?: string | null) => string;
}) {
  if (!client) return null;

  const sortedVisits = [...client.visitHistory]
    .sort((a, b) => b.date.localeCompare(a.date));

  const handlePrint = async () => {
    if (sortedVisits.length === 0) {
      Alert.alert("لا توجد بيانات", "لا توجد زيارات لطباعتها.");
      return;
    }

    try {
      const html = buildVisitHistoryHtml(client, sortedVisits, formatDateTime);
      const { uri } = await Print.printToFileAsync({ html });
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(uri, {
          mimeType: "application/pdf",
          dialogTitle: "طباعة سجل الزيارات",
          UTI: "com.adobe.pdf",
        });
      } else {
        await Print.printAsync({ uri });
      }
    } catch (error) {
      console.error("print error", error);
      Alert.alert("خطأ", "تعذّر إنشاء ملف PDF. حاولي مرة أخرى.");
    }
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <SafeAreaView style={styles.modalOverlay}>
        <View style={styles.visitHistoryModalContent}>
          <View style={styles.visitHistoryHeader}>
            <Text style={styles.visitHistoryTitle}>سجل الزيارات</Text>
            <View style={styles.visitHistoryHeaderActions}>
              <TouchableOpacity onPress={handlePrint} style={styles.visitHistoryPrintBtn}>
                <Ionicons name="print-outline" size={20} color={ACCENT} />
              </TouchableOpacity>
              <TouchableOpacity onPress={onClose} style={styles.visitHistoryCloseBtn}>
                <Ionicons name="close" size={24} color="#333" />
              </TouchableOpacity>
            </View>
          </View>
          <View style={[styles.visitHistorySubtitleWrap, PHYSICAL_END_COLUMN]}>
            <Text style={styles.visitHistorySubtitle}>
              {sortedVisits.length} زيارة · {client.name}
            </Text>
          </View>
          
          <ScrollView style={styles.visitHistoryScroll} contentContainerStyle={{ paddingBottom: 20 }}>
            {sortedVisits.length === 0 ? (
              <View style={styles.visitHistoryEmpty}>
                <Ionicons name="calendar-outline" size={48} color="#ccc" />
                <Text style={styles.visitHistoryEmptyText}>لا توجد زيارات محفوظة</Text>
              </View>
            ) : (
              sortedVisits.map((visit) => (
                <View key={visit.id} style={styles.visitHistoryItem}>
                  <View style={[styles.visitCardRow, VISIT_CARD_LTR_ROW]}>
                    <Text style={styles.visitHistoryAmount}>{formatVisitPrice(visit.total)}</Text>
                    <View style={styles.visitCardTextColumn}>
                      <Text style={styles.visitHistoryService} numberOfLines={2}>
                        {visit.service}
                      </Text>
                      <Text style={styles.visitHistoryMetaLine} numberOfLines={2}>
                        {formatDateTime(visit.date)}
                        {visit.staff ? ` · ${visit.staff}` : ""}
                      </Text>
                    </View>
                  </View>
                </View>
              ))
            )}
          </ScrollView>
        </View>
      </SafeAreaView>
    </Modal>
  );
}

function buildVisitHistoryHtml(client: ClientProfile, visits: ClientVisit[], formatDateTime: (iso?: string | null) => string) {
  const escapeHtml = (value: string | number | null | undefined) => {
    if (value === null || value === undefined) return "";
    const str = String(value);
    return str
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  };

  const totalSpent = visits.reduce((sum, visit) => sum + (visit.total || 0), 0);
  const avgTicket = visits.length > 0 ? Math.round(totalSpent / visits.length) : 0;

  const rows = visits.map((visit, index) => {
    const visitDate = formatDateTime(visit.date);
    return `
      <tr>
        <td>${index + 1}</td>
        <td>${escapeHtml(visitDate)}</td>
        <td>${escapeHtml(visit.service)}</td>
        <td>${escapeHtml(visit.staff || "—")}</td>
        <td style="text-align: left;">${visit.total > 0 ? formatSarLtr(visit.total) : "—"}</td>
      </tr>
    `;
  }).join("");

  return `
    <!DOCTYPE html>
    <html lang="ar" dir="rtl">
      <head>
        <meta charset="utf-8" />
        <title>سجل زيارات ${escapeHtml(client.name)}</title>
        <style>
          @page { size: A4; margin: 18mm 16mm; }
          body {
            font-family: 'Noto Naskh Arabic', 'Tahoma', 'Arial', sans-serif;
            color: #222;
            background-color: #fff;
          }
          h1 {
            text-align: center;
            margin-bottom: 4px;
            font-size: 24px;
            color: #333333;
          }
          .client-info {
            text-align: center;
            margin-bottom: 16px;
            padding: 12px;
            background-color: rgba(152, 132, 180, 0.1);
            border-radius: 8px;
          }
          .client-name {
            font-size: 18px;
            font-weight: bold;
            color: #332569;
            margin-bottom: 4px;
          }
          .client-meta {
            font-size: 13px;
            color: #666;
          }
          .summary {
            margin-bottom: 18px;
            border: 1px solid #e5e5e5;
            border-radius: 12px;
            padding: 12px 16px;
            background-color: rgba(152, 132, 180, 0.1);
          }
          .summary-grid {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
            gap: 8px 12px;
            margin-top: 8px;
          }
          .summary-item {
            text-align: right;
            font-size: 13px;
            color: #333;
          }
          .summary-label {
            color: #666;
            font-size: 12px;
          }
          .meta {
            text-align: center;
            color: #555;
            font-size: 12px;
            margin-bottom: 16px;
          }
          table {
            width: 100%;
            border-collapse: collapse;
            direction: rtl;
            margin-top: 12px;
          }
          th, td {
            border: 1px solid #e5e5e5;
            padding: 10px 12px;
            font-size: 12px;
            text-align: right;
          }
          th {
            background-color: rgba(152, 132, 180, 0.5);
            color: #7a6a94;
            font-size: 13px;
            font-weight: bold;
          }
          tbody tr:nth-child(even) {
            background-color: #ffffff;
          }
          .amount {
            font-weight: bold;
            color: #9884b4;
          }
        </style>
      </head>
      <body>
        <h1>سجل الزيارات</h1>
        <div class="client-info">
          <div class="client-name">${escapeHtml(client.name)}</div>
          <div class="client-meta">
            ${client.phone ? `الجوال: ${escapeHtml(client.phone)}` : ""}
            ${client.email ? ` • البريد: ${escapeHtml(client.email)}` : ""}
          </div>
        </div>
        <div class="summary">
          <div style="font-weight: bold; margin-bottom: 8px; font-size: 14px;">ملخص سريع</div>
          <div class="summary-grid">
            <div class="summary-item">
              <span class="summary-label">عدد الزيارات:</span><br>
              <strong>${visits.length}</strong>
            </div>
            <div class="summary-item">
              <span class="summary-label">إجمالي الإنفاق:</span><br>
              <strong>${formatSarLtr(totalSpent)}</strong>
            </div>
            <div class="summary-item">
              <span class="summary-label">متوسط الفاتورة:</span><br>
              <strong>${avgTicket > 0 ? formatSarLtr(avgTicket) : "—"}</strong>
            </div>
          </div>
        </div>
        <div class="meta">تم التصدير في ${escapeHtml(new Date().toLocaleString("ar-SA-u-nu-latn"))}</div>
        <table>
          <thead>
            <tr>
              <th>#</th>
              <th>التاريخ والوقت</th>
              <th>الخدمة</th>
              <th>الخبيرة</th>
              <th>المبلغ</th>
            </tr>
          </thead>
          <tbody>
            ${rows}
          </tbody>
        </table>
      </body>
    </html>
  `;
}

function DetailRow({
  icon,
  label,
  value,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  value: string | React.ReactNode;
  onPress?: () => void;
}) {
  return (
    <Pressable
      style={[styles.detailRow, onPress && { backgroundColor: "rgba(152, 132, 180, 0.5)" }]}
      onPress={onPress}
      disabled={!onPress}
    >
      <Ionicons name={icon} size={18} color="#5b4ab6" />
      <View style={{ flex: 1 }}>
        <Text style={styles.detailLabel}>{label}</Text>
        {typeof value === 'string' ? <Text style={styles.detailValue}>{value}</Text> : value}
      </View>
      {onPress ? <Ionicons name="chevron-back" size={16} color="#5b4ab6" /> : null}
    </Pressable>
  );
}

function DetailField({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={styles.detailLabel}>{label}</Text>
      {children}
    </View>
  );
}

function AddClientModal({
  visible,
  onClose,
  onSubmit,
}: {
  visible: boolean;
  onClose: () => void;
  onSubmit: (draft: {
    name: string;
    phone: string;
    email?: string | null;
    city?: string | null;
    district?: string | null;
    tags: ClientTag[];
    note?: string;
    allergies: string[];
    preferences: string[];
    birthDate?: string | null;
  }) => void;
}) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [city, setCity] = useState("");
  const [district, setDistrict] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [note, setNote] = useState("");
  const [allergies, setAllergies] = useState("");
  const [preferences, setPreferences] = useState("");

  useEffect(() => {
    if (!visible) {
      setName("");
      setPhone("");
      setEmail("");
      setCity("");
      setDistrict("");
      setBirthDate("");
    }
  }, [visible]);

  const normalizeArabicDigits = normArDigits;

  const canSave = name.trim().length > 1 && phone.trim().length > 6;

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView style={{ flex: 1, backgroundColor: "#fff" }}>
        <View style={styles.addHeader}>
          <Pressable onPress={onClose} style={styles.closeBtn}>
            <Ionicons name="close" size={22} color="#333" />
          </Pressable>
          <Text style={styles.addTitle}>عميلة جديدة</Text>
        </View>
        <ScrollView contentContainerStyle={styles.addContent}>
          <View style={styles.addField}>
            <Text style={styles.addLabel}>الاسم</Text>
            <TextInput
              placeholder="الاسم الكامل"
              value={name}
              onChangeText={setName}
              style={styles.addInput}
              textAlign="right"
            />
          </View>
          <View style={styles.addField}>
            <Text style={styles.addLabel}>الجوال</Text>
            <TextInput
              placeholder="مثال: 9665XXXXXXXX"
              value={phone}
              onChangeText={(v) => setPhone(normalizeArabicDigits(v))}
              style={styles.addInput}
              keyboardType="phone-pad"
              textAlign="right"
            />
          </View>
          <View style={styles.addField}>
            <Text style={styles.addLabel}>البريد الإلكتروني (اختياري)</Text>
            <TextInput
              placeholder="example@email.com"
              value={email}
              onChangeText={setEmail}
              style={styles.addInput}
              keyboardType="email-address"
              textAlign="right"
            />
          </View>
          <View style={styles.addRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.addLabel}>المدينة</Text>
              <TextInput value={city} onChangeText={setCity} style={styles.addInput} textAlign="right" placeholder="مثال: الرياض" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.addLabel}>الحي</Text>
              <TextInput value={district} onChangeText={setDistrict} style={styles.addInput} textAlign="right" placeholder="مثال: الصحافة" />
            </View>
          </View>
          <View style={styles.addField}>
            <Text style={styles.addLabel}>تاريخ الميلاد</Text>
            <TextInput
              placeholder="YYYY-MM-DD"
              value={birthDate}
              onChangeText={(v) => setBirthDate(normalizeArabicDigits(v))}
              style={styles.addInput}
              textAlign="right"
            />
          </View>
          <View style={styles.addField}>
            <Text style={styles.addLabel}>الحساسية (سطر لكل بند)</Text>
            <TextInput
              placeholder="مثال: PPD"
              value={allergies}
              onChangeText={setAllergies}
              style={[styles.addInput, { height: 80 }]}
              multiline
              textAlign="right"
            />
          </View>
          <View style={styles.addField}>
            <Text style={styles.addLabel}>التفضيلات (سطر لكل بند)</Text>
            <TextInput
              placeholder="مثال: موعد صباحي"
              value={preferences}
              onChangeText={setPreferences}
              style={[styles.addInput, { height: 80 }]}
              multiline
              textAlign="right"
            />
          </View>
          <View style={styles.addField}>
            <Text style={styles.addLabel}>ملاحظة داخلية</Text>
            <TextInput
              placeholder="ملاحظات الفريق أو الفورمولا"
              value={note}
              onChangeText={setNote}
              style={[styles.addInput, { height: 100 }]}
              multiline
              textAlign="right"
            />
          </View>
        </ScrollView>
        <View style={styles.addActions}>
          <Pressable
            style={[styles.btn, !canSave && { opacity: 0.4 }]}
            disabled={!canSave}
            onPress={() => {
              if (!canSave) return;
              onSubmit({
                name,
                phone,
                email: email.trim() ? email.trim() : null,
                city: city.trim() ? city.trim() : null,
                district: district.trim() ? district.trim() : null,
                tags: [],
                note: note.trim() || undefined,
                allergies: allergies
                  .split(/\n+/)
                  .map((line) => line.trim())
                  .filter(Boolean),
                preferences: preferences
                  .split(/\n+/)
                  .map((line) => line.trim())
                  .filter(Boolean),
                birthDate: birthDate.trim() || null,
              });
            }}
          >
            <Text style={styles.btnText}>حفظ</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  header: {
    paddingHorizontal: DesignSystem.spacing.base,
    paddingTop: DesignSystem.spacing.md,
    paddingBottom: DesignSystem.spacing.sm,
    backgroundColor: CLIENTS_SCREEN_BG,
  },
  searchContainer: {
    marginBottom: 0,
  },
  filterChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 18,
    borderWidth: 1,
  },
  filterChipActive: {
    backgroundColor: ACCENT,
    borderColor: ACCENT,
  },
  filterChipIdle: {
    backgroundColor: "#f3f3f8",
    borderColor: "#e5e5ef",
  },
  filterChipText: {
    fontFamily: "NotoNaskhArabic_600SemiBold",
    fontSize: 13,
  },
  filterChipTextActive: {
    color: "#fff",
  },
  filterChipTextIdle: {
    color: "#463a8d",
  },
  filterChipCount: {
    fontFamily: "NotoNaskhArabic_500Medium",
    fontSize: 12,
    color: "#2f2369",
  },
  emptyState: {
    paddingVertical: 80,
    alignItems: "center",
    gap: 12,
  },
  emptyText: {
    fontFamily: "NotoNaskhArabic_600SemiBold",
    fontSize: 16,
    color: "#555",
  },
  emptyHint: {
    fontFamily: "NotoNaskhArabic_400Regular",
    fontSize: 14,
    color: "#777",
  },
  cardContainer: {
    marginBottom: DesignSystem.spacing.md,
    borderWidth: 1,
    borderColor: DesignSystem.colors.borderLight,
    ...DesignSystem.shadows.card,
  },
  cardTopRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  cardPressable: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minWidth: 0,
    zIndex: 1,
  },
  cardAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
  },
  cardAvatarText: {
    fontFamily: "NotoNaskhArabic_700Bold",
    fontSize: 18,
  },
  cardMain: {
    flex: 1,
    minWidth: 0,
    gap: 4,
  },
  cardNameRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-start",
    gap: 8,
    width: "100%",
    flexWrap: "wrap",
  },
  cardName: {
    fontFamily: "NotoNaskhArabic_700Bold",
    fontSize: 16,
    color: DesignSystem.colors.textPrimary,
    flexShrink: 1,
    minWidth: 0,
    textAlign: "left",
    writingDirection: "rtl",
  },
  cardBadges: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    flexWrap: "wrap",
  },
  cardBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  cardBadgeVip: {
    backgroundColor: "#fff4e0",
  },
  cardBadgeLoyal: {
    backgroundColor: "#eaf7ec",
  },
  cardBadgeBlocked: {
    backgroundColor: "#fdecee",
  },
  cardBadgeText: {
    fontFamily: "NotoNaskhArabic_600SemiBold",
    fontSize: 11,
  },
  cardMetaRow: {
    width: "100%",
  },
  cardMeta: {
    fontFamily: "NotoNaskhArabic_500Medium",
    fontSize: 12,
    color: DesignSystem.colors.textSecondary,
    textAlign: "right",
    writingDirection: "rtl",
  },
  cardMetaMuted: {
    fontFamily: "NotoNaskhArabic_400Regular",
    fontSize: 12,
    color: DesignSystem.colors.textTertiary,
    textAlign: "right",
    writingDirection: "rtl",
  },
  cardStatsRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-start",
    flexWrap: "wrap",
    gap: 6,
    marginTop: 2,
    width: "100%",
  },
  cardStatText: {
    fontFamily: "NotoNaskhArabic_500Medium",
    fontSize: 12,
    color: "#7a6f96",
  },
  cardStatDot: {
    width: 3,
    height: 3,
    borderRadius: 2,
    backgroundColor: "#c9c0d8",
  },
  cardTagsRow: {
    flexDirection: "row",
    gap: 6,
    flexWrap: "wrap",
  },
  tagPill: {
    backgroundColor: "rgba(152, 132, 180, 0.5)",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  lifecyclePill: {
    backgroundColor: "#e8f4ff",
    borderWidth: 1,
    borderColor: "#b3d9ff",
  },
  tagPillText: {
    fontFamily: "NotoNaskhArabic_500Medium",
    fontSize: 12,
    color: "#5a43b8",
  },
  cardActions: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    flexShrink: 0,
    zIndex: 20,
    elevation: 20,
  },
  cardSideColumn: {
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    flexShrink: 0,
    zIndex: 20,
    elevation: 20,
  },
  actionBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FFFFFF",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: ACTION_ICON_NEUTRAL.border,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 3,
    elevation: 1,
  },
  detailHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 6,
  },
  closeBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#f2f0fb",
    alignItems: "center",
    justifyContent: "center",
  },
  detailTitle: {
    flex: 1,
    fontFamily: "NotoNaskhArabic_700Bold",
    fontSize: 20,
    color: "#333333",
  },
  editBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#f2f0fb",
    alignItems: "center",
    justifyContent: "center",
  },
  detailContent: {
    padding: 16,
    gap: 14,
  },
  detailCard: {
    backgroundColor: "#fff",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#f0eff7",
    padding: 16,
    gap: 12,
  },
  sectionTitle: {
    fontFamily: "NotoNaskhArabic_700Bold",
    fontSize: 16,
    color: "#332569",
  },
  detailRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  detailLabel: {
    fontFamily: "NotoNaskhArabic_600SemiBold",
    fontSize: 13,
    color: "#463a8d",
  },
  detailValue: {
    fontFamily: "NotoNaskhArabic_400Regular",
    fontSize: 13,
    color: "#333",
  },
  detailEmpty: {
    fontFamily: "NotoNaskhArabic_400Regular",
    fontSize: 13,
    color: "#777",
  },
  noteItem: {
    padding: 12,
    borderRadius: 12,
    backgroundColor: "rgba(152, 132, 180, 0.5)",
    gap: 6,
  },
  noteAuthor: {
    fontFamily: "NotoNaskhArabic_600SemiBold",
    fontSize: 13,
    color: "#2f2369",
  },
  noteDate: {
    fontFamily: "NotoNaskhArabic_400Regular",
    fontSize: 12,
    color: "#777",
  },
  noteContent: {
    fontFamily: "NotoNaskhArabic_400Regular",
    fontSize: 13,
    color: "#333",
    lineHeight: 20,
  },
  visitHistoryModalContent: {
    flex: 1,
    backgroundColor: "#fff",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    marginTop: 60,
  },
  visitHistoryHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#f0f0f0",
  },
  visitHistoryHeaderActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  visitHistoryPrintBtn: {
    padding: 6,
  },
  visitHistoryTitle: {
    fontFamily: "NotoNaskhArabic_700Bold",
    fontSize: 20,
    color: "#333333",
  },
  visitHistoryCloseBtn: {
    padding: 4,
  },
  visitHistorySubtitleWrap: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 8,
  },
  visitHistorySubtitle: {
    fontFamily: "NotoNaskhArabic_500Medium",
    fontSize: 14,
    color: "#666",
    textAlign: "right",
    writingDirection: "rtl",
  },
  visitHistoryScroll: {
    flex: 1,
  },
  visitHistoryEmpty: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 60,
  },
  visitHistoryEmptyText: {
    fontFamily: "NotoNaskhArabic_400Regular",
    fontSize: 14,
    color: "#999",
    marginTop: 12,
    textAlign: "center",
  },
  visitHistoryItem: {
    backgroundColor: "#fff",
    borderRadius: 14,
    padding: 12,
    marginHorizontal: 20,
    marginTop: 10,
    borderWidth: 1,
    borderColor: "#ece8ff",
  },
  visitCardRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
  },
  visitCardTextColumn: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  visitHistoryService: {
    fontFamily: "NotoNaskhArabic_600SemiBold",
    fontSize: 15,
    color: "#332569",
    textAlign: "right",
    writingDirection: "rtl",
  },
  visitHistoryAmount: {
    fontFamily: "NotoNaskhArabic_700Bold",
    fontSize: 14,
    color: ACCENT,
    minWidth: 68,
    textAlign: "left",
  },
  visitHistoryMetaLine: {
    fontFamily: "NotoNaskhArabic_400Regular",
    fontSize: 12,
    color: "#666",
    textAlign: "right",
    writingDirection: "rtl",
  },
  visitCount: {
    fontFamily: "NotoNaskhArabic_500Medium",
    fontSize: 13,
    color: "#5a43b8",
  },
  visitItemHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  visitItem: {
    borderWidth: 1,
    borderColor: "#ece8ff",
    borderRadius: 14,
    padding: 12,
    gap: 6,
  },
  visitService: {
    fontFamily: "NotoNaskhArabic_600SemiBold",
    fontSize: 14,
    color: "#332569",
    textAlign: "right",
  },
  visitAmount: {
    fontFamily: "NotoNaskhArabic_600SemiBold",
    fontSize: 13,
    color: "#2f2369",
  },
  visitMetaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  visitMeta: {
    fontFamily: "NotoNaskhArabic_400Regular",
    fontSize: 12,
    color: "#5b4ab6",
    textAlign: "right",
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
  },
  previewVisitsWrap: {
    marginTop: 12,
    gap: 6,
  },
  previewVisitItem: {
    gap: 2,
  },
  previewVisitPrice: {
    fontFamily: "NotoNaskhArabic_700Bold",
    fontSize: 12,
    color: ACCENT,
    minWidth: 56,
    textAlign: "left",
  },
  previewVisitService: {
    fontFamily: "NotoNaskhArabic_600SemiBold",
    fontSize: 13,
    color: "#332569",
    textAlign: "right",
    writingDirection: "rtl",
  },
  previewVisitMeta: {
    fontFamily: "NotoNaskhArabic_400Regular",
    fontSize: 12,
    color: "#5b4ab6",
    textAlign: "right",
    writingDirection: "rtl",
  },
  viewAllBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 12,
    paddingVertical: 10,
    paddingHorizontal: 15,
    backgroundColor: "rgba(152, 132, 180, 0.5)",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(152, 132, 180, 0.5)",
  },
  viewAllText: {
    fontFamily: "NotoNaskhArabic_600SemiBold",
    color: "#6b5a84",
    fontSize: 13,
    marginRight: 5,
  },
  previewHeader: {
    marginTop: 6,
    marginBottom: 4,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  previewTitle: {
    fontFamily: "NotoNaskhArabic_600SemiBold",
    fontSize: 14,
    color: "#31255f",
  },
  previewCount: {
    fontFamily: "NotoNaskhArabic_500Medium",
    fontSize: 12,
    color: "#5a43b8",
  },
  addHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 4,
  },
  addTitle: {
    flex: 1,
    fontFamily: "NotoNaskhArabic_700Bold",
    fontSize: 20,
    color: "#333333",
    textAlign: "right",
  },
  addContent: {
    padding: 16,
    gap: 16,
  },
  addField: {
    gap: 6,
  },
  addLabel: {
    fontFamily: "NotoNaskhArabic_600SemiBold",
    fontSize: 13,
    color: "#6b5a84",
    textAlign: "right",
  },
  addHint: {
    fontFamily: "NotoNaskhArabic_400Regular",
    fontSize: 12,
    color: "#6c62a8",
    textAlign: "right",
    marginBottom: 4,
  },
  currentTagPill: {
    alignSelf: "flex-end",
    backgroundColor: "rgba(152, 132, 180, 0.5)",
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: "rgba(152, 132, 180, 0.5)",
  },
  currentTagText: {
    fontFamily: "NotoNaskhArabic_500Medium",
    fontSize: 13,
    color: "#6b5a84",
  },
  addInput: {
    borderWidth: 1,
    borderColor: "rgba(152, 132, 180, 0.5)",
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontFamily: "NotoNaskhArabic_500Medium",
    fontSize: 14,
    backgroundColor: "#ffffff",
  },
  addRow: {
    flexDirection: "row",
    gap: 12,
  },
  addTagsWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  addActions: {
    flexDirection: "row",
    gap: 12,
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: "#efeafc",
    backgroundColor: "#fff",
  },
  btn: {
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 12,
    alignItems: "center",
    gap: 8,
    backgroundColor: ACCENT,
  },
  btnGhost: {
    borderWidth: 1,
    borderColor: ACCENT,
    backgroundColor: "#fff",
  },
  btnGhostText: {
    fontFamily: "NotoNaskhArabic_600SemiBold",
    color: ACCENT,
    fontSize: 14,
  },
  btnText: {
    fontFamily: "NotoNaskhArabic_600SemiBold",
    color: "#fff",
    fontSize: 14,
  },
  blockedBanner: {
    flexDirection: "row",
    alignItems: "center",
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 12,
  },
  blockedText: {
    fontFamily: "NotoNaskhArabic_600SemiBold",
    fontSize: 16,
    textAlign: "right",
  },
  blockedSubtext: {
    fontFamily: "NotoNaskhArabic_400Regular",
    fontSize: 12,
    marginTop: 4,
    textAlign: "right",
  },
  blockButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderRadius: 12,
    gap: 8,
  },
  blockButtonText: {
    fontFamily: "NotoNaskhArabic_600SemiBold",
    color: "#fff",
    fontSize: 16,
  },
});
