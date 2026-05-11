import React, { useCallback, useEffect, useMemo, useState } from "react";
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
import { router } from "expo-router";
import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import { Platform } from "react-native";
import { clientsApi } from "../../lib/clients/mock";
import { clientsFirebaseApi } from "../../lib/clients/firebase-clients-api";
import { providerFirebaseApi } from "../../lib/provider/firebase-provider-api";
import type { ClientProfile, ClientTag, ClientVisit, LifecycleStage, LoyaltyTag } from "../../lib/clients/types";
import { normalizeArabicDigits as normArDigits } from "../../lib/arabicDigits";
import { useAuth } from "../../context/AuthContext";
import { usePermissions } from "../../hooks/usePermissions";
import { Card, Input, AppHeader } from "../../components/ui";
import { collection, getDocs, query as firestoreQuery, where } from "firebase/firestore";
import { db } from "../../lib/firebase";
import { DesignSystem } from "../../utils/designSystem";

const ACCENT = DesignSystem.colors.primary;

export default function ClientsScreen() {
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
  const [selected, setSelected] = useState<ClientProfile | null>(null);
  const [editClient, setEditClient] = useState<ClientProfile | null>(null);
  const [stylistId, setStylistId] = useState<string | null>(null);

  // Helper: parse booking date/time into Date object
  const parseBookingDateTime = (date: string, time?: string | null): Date => {
    if (!date) {
      return new Date();
    }
    if (!time) {
      return new Date(`${date}T00:00:00`);
    }
    // Handle formats like "10:00 AM", "9 AM", "10:30 م"
    const parts = time.split(" ");
    const timePart = parts[0];
    const period = (parts[1] || "").toLowerCase();
    const [rawHour, rawMinute] = timePart.split(":");
    let hour = parseInt(rawHour || "0", 10);
    let minute = parseInt(rawMinute || "0", 10);

    const isPM = period === "pm" || period === "م";
    const isAM = period === "am" || period === "ص";

    if (isPM && hour < 12) {
      hour += 12;
    } else if (isAM && hour === 12) {
      hour = 0;
    }

    const hh = String(hour).padStart(2, "0");
    const mm = String(minute).padStart(2, "0");
    return new Date(`${date}T${hh}:${mm}:00`);
  };

  // Attach lastVisit & upcomingAppointment to clients based on bookings
  const attachAppointmentsToClients = useCallback(
    async (clients: ClientProfile[], stylistId: string): Promise<ClientProfile[]> => {
      try {
        if (!stylistId) {
          console.warn("⚠️ attachAppointmentsToClients(): missing stylistId, skipping");
          return clients;
        }
        
        // Collect userIds from clients (only for registered clients)
        const userIds = new Set<string>();
        clients.forEach((client) => {
          const userId = (client as any).userId as string | undefined | null;
          if (userId) {
            userIds.add(userId);
          }
        });

        console.log("📅 attachAppointmentsToClients():", {
          totalClients: clients.length,
          clientsWithUserId: userIds.size,
          stylistId,
          userIds: Array.from(userIds),
        });

        if (userIds.size === 0) {
          console.log("⚠️ attachAppointmentsToClients(): no clients with userId found, returning original clients");
          return clients;
        }

        console.log("📅 attachAppointmentsToClients(): loading bookings for stylistId (current salon):", stylistId);
        const bookingsRef = collection(db, "bookings");
        // IMPORTANT: Filter by stylistId so we only see bookings for THIS salon,
        // even إذا نفس العميلة حجزت في صالونات أخرى (stylistId مختلف).
        const q = firestoreQuery(bookingsRef, where("stylistId", "==", stylistId));
        const snapshot = await getDocs(q);

        const now = new Date();

        type BookingInfo = {
          id: string;
          userId: string;
          date: string;
          time?: string | null;
          serviceName?: string | null;
          staffName?: string | null;
          total?: number | null;
        };

        // Group bookings by userId
        const bookingsByUser = new Map<string, BookingInfo[]>();

        snapshot.forEach((docSnap) => {
          const data = docSnap.data() as any;
          const userId = data.userId as string | undefined;
          if (!userId || !userIds.has(userId)) {
            return;
          }
          const info: BookingInfo = {
            id: docSnap.id,
            userId,
            date: data.date,
            time: data.time || data.startTime || null,
            serviceName: data.serviceNameSnapshot || data.serviceName || null,
            staffName: data.providerName || null,
            total: typeof data.baseTotal === "number" ? data.baseTotal : null,
          };
          const arr = bookingsByUser.get(userId) || [];
          arr.push(info);
          bookingsByUser.set(userId, arr);
        });

        // For each user, compute lastVisit and upcomingAppointment
        // CRITICAL: Use Promise.all to ensure all async updates complete
        const { getClientId } = await import('../../lib/clients/phone-utils');
        const enhancedClients = await Promise.all(
          clients.map(async (client) => {
            const userId = (client as any).userId as string | undefined | null;
            if (!userId || !bookingsByUser.has(userId)) {
              return client;
            }

            const bookings = bookingsByUser.get(userId)!;
            let lastVisit: BookingInfo | null = null;
            let nextVisit: BookingInfo | null = null;

            bookings.forEach((b) => {
              const start = parseBookingDateTime(b.date, b.time);
              if (isNaN(start.getTime())) return;

              if (start < now) {
                // Past booking → candidate for lastVisit
                if (!lastVisit) {
                  lastVisit = b;
                } else {
                  const lastStart = parseBookingDateTime(lastVisit.date, lastVisit.time);
                  if (start > lastStart) {
                    lastVisit = b;
                  }
                }
              } else {
                // Future booking → candidate for upcoming
                if (!nextVisit) {
                  nextVisit = b;
                } else {
                  const nextStart = parseBookingDateTime(nextVisit.date, nextVisit.time);
                  if (start < nextStart) {
                    nextVisit = b;
                  }
                }
              }
            });

            // Clone client and attach computed fields
            const updated: ClientProfile = { ...client };

            if (lastVisit) {
              updated.lastVisit = {
                id: lastVisit.id,
                service: lastVisit.serviceName || "موعد",
                staff: lastVisit.staffName || "",
                date: parseBookingDateTime(lastVisit.date, lastVisit.time).toISOString(),
                total: lastVisit.total ?? 0,
              };
            }

            if (nextVisit) {
              updated.upcomingAppointment = {
                id: nextVisit.id,
                service: nextVisit.serviceName || "موعد",
                staff: nextVisit.staffName || "",
                scheduledFor: parseBookingDateTime(nextVisit.date, nextVisit.time).toISOString(),
                status: "confirmed",
              };
            }

            // CRITICAL: Save lastVisit and upcomingAppointment to Firestore
            // This ensures the client document always has the latest appointment info
            // CRITICAL: Use getClientId to get the correct Firestore document ID
            if (lastVisit || nextVisit) {
              // Validate that we have the required data
              if (!client.phone) {
                console.warn(`⚠️ Cannot update client: missing phone number for client:`, {
                  clientId: client.id,
                  clientName: client.name,
                  userId,
                });
                return updated; // Return without updating Firestore
              }
              
              if (!stylistId) {
                console.warn(`⚠️ Cannot update client: missing stylistId`);
                return updated; // Return without updating Firestore
              }
              
              const { doc, updateDoc, Timestamp } = await import('firebase/firestore');
              const { db } = await import('../../lib/firebase');
              
              // CRITICAL: Use getClientId instead of client.id
              const clientId = getClientId(stylistId, client.phone);
              const clientRef = doc(db, 'clients', clientId);
              
              console.log(`🔄 Updating client in Firestore:`, {
                clientId,
                clientPhone: client.phone,
                stylistId,
                hasLastVisit: !!lastVisit,
                hasNextVisit: !!nextVisit,
                userId,
                clientName: client.name,
              });
              
              const updateData: any = {};
              
              if (lastVisit) {
                updateData.lastVisit = {
                  id: lastVisit.id,
                  service: lastVisit.serviceName || "موعد",
                  staff: lastVisit.staffName || "",
                  date: Timestamp.fromDate(parseBookingDateTime(lastVisit.date, lastVisit.time)),
                  total: lastVisit.total ?? 0,
                };
                console.log(`💾 Saving lastVisit for client ${clientId}:`, updateData.lastVisit);
              }
              
              if (nextVisit) {
                updateData.upcomingAppointment = {
                  id: nextVisit.id,
                  service: nextVisit.serviceName || "موعد",
                  staff: nextVisit.staffName || "",
                  scheduledFor: Timestamp.fromDate(parseBookingDateTime(nextVisit.date, nextVisit.time)),
                  status: "confirmed",
                };
                console.log(`💾 Saving upcomingAppointment for client ${clientId}:`, updateData.upcomingAppointment);
              }
              
              // Update totalVisits and totalMoneySpent if we have visit history
              // CRITICAL: Only count PAST bookings (before current time)
              const pastBookings = bookings.filter(b => {
                const bDate = parseBookingDateTime(b.date, b.time);
                const isPast = !isNaN(bDate.getTime()) && bDate < now;
                
                // Debug log for each booking
                console.log(`  📅 Booking ${b.id}:`, {
                  date: b.date,
                  time: b.time,
                  parsedDate: bDate.toISOString(),
                  currentTime: now.toISOString(),
                  isPast: isPast,
                  baseTotal: b.total,
                });
                
                return isPast;
              });
              
              const futureBookings = bookings.filter(b => {
                const bDate = parseBookingDateTime(b.date, b.time);
                return !isNaN(bDate.getTime()) && bDate >= now;
              });
              
              console.log(`📊 Booking Summary for client ${clientId}:`, {
                totalBookings: bookings.length,
                pastBookings: pastBookings.length,
                futureBookings: futureBookings.length,
                currentTime: now.toISOString(),
              });
              
              if (pastBookings.length > 0) {
                updateData.totalVisits = pastBookings.length;
                updateData.totalMoneySpent = pastBookings.reduce((sum, b) => sum + (b.total ?? 0), 0);
                
                if (updateData.totalVisits > 0) {
                  updateData.averageTicket = updateData.totalMoneySpent / updateData.totalVisits;
                }
                
                console.log(`💾 Updating stats for client ${clientId}:`, {
                  totalVisits: updateData.totalVisits,
                  totalMoneySpent: updateData.totalMoneySpent,
                  averageTicket: updateData.averageTicket,
                  breakdown: pastBookings.map(b => ({
                    id: b.id,
                    date: b.date,
                    time: b.time,
                    total: b.total ?? 0,
                  })),
                });
              } else {
                console.log(`⚠️ No past bookings found for client ${clientId} - stats will remain 0`);
              }
              
              // Update visitHistory array
              const visitHistoryArray = pastBookings
                .sort((a, b) => {
                  const aDate = parseBookingDateTime(a.date, a.time);
                  const bDate = parseBookingDateTime(b.date, b.time);
                  return bDate.getTime() - aDate.getTime(); // Most recent first
                })
                .map(b => ({
                  id: b.id,
                  service: b.serviceName || "موعد",
                  staff: b.staffName || "",
                  date: Timestamp.fromDate(parseBookingDateTime(b.date, b.time)),
                  total: b.total ?? 0,
                }));
              
              if (visitHistoryArray.length > 0) {
                updateData.visitHistory = visitHistoryArray;
                console.log(`💾 Updating visitHistory for client ${clientId}:`, visitHistoryArray.length, 'visits');
              }
              
              updateData.updatedAt = Timestamp.now();
              
              try {
                await updateDoc(clientRef, updateData);
                console.log(`✅ Successfully updated client ${clientId} in Firestore with appointment data`);
              } catch (updateError) {
                console.error(`❌ Failed to update client ${clientId} in Firestore:`, updateError);
                // Log more details about the error
                if (updateError instanceof Error) {
                  console.error(`   Error message: ${updateError.message}`);
                  console.error(`   Error stack: ${updateError.stack}`);
                }
              }
            }

            return updated;
          })
        );

        console.log("✅ attachAppointmentsToClients(): enhanced clients with visits/appointments and saved to Firestore");
        return enhancedClients;
      } catch (error) {
        console.warn("⚠️ attachAppointmentsToClients(): failed, returning original clients", error);
        return clients;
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
      const list = await clientsFirebaseApi.listClients(stylistId, { query });
      console.log('✅ Loaded clients (raw):', list.length, 'clients');
      console.log('📋 Client IDs:', list.map(c => c.id));

      // Attach lastVisit & upcomingAppointment based on bookings
      const enhanced = await attachAppointmentsToClients(list, stylistId);
      console.log('✅ Clients after attaching appointments:', enhanced.length);
      setClients(enhanced);
    } catch (error) {
      console.error('❌ Error loading clients:', error);
      Alert.alert('خطأ', 'فشل في تحميل قائمة العملاء');
    } finally {
      setLoading(false);
    }
  }, [query, stylistId]);

  useEffect(() => {
    load();
  }, [load]);

  const handleCall = (phone: string) => {
    Linking.openURL(`tel:${phone}`).catch(() => {});
  };

  const handleWhatsapp = (phone: string) => {
    const normalized = phone.replace(/[^0-9+]/g, "");
    const url = `https://wa.me/${normalized.replace(/^\+/, "")}`;
    Linking.openURL(url).catch(() => {});
  };

  const formatDateTime = (iso?: string | null) => {
    if (!iso) return "—";
    try {
      const date = new Date(iso);
      return new Intl.DateTimeFormat("ar-SA", {
        dateStyle: "full",
        timeStyle: "short",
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
    <SafeAreaView style={{ flex: 1, backgroundColor: DesignSystem.colors.background }} edges={['left', 'right']}>
      <AppHeader />
      <View style={styles.header}>
        <View style={styles.headerRow}>
          <Text style={styles.title}>العميلات</Text>
        </View>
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
        contentContainerStyle={{ padding: DesignSystem.spacing.base, paddingBottom: 120 }}
        refreshing={loading}
        onRefresh={load}
        ListEmptyComponent={!loading ? (
          <View style={styles.emptyState}>
            <Ionicons name="people-outline" size={36} color={DesignSystem.colors.textTertiary} />
            <Text style={styles.emptyText}>لا يوجد عميلات بعد</Text>
            <Text style={styles.emptyHint}>أضفي أول عميلة أو قومي باستيراد بياناتك.</Text>
          </View>
        ) : (
          <ActivityIndicator style={{ marginTop: 40 }} color={ACCENT} />
        )}
        renderItem={({ item }) => (
          <ClientCard
            client={item}
            onPress={() => {
              console.log('Opening client card for:', item.name);
              setSelected(item);
            }}
            onCall={() => handleCall(item.phone)}
            onWhatsapp={() => handleWhatsapp(item.phone)}
            onBook={() => router.push({ pathname: "/calendar", params: { clientId: item.id } })}
            formatDateTime={formatDateTime}
          />
        )}
      />

      <ClientDetailModal
        visible={!!selected}
        client={selected}
        onClose={() => { 
          setSelected(null);
        }}
        onCall={handleCall}
        onWhatsapp={handleWhatsapp}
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
  onPress,
  onCall,
  onWhatsapp,
  onBook,
  formatDateTime,
}: {
  client: ClientProfile;
  onPress: () => void;
  onCall: () => void;
  onWhatsapp: () => void;
  onBook: () => void;
  formatDateTime: (iso?: string | null) => string;
}) {
  return (
    <Card onPress={onPress} variant="elevated" style={styles.cardContainer}>
      <View style={styles.cardContent}>
        <View style={{ flex: 1, gap: DesignSystem.spacing.sm }}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
            <Text style={styles.cardName}>{client.name}</Text>
          </View>
          {client.isBlocked && (
            <View style={styles.cardTagsRow}>
              <View style={[styles.tagPill, { backgroundColor: '#ffebee', borderColor: '#f44336' }]}>
                <Ionicons name="ban" size={12} color="#f44336" style={{ marginLeft: 4 }} />
                <Text style={[styles.tagPillText, { color: '#f44336' }]}>محظورة</Text>
              </View>
            </View>
          )}
          <View style={styles.cardSection}>
            <Ionicons name="calendar-outline" size={16} color={DesignSystem.colors.textSecondary} />
            <Text style={styles.cardMeta}>
              آخر زيارة: {client.lastVisit ? formatDateTime(client.lastVisit.date) : "—"}
            </Text>
          </View>
          <View style={styles.cardSection}>
            <Ionicons name="time-outline" size={16} color={DesignSystem.colors.textSecondary} />
            <Text style={styles.cardMeta}>
              الموعد القادم: {client.upcomingAppointment ? formatDateTime(client.upcomingAppointment.scheduledFor) : "—"}
            </Text>
          </View>
          {/* Loyalty & Stats Section */}
          <View style={[styles.cardSection, { marginTop: 8, paddingTop: 8, borderTopWidth: 1, borderTopColor: 'rgba(152, 132, 180, 0.2)' }]}>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {client.tags?.includes('vip') && (
                <View style={[styles.tagPill, { backgroundColor: '#fff3e0', borderColor: '#ff9800' }]}>
                  <Ionicons name="star" size={12} color="#ff9800" style={{ marginLeft: 4 }} />
                  <Text style={[styles.tagPillText, { color: '#ff9800' }]}>VIP</Text>
                </View>
              )}
              {client.tags?.includes('loyal') && (
                <View style={[styles.tagPill, { backgroundColor: '#e8f5e9', borderColor: '#4caf50' }]}>
                  <Ionicons name="heart" size={12} color="#4caf50" style={{ marginLeft: 4 }} />
                  <Text style={[styles.tagPillText, { color: '#4caf50' }]}>عميلة مخلصة</Text>
                </View>
              )}
            </View>
          </View>
          <View style={[styles.cardSection, { flexDirection: 'row', justifyContent: 'space-between', gap: 12 }]}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <Ionicons name="people-outline" size={14} color={DesignSystem.colors.textSecondary} />
              <Text style={[styles.cardMeta, { fontSize: 12 }]}>
                {client.totalVisits || 0} زيارة
              </Text>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <Ionicons name="cash-outline" size={14} color={DesignSystem.colors.textSecondary} />
              <Text style={[styles.cardMeta, { fontSize: 12 }]}>
                {client.totalMoneySpent ? `${client.totalMoneySpent.toLocaleString('ar-SA')} ر.س` : '0 ر.س'}
              </Text>
            </View>
            {client.loyaltyPoints && client.loyaltyPoints > 0 && (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                <Ionicons name="diamond-outline" size={14} color={DesignSystem.colors.textSecondary} />
                <Text style={[styles.cardMeta, { fontSize: 12 }]}>
                  {client.loyaltyPoints} نقطة
                </Text>
              </View>
            )}
          </View>
        </View>
        <View style={styles.cardActions}>
          <ActionButton icon="call" label="اتصال" onPress={onCall} />
          <ActionButton icon="logo-whatsapp" label="واتساب" onPress={onWhatsapp} />
          <ActionButton icon="calendar" label="حجز" onPress={onBook} />
        </View>
      </View>
    </Card>
  );
}

function ActionButton({ icon, label, onPress }: { icon: keyof typeof Ionicons.glyphMap; label: string; onPress: () => void }) {
  return (
    <Pressable style={styles.actionBtn} onPress={onPress}>
      <Ionicons name={icon} size={16} color={ACCENT} />
      <Text style={styles.actionBtnText}>{label}</Text>
    </Pressable>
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
  onWhatsapp,
  formatDateTime,
  onUpdate,
}: {
  visible: boolean;
  client: ClientProfile | null;
  onClose: () => void;
  onCall: (phone: string) => void;
  onWhatsapp: (phone: string) => void;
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
                  icon="logo-whatsapp"
                  label="واتساب"
                  value="بدء محادثة"
                  onPress={() => onWhatsapp(client.phone)}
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
              value={client.upcomingAppointment ? `${formatDateTime(client.upcomingAppointment.scheduledFor)} · ${client.upcomingAppointment.service}` : "—"}
            />
            <DetailRow icon="people-outline" label="عدد الزيارات" value={String(client.totalVisits || 0)} />
            <DetailRow
              icon="cash-outline"
              label="إجمالي الإنفاق"
              value={client.totalMoneySpent ? `${client.totalMoneySpent.toLocaleString('ar-SA')} ر.س` : "0 ر.س"}
            />
            <DetailRow
              icon="diamond-outline"
              label="النقاط"
              value={`${client.loyaltyPoints ?? 0} نقطة`}
            />
            <DetailRow
              icon="stats-chart-outline"
              label="متوسط الفاتورة"
              value={client.averageTicket ? `${Math.round(client.averageTicket).toLocaleString('ar-SA')} ر.س` : "—"}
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
                      <Text style={styles.previewVisitService}>{visit.service}</Text>
                      <Text style={styles.previewVisitMeta}>{formatDateTime(visit.date)}</Text>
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
                    <DetailRow icon="wallet-outline" label="إجمالي الإنفاق" value={`${totalSpent.toLocaleString('en-US')} ر.س`} />
                    <DetailRow icon="cash-outline" label="متوسط الفاتورة" value={avgTicket > 0 ? `${avgTicket.toLocaleString('en-US')} ر.س` : "—"} />
                    {maxTicket > 0 && (
                      <DetailRow icon="trending-up-outline" label="أكبر فاتورة" value={`${maxTicket.toLocaleString('en-US')} ر.س`} />
                    )}
                    {minTicket > 0 && minTicket !== maxTicket && (
                      <DetailRow icon="trending-down-outline" label="أصغر فاتورة" value={`${minTicket.toLocaleString('en-US')} ر.س`} />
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
                    <Text style={styles.noteDate}>{new Intl.DateTimeFormat("ar-SA", { dateStyle: "medium", timeStyle: "short" }).format(new Date(note.createdAt))}</Text>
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
                        تم الحظر في: {new Intl.DateTimeFormat("ar-SA", { dateStyle: "medium", timeStyle: "short" }).format(new Date(client.blockedAt))}
                      </Text>
                    )}
                  </View>
                </View>
                <TouchableOpacity
                  style={[styles.blockButton, { backgroundColor: '#4caf50' }]}
                  onPress={() => {
                    Alert.alert(
                      "إلغاء الحظر",
                      `هل أنت متأكدة من إلغاء حظر ${client.name}؟\n\nستتمكن العميلة من حجز مواعيد مرة أخرى.`,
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
                    `هل أنت متأكدة من حظر ${client.name}؟\n\nلن تتمكن العميلة من حجز أي مواعيد بعد الحظر.`,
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
      Alert.alert("خطأ", "تعذّر إنشاء ملف PDF. حاول مرة أخرى.");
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
          <Text style={styles.visitHistorySubtitle}>{client.name} - {sortedVisits.length} زيارة</Text>
          
          <ScrollView style={styles.visitHistoryScroll} contentContainerStyle={{ paddingBottom: 20 }}>
            {sortedVisits.length === 0 ? (
              <View style={styles.visitHistoryEmpty}>
                <Ionicons name="calendar-outline" size={48} color="#ccc" />
                <Text style={styles.visitHistoryEmptyText}>لا توجد زيارات محفوظة</Text>
              </View>
            ) : (
              sortedVisits.map((visit) => (
                <View key={visit.id} style={styles.visitHistoryItem}>
                  <View style={styles.visitHistoryItemHeader}>
                    <Text style={styles.visitHistoryService}>{visit.service}</Text>
                    {visit.total > 0 && (
                      <Text style={styles.visitHistoryAmount}>{visit.total.toLocaleString('en-US')} ر.س</Text>
                    )}
                  </View>
                  <View style={styles.visitHistoryMetaRow}>
                    <View style={styles.visitHistoryMetaItem}>
                      <Ionicons name="calendar-outline" size={14} color="#666" />
                      <Text style={styles.visitHistoryMeta}>{formatDateTime(visit.date)}</Text>
                    </View>
                    {visit.staff && (
                      <View style={styles.visitHistoryMetaItem}>
                        <Ionicons name="person-outline" size={14} color="#666" />
                        <Text style={styles.visitHistoryMeta}>{visit.staff}</Text>
                      </View>
                    )}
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
        <td style="text-align: left;">${visit.total > 0 ? `${visit.total.toLocaleString('en-US')} ر.س` : "—"}</td>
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
            color: #241b49;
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
              <strong>${totalSpent.toLocaleString('en-US')} ر.س</strong>
            </div>
            <div class="summary-item">
              <span class="summary-label">متوسط الفاتورة:</span><br>
              <strong>${avgTicket > 0 ? `${avgTicket.toLocaleString('en-US')} ر.س` : "—"}</strong>
            </div>
          </div>
        </div>
        <div class="meta">تم التصدير في ${escapeHtml(new Date().toLocaleString("ar-SA"))}</div>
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

function DetailRow({ icon, label, value, onPress }: { icon: keyof typeof Ionicons.glyphMap; label: string; value: string; onPress?: () => void }) {
  return (
    <Pressable
      style={[styles.detailRow, onPress && { backgroundColor: "rgba(152, 132, 180, 0.5)" }]}
      onPress={onPress}
      disabled={!onPress}
    >
      <Ionicons name={icon} size={18} color="#5b4ab6" />
      <View style={{ flex: 1 }}>
        <Text style={styles.detailLabel}>{label}</Text>
        <Text style={styles.detailValue}>{value}</Text>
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
    backgroundColor: DesignSystem.colors.white,
    gap: DesignSystem.spacing.md,
  },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  title: {
    fontSize: DesignSystem.typography.fontSize['3xl'],
    fontFamily: DesignSystem.typography.fontFamily.bold,
    color: DesignSystem.colors.textPrimary,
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
  },
  cardContent: {
    flexDirection: "row",
    gap: DesignSystem.spacing.base,
    width: "100%",
  },
  cardName: {
    fontFamily: "NotoNaskhArabic_700Bold",
    fontSize: 18,
    color: "#1f153b",
  },
  loyaltyPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingTop: 2,
  },
  loyaltyText: {
    fontFamily: "NotoNaskhArabic_600SemiBold",
    color: "#4b3a0a",
    fontSize: 13,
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
  cardSection: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  cardMeta: {
    fontFamily: "NotoNaskhArabic_500Medium",
    fontSize: 13,
    color: "#666",
  },
  cardNote: {
    fontFamily: "NotoNaskhArabic_400Regular",
    fontSize: 13,
    color: "#444",
    lineHeight: 18,
  },
  cardActions: {
    justifyContent: "space-between",
    alignItems: "stretch",
    gap: DesignSystem.spacing.sm,
  },
  actionBtn: {
    borderWidth: 1,
    borderColor: DesignSystem.colors.borderMedium,
    backgroundColor: DesignSystem.colors.primaryLighter,
    paddingHorizontal: DesignSystem.spacing.md,
    paddingVertical: DesignSystem.spacing.sm,
    borderRadius: DesignSystem.borderRadius.md,
    alignItems: "center",
    gap: DesignSystem.spacing.sm,
    flexDirection: "row",
  },
  actionBtnText: {
    fontFamily: DesignSystem.typography.fontFamily.semiBold,
    color: DesignSystem.colors.primary,
    fontSize: DesignSystem.typography.fontSize.sm,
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
    color: "#241b49",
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
    color: "#241b49",
  },
  visitHistoryCloseBtn: {
    padding: 4,
  },
  visitHistorySubtitle: {
    fontFamily: "NotoNaskhArabic_500Medium",
    fontSize: 14,
    color: "#666",
    textAlign: "right",
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 8,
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
    padding: 16,
    marginHorizontal: 20,
    marginTop: 12,
    borderWidth: 1,
    borderColor: "#ece8ff",
  },
  visitHistoryItemHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  visitHistoryService: {
    fontFamily: "NotoNaskhArabic_600SemiBold",
    fontSize: 16,
    color: "#332569",
    textAlign: "right",
    flex: 1,
  },
  visitHistoryAmount: {
    fontFamily: "NotoNaskhArabic_700Bold",
    fontSize: 15,
    color: ACCENT,
    marginRight: 8,
  },
  visitHistoryMetaRow: {
    flexDirection: "row",
    gap: 16,
    flexWrap: "wrap",
  },
  visitHistoryMetaItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  visitHistoryMeta: {
    fontFamily: "NotoNaskhArabic_400Regular",
    fontSize: 13,
    color: "#666",
    textAlign: "right",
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
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  previewVisitService: {
    fontFamily: "NotoNaskhArabic_600SemiBold",
    fontSize: 13,
    color: "#332569",
    textAlign: "right",
  },
  previewVisitMeta: {
    fontFamily: "NotoNaskhArabic_400Regular",
    fontSize: 12,
    color: "#5b4ab6",
    textAlign: "right",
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
    color: "#241b49",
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
