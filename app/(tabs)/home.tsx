import React, { useEffect, useState, useCallback, useMemo, useRef } from "react";
import { LinearGradient } from 'expo-linear-gradient';
import { BlurView } from 'expo-blur';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  Pressable,
  Image,
  Dimensions,
  Modal,
  TextInput,
  Alert,
  ActivityIndicator,
  Platform,
  Linking,
  TouchableWithoutFeedback,
} from "react-native";
import { useFonts, NotoNaskhArabic_400Regular, NotoNaskhArabic_500Medium, NotoNaskhArabic_600SemiBold, NotoNaskhArabic_700Bold } from "@expo-google-fonts/noto-naskh-arabic";
import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect } from "expo-router";
import { WeeklyEarningsChart } from "../../components/home/WeeklyEarningsChart";
import { providerFirebaseApi as providerApi } from "../../lib/provider/firebase-provider-api";
import {
  getTodayEarnings,
  getWeeklyEarnings,
} from "../../lib/home/earnings-firebase";
import { updateBookingStatus } from "../../lib/calendar/firebase";
import { NotificationService } from "../../lib/services/NotificationService";
import { useBookings } from "../../lib/calendar/useBookings";
import { isPersonalEvent } from "../../lib/calendar/personalEvent";
import { getNextUpcomingBooking } from "../../lib/calendar/manualBookingHelpers";
import { isBookingStillActive } from "../../lib/calendar/bookingDateTime";
import { useTickingNowMs } from "../../hooks/useTickingNowMs";
import { FinalPriceModal } from "../../components/calendar/FinalPriceModal";
import { EventDetailsModal } from "../../components/calendar/EventDetailsModal";
import { TravelBookingApprovalModal } from "../../components/calendar/TravelBookingApprovalModal";
import { isTravelGhostBookingStatus } from "../../lib/booking/travelBookingPolicy";
import { shouldShowBookingOnCalendar } from "../../lib/calendar/cancelledBooking";
import { TodayAppointmentsCard } from "../../components/home/TodayAppointmentsCard";
import { NextAppointmentCard } from "../../components/home/NextAppointmentCard";
import type { ProviderProfile, ServiceWithDuration } from "../../lib/provider/types";
import type { CalendarEvent, Employee } from "../../types/calendar";
import { AppHeader, AnimatedCard, SarAmount } from "../../components/ui";
import { SafeAreaView } from "react-native-safe-area-context";
import { DesignSystem } from "../../utils/designSystem";
import { useAuth } from "../../context/AuthContext";
import { usePermissions } from "../../hooks/usePermissions";
import { stylistFirebaseService } from "../../lib/stylist/firebase-service";
import type { StylistTeamMember } from "../../lib/stylist/types";
import DateTimePicker from '@react-native-community/datetimepicker';
import { pickImage, uploadImage, validateImageSize, formatFileSize } from "../../lib/storage/image-upload";
import { doc, getDoc, updateDoc, collection, query, getDocs, orderBy } from "firebase/firestore";
import { db } from "../../lib/firebase";
import { getAllServices } from "../../lib/services/firebase-service";
import { OrderClientReviewModal } from '../../components/reviews/OrderClientReviewModal';
import { useProviderClientReviewPrompt } from '../../hooks/useProviderClientReviewPrompt';
import { useTabScreenBottomPadding } from '../../hooks/useTabScreenBottomPadding';
import { useEmployeeAccountModal } from '../../hooks/useEmployeeAccountModal';
import { EmployeeAccountModal } from '../../components/home/EmployeeAccountModal';
import { CustomTextInput } from "../../components/ui/CustomTextInput";
import { differenceInDays, startOfDay, format } from 'date-fns';
import { ar } from 'date-fns/locale';
import { getMinNoticeSummary, hasMinBookingNotice } from '../../lib/booking/bookingWindow';
import { toLocalISODate } from "../../lib/time";
import { expandOffPeriodsToDateSet } from "../../lib/calendar/offPeriodsHelpers";
import { openBookingChatFromEvent } from "../../lib/chat/providerBookingChatAccess";
import { resolveProviderLogoUrl } from "../../lib/provider/profileMedia";
import { BOOKING_CANCEL_FORBIDDEN_MESSAGE } from "../../lib/calendar/bookingStatusGuards";

const ACCENT = DesignSystem.colors.primary;

// Helper to get day name in Arabic
const getDayName = (dayKey: string): string => {
  const dayMap: { [key: string]: string } = {
    sunday: "الأحد",
    monday: "الإثنين",
    tuesday: "الثلاثاء",
    wednesday: "الأربعاء",
    thursday: "الخميس",
    friday: "الجمعة",
    saturday: "السبت",
  };
  return dayMap[dayKey.toLowerCase()] || dayKey;
};

// Helper to get time string
const getTimeString = (date: Date) => {
  const hours = date.getHours();
  const minutes = date.getMinutes();
  const period = hours >= 12 ? "م" : "ص";
  const displayHours = hours === 0 ? 12 : hours > 12 ? hours - 12 : hours;
  if (minutes === 0) {
    return `${displayHours} ${period}`;
  } else {
    return `${displayHours}:${minutes.toString().padStart(2, "0")} ${period}`;
  }
};

// Helper to get service name
const getServiceName = (type?: string) => {
  switch (type) {
    case "makeup":
      return "مكياج";
    case "hair":
      return "شعر";
    case "nails":
      return "أظافر";
    default:
      return "أخرى";
  }
};

const DATA_STALE_MS = 45_000;

export default function HomePage() {
  const tabBottomPadding = useTabScreenBottomPadding();
  const [fontsLoaded] = useFonts({
    NotoNaskhArabic_400Regular,
    NotoNaskhArabic_500Medium,
    NotoNaskhArabic_600SemiBold,
    NotoNaskhArabic_700Bold,
  });

  const [profile, setProfile] = useState<ProviderProfile | null>(null);
  const [employeeData, setEmployeeData] = useState<StylistTeamMember | null>(null);
  const [providerServices, setProviderServices] = useState<ServiceWithDuration[]>([]);
  const {
    todayEvents: todayAppointments,
    events: allBookings,
    salonEvents,
    loading: todayAppointmentsLoading,
  } = useBookings({ filterToday: false });
  const calendarTodayAppointments = useMemo(
    () =>
      todayAppointments.filter(
        (e) => !isPersonalEvent(e) && shouldShowBookingOnCalendar(e.bookingStatus)
      ),
    [todayAppointments]
  );
  const clientReview = useProviderClientReviewPrompt(salonEvents);
  const [todayEarnings, setTodayEarnings] = useState<{ today: number; yesterday: number } | null>(null);
  const [weeklyEarnings, setWeeklyEarnings] = useState<{ thisWeek: number[]; lastWeek: number[] } | null>(null);
  const [loading, setLoading] = useState(true);
  const lastDataLoadRef = useRef(0);
  const hasLoadedDataRef = useRef(false);
  const [showEmployeeAccountModal, setShowEmployeeAccountModal] = useState(false);
  const { firebaseUser, loading: authLoading, user } = useAuth();
  const { isEmployee, isAdmin, isExpert } = usePermissions();
  
  // Status modal state
  const [finalPriceModalVisible, setFinalPriceModalVisible] = useState(false);
  const [selectedEventForFinalPrice, setSelectedEventForFinalPrice] = useState<CalendarEvent | null>(null);
  const [returnToDetailsAfterPrice, setReturnToDetailsAfterPrice] = useState(false);
  const [eventDetailsVisible, setEventDetailsVisible] = useState(false);
  const [selectedEventForDetails, setSelectedEventForDetails] = useState<CalendarEvent | null>(null);
  const [travelApprovalVisible, setTravelApprovalVisible] = useState(false);
  const [selectedEventForTravel, setSelectedEventForTravel] = useState<CalendarEvent | null>(null);
  

  // Helper functions for formatting (similar to calendar)
  const formatTimeRange = (start: Date, end: Date) => {
    const startTime = getTimeString(start);
    const endTime = getTimeString(end);
    return `${startTime} - ${endTime}`;
  };

  const formatEventDate = (date: Date) => {
    const dayNames = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
    const monthNames = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
    const dayName = dayNames[date.getDay()];
    const day = date.getDate();
    const month = monthNames[date.getMonth()];
    return `${dayName} ${day} ${month}`;
  };

  // مواعيد اليوم يتم تحميلها الآن عبر useBookings أعلاه، فلا حاجة لاشتراك مباشر هنا

  const loadData = useCallback(async () => {
    // Don't load data if auth is still loading or user is not authenticated
    if (authLoading || !firebaseUser || !user) {
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      
      // If employee, load employee data instead of full profile
      if (isEmployee && user?.stylistId && user?.teamMemberId) {
        const [employee, services] = await Promise.all([
          stylistFirebaseService.getEmployeeTeamMemberData(
            user?.stylistId!,
            user?.teamMemberId!,
            firebaseUser?.uid
          ),
          getAllServices().catch(() => []),
        ]);
        setEmployeeData(employee);
        setProviderServices(
          services.map((service) => ({
            id: service.id,
            name: service.name,
            durationMinutes: service.duration ?? 60,
            group: service.group ?? null,
          }))
        );
        // Employees don't need earnings or weekly data
        setTodayEarnings(null);
        setWeeklyEarnings(null);
        // Appointments are loaded via real-time subscription in useEffect
      } else {
        // Admin/expert: load full profile
        const [profileData, earnings, weekly, services] = await Promise.all([
          providerApi.getProfile(),
          getTodayEarnings(),
          getWeeklyEarnings(),
          getAllServices().catch(() => []),
        ]);
        setProfile(profileData);
        setTodayEarnings(earnings);
        setWeeklyEarnings(weekly);
        setProviderServices(
          services.map((service) => ({
            id: service.id,
            name: service.name,
            durationMinutes: service.duration ?? 60,
            group: service.group ?? null,
          }))
        );

        // Appointments are loaded via real-time subscription in useEffect
      }
    } catch (error) {
      console.error("Error loading home data:", error);
    } finally {
      setLoading(false);
      hasLoadedDataRef.current = true;
    }
  }, [authLoading, firebaseUser, user, isEmployee]);

  useFocusEffect(
    useCallback(() => {
      const now = Date.now();
      if (
        hasLoadedDataRef.current &&
        now - lastDataLoadRef.current < DATA_STALE_MS
      ) {
        return;
      }
      lastDataLoadRef.current = now;
      loadData();
    }, [loadData])
  );

  // Note: Appointments are now loaded via real-time subscription in useEffect above
  // No need to reload on focus since subscription handles updates automatically

  // Employee modal logic extracted to custom hook
  const employeeModal = useEmployeeAccountModal({
    isEmployee: !!isEmployee,
    user,
    firebaseUser,
    employeeData,
    setEmployeeData,
  });

  const [showStatusTooltip, setShowStatusTooltip] = useState(false);

  const homeEmployees = useMemo((): Employee[] => {
    if (profile?.team?.length) {
      return profile.team.map((member) => {
        const name = member.name?.trim() || 'خبيرة';
        return {
          id: member.id,
          name,
          color: '#9884b4',
          initials:
            name
              .split(/\s+/)
              .map((part) => part[0])
              .join('')
              .slice(0, 2) || '•',
        };
      });
    }
    if (profile?.id) {
      const name = profile.name?.trim() || 'الصالون';
      return [
        {
          id: profile.id,
          name,
          color: '#9884b4',
          initials:
            name
              .split(/\s+/)
              .map((part) => part[0])
              .join('')
              .slice(0, 2) || '•',
        },
      ];
    }
    if (employeeData?.id) {
      const name = employeeData.name?.trim() || 'خبيرة';
      return [
        {
          id: employeeData.id,
          name,
          color: '#9884b4',
          initials:
            name
              .split(/\s+/)
              .map((part) => part[0])
              .join('')
              .slice(0, 2) || '•',
        },
      ];
    }
    return [];
  }, [profile, employeeData]);

  const handleOpenCalendar = useCallback(() => {
    router.push('/calendar');
  }, []);

  const closeEventDetailsModal = useCallback(() => {
    setEventDetailsVisible(false);
    setSelectedEventForDetails(null);
  }, []);

  const closeTravelApprovalModal = useCallback(() => {
    setTravelApprovalVisible(false);
    setSelectedEventForTravel(null);
  }, []);

  const handleOpenEventDetails = useCallback((event: CalendarEvent) => {
    if (isTravelGhostBookingStatus(event.bookingStatus)) {
      setSelectedEventForTravel(event);
      setTravelApprovalVisible(true);
      return;
    }
    setSelectedEventForDetails(event);
    setEventDetailsVisible(true);
  }, []);

  const resolvedDetailsEvent = useMemo(() => {
    if (!selectedEventForDetails) {
      return null;
    }
    const targetId = selectedEventForDetails.bookingDocumentId || selectedEventForDetails.id;
    return salonEvents.find((item) => (item.bookingDocumentId || item.id) === targetId) ?? selectedEventForDetails;
  }, [selectedEventForDetails, salonEvents]);

  const resolvedTravelEvent = useMemo(() => {
    if (!selectedEventForTravel) {
      return null;
    }
    const targetId = selectedEventForTravel.bookingDocumentId || selectedEventForTravel.id;
    return salonEvents.find((item) => (item.bookingDocumentId || item.id) === targetId) ?? selectedEventForTravel;
  }, [selectedEventForTravel, salonEvents]);

  const resolvedFinalPriceEvent = useMemo(() => {
    if (!selectedEventForFinalPrice) {
      return null;
    }
    const targetId = selectedEventForFinalPrice.bookingDocumentId || selectedEventForFinalPrice.id;
    return salonEvents.find((item) => (item.bookingDocumentId || item.id) === targetId) ?? selectedEventForFinalPrice;
  }, [selectedEventForFinalPrice, salonEvents]);

  const handleRequestFinalPriceFromDetails = useCallback((event: CalendarEvent) => {
    setEventDetailsVisible(false);
    setSelectedEventForFinalPrice(event);
    setReturnToDetailsAfterPrice(true);
    setFinalPriceModalVisible(true);
  }, []);

  const handleFinalPriceModalClose = useCallback(() => {
    setFinalPriceModalVisible(false);
    setSelectedEventForFinalPrice(null);
    if (returnToDetailsAfterPrice && selectedEventForDetails) {
      setReturnToDetailsAfterPrice(false);
      setEventDetailsVisible(true);
    }
  }, [returnToDetailsAfterPrice, selectedEventForDetails]);

  const handleFinalPriceSaved = useCallback(() => {
    setFinalPriceModalVisible(false);
    setSelectedEventForFinalPrice(null);
    if (returnToDetailsAfterPrice && selectedEventForDetails) {
      setReturnToDetailsAfterPrice(false);
      setEventDetailsVisible(true);
    }
  }, [returnToDetailsAfterPrice, selectedEventForDetails]);

  const handleEventDetailsChatPress = useCallback(
    async (event: CalendarEvent) => {
      if (!event.bookingDocumentId || !event.clientId || !user?.stylistId) return;
      try {
        await openBookingChatFromEvent(router, event, user.stylistId);
      } catch (error) {
        console.error('open chat error:', error);
        Alert.alert('تعذر فتح المحادثة', 'حدث خطأ أثناء فتح المحادثة. حاولي مرة أخرى.');
      }
    },
    [user?.stylistId]
  );

  const handleEventDetailsDeletePress = useCallback(
    async (event: CalendarEvent) => {
      try {
        await NotificationService.getInstance().cancelReminder(event.id);
      } catch (error) {
        console.error('Failed to cancel appointment notification:', error);
      }
      const documentId = event.bookingDocumentId || event.id;
      if (!documentId) {
        Alert.alert('خطأ', 'لا يمكن حذف الموعد: معرف الحجز غير موجود');
        return;
      }
      try {
        await updateBookingStatus(documentId, 'cancelled_by_provider');
        closeEventDetailsModal();
      } catch (error: unknown) {
        const message =
          error instanceof Error && error.message === BOOKING_CANCEL_FORBIDDEN_MESSAGE
            ? BOOKING_CANCEL_FORBIDDEN_MESSAGE
            : 'فشل حذف الموعد';
        Alert.alert('غير متاح', message);
      }
    },
    [closeEventDetailsModal]
  );

  const nowMs = useTickingNowMs(15_000);
  const nextAppointmentCandidate =
    todayAppointmentsLoading || !Number.isFinite(nowMs)
      ? null
      : getNextUpcomingBooking(allBookings, new Date(nowMs));
  const nextAppointment =
    nextAppointmentCandidate &&
    isBookingStillActive(
      nextAppointmentCandidate.start,
      nextAppointmentCandidate.end,
      nowMs
    )
      ? nextAppointmentCandidate
      : null;

  const isTodayOff = useMemo(() => {
    const today = new Date();
    const dayNames = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
    const todayName = dayNames[today.getDay()];
    const todayYmd = toLocalISODate(today);

    if (isEmployee && employeeData) {
      if (employeeData.offPeriods) {
        const offSet = expandOffPeriodsToDateSet(employeeData.offPeriods as any);
        if (offSet.has(todayYmd)) return true;
      }
      if (employeeData.scheduleTemplate) {
        const daySchedule = employeeData.scheduleTemplate[todayName];
        if (!daySchedule || !daySchedule.available) return true;
      }
      return false;
    }

    if (profile) {
      if (profile.team) {
        const adminMember = profile.team.find(
          (m) => m.employeeRole === 'admin' || m.id === profile.id
        );
        if (adminMember) {
          if (adminMember.offPeriods) {
            const offSet = expandOffPeriodsToDateSet(adminMember.offPeriods as any);
            if (offSet.has(todayYmd)) return true;
          }
          if (adminMember.scheduleTemplate && Object.keys(adminMember.scheduleTemplate).length > 0) {
            const daySchedule = adminMember.scheduleTemplate[todayName];
            if (!daySchedule || daySchedule.available === false) {
              return true;
            }
            return false;
          }
        }
      }

      if (profile.workingHours && Object.keys(profile.workingHours).length > 0) {
        const todayHours = profile.workingHours[todayName];
        if (!todayHours || !todayHours.available) {
          return true;
        }
      }
    }

    return false;
  }, [isEmployee, employeeData, profile]);

  const bookingStatus = useMemo(() => {
    if (!isAdmin || !profile) return null;

    const minNoticeLine = hasMinBookingNotice(profile)
      ? `\nأقرب موعد للحجز: ${getMinNoticeSummary(profile)}.`
      : '';

    if (!profile.maxBookingPeriodType || profile.maxBookingPeriodType === 'months') {
      return {
        color: '#2e7d32',
        text: 'متاح للحجز',
        detail: profile.maxBookingPeriodType === 'months'
          ? `يتم تجديد فترة الحجز المتاحة للعميلات تلقائياً\n(مفتوح لمدة ${profile.maxBookingMonths} ${profile.maxBookingMonths === 1 ? 'شهر' : 'أشهر'}).${minNoticeLine}`
          : `التقويم مفتوح دائماً لاستقبال الحجوزات\n(يمكنكِ تقييد الفترة من إعدادات الحساب).${minNoticeLine}`,
      };
    }

    if (profile.maxBookingPeriodType === 'custom' && profile.maxBookingDate) {
      const maxDate = new Date(profile.maxBookingDate + 'T00:00:00');
      const diff = differenceInDays(maxDate, startOfDay(new Date()));

      if (diff < 0) {
        return {
          color: '#d32f2f',
          text: 'الحجز متوقف',
          detail: 'انتهت الفترة المتاحة للحجوزات!\nلن تتمكن العميلات من حجز مواعيد جديدة حتى تقومي بتمديد التاريخ من إدارة الحساب.',
        };
      }
      if (diff <= 7) {
        return {
          color: '#fbc02d',
          text: 'ينتهي قريباً',
          detail: `متبقي ${diff === 0 ? 'أقل من يوم' : `${diff} ${diff <= 2 ? 'يوم' : 'أيام'}`} لنهاية فترة الحجز.\nيرجى تمديدها من إدارة الحساب.`,
        };
      }
      return {
        color: '#2e7d32',
        text: 'متاح للحجز',
        detail: `التقويم مفتوح لاستقبال الحجوزات حتى تاريخ ${format(maxDate, 'd MMMM yyyy', { locale: ar })}.${minNoticeLine}`,
      };
    }
    return null;
  }, [isAdmin, profile]);

  if (!fontsLoaded || loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loading}>
          <Text style={styles.loadingText}>جاري التحميل...</Text>
        </View>
      </SafeAreaView>
    );
  }

  const earningsChange = todayEarnings
    ? todayEarnings.today - todayEarnings.yesterday
    : 0;
  const earningsPercent = todayEarnings && todayEarnings.yesterday > 0
    ? Math.round((earningsChange / todayEarnings.yesterday) * 100)
    : 0;
  const dayLabels = ["أحد", "اثن", "ثلث", "أرب", "خمس", "جمع", "سبت"];
  const thisWeekTotal = weeklyEarnings ? weeklyEarnings.thisWeek.reduce((a, b) => a + b, 0) : 0;
  const lastWeekTotal = weeklyEarnings ? weeklyEarnings.lastWeek.reduce((a, b) => a + b, 0) : 0;
  const weeklyDelta = thisWeekTotal - lastWeekTotal;
  const salonLogoUrl = resolveProviderLogoUrl(profile);

  // Show same dashboard for both admin and employee
  // Only difference: "Manage Account" button goes to different pages

  return (
    <SafeAreaView style={styles.container} edges={['left', 'right']}>

      <AppHeader />
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: tabBottomPadding }]}
        showsVerticalScrollIndicator={false}
      >
        {/* Header: Greeting + profile */}
        <View style={styles.header}>
          <View style={styles.greetingRow}>
            <Text style={styles.greeting}>
              {new Date().getHours() < 12 ? "صباح الخير" : "مساء الخير"}
            </Text>
          </View>

          <View style={styles.nameRow}>
            <Text style={styles.name} numberOfLines={2}>
              {profile?.name || user?.name || "مستخدم"}
            </Text>
            <View style={styles.profileImageContainer}>
              {salonLogoUrl ? (
                <Image source={{ uri: salonLogoUrl }} style={styles.profileImage} />
              ) : (
                <View style={styles.profileImagePlaceholder}>
                  <Ionicons name="storefront-outline" size={24} color={ACCENT} />
                </View>
              )}
              {bookingStatus ? (
                <TouchableOpacity
                  style={[
                    styles.statusBadge,
                    { backgroundColor: bookingStatus.color },
                  ]}
                  onPress={() => setShowStatusTooltip(true)}
                  activeOpacity={0.85}
                  accessibilityLabel="حالة الحجز"
                  hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                />
              ) : null}
            </View>
          </View>

          <Modal
            visible={showStatusTooltip}
            transparent
            animationType="fade"
            onRequestClose={() => setShowStatusTooltip(false)}
          >
            <TouchableOpacity
              style={{ flex: 1 }}
              activeOpacity={1}
              onPress={() => setShowStatusTooltip(false)}
            >
              <View style={styles.statusTooltip}>
                <View style={styles.statusTooltipArrow} />
                <View style={{ width: '100%' }}>
                  {bookingStatus?.detail?.split('\n').map((line, index) => (
                    <Text key={index} style={styles.statusTooltipText}>
                      {line}
                    </Text>
                  ))}
                </View>
              </View>
            </TouchableOpacity>
          </Modal>

          {/* Account Management Ribbon - Only for employees */}
          {isEmployee && (
            <AnimatedCard
              style={styles.completionBanner}
              onPress={async () => {
                // Reload employee data when opening modal
                if (isEmployee && user?.stylistId && user?.teamMemberId) {
                  try {
                    setLoading(true);
                    const employee = await stylistFirebaseService.getEmployeeTeamMemberData(
                      user.stylistId,
                      user.teamMemberId,
                      firebaseUser?.uid // Pass firebaseUid as fallback
                    );
                    setEmployeeData(employee);
                  } catch (error) {
                    console.error("Error loading employee data:", error);
                  } finally {
                    setLoading(false);
                  }
                }
                setShowEmployeeAccountModal(true);
              }}
            >
              <View style={styles.completionBannerContent}>
                <Ionicons name="person-outline" size={20} color="#6b5a84" />
                <View style={styles.completionBannerText}>
                  <Text style={styles.completionBannerTitle}>
                    إدارة الحساب
                  </Text>
                  <Text style={styles.completionBannerSubtitle}>
                    عدّل معلوماتك الشخصية وإعداداتك
                  </Text>
                </View>
              </View>
            </AnimatedCard>
          )}
        </View>

        <View style={styles.dashboard}>
          {nextAppointment ? (
            <NextAppointmentCard
              appointment={nextAppointment}
              onPress={handleOpenCalendar}
            />
          ) : null}

          <TodayAppointmentsCard
            appointments={calendarTodayAppointments}
            loading={todayAppointmentsLoading}
            isTodayOff={isTodayOff}
            isAdmin={isAdmin}
            onPressAppointment={handleOpenEventDetails}
            onViewAll={handleOpenCalendar}
          />

        {/* Weekly Earnings Chart */}
          {weeklyEarnings && (
            <View style={styles.card}>
              <View style={styles.cardHeader}>
                <Text style={styles.cardTitle}>إيرادات الأسبوع</Text>
              </View>
              <View style={styles.chartContainer}>
                <WeeklyEarningsChart
                  labels={dayLabels}
                  thisWeek={weeklyEarnings.thisWeek}
                  lastWeek={weeklyEarnings.lastWeek}
                  accentColor={ACCENT}
                />
              </View>
              <View style={styles.chartLegend}>
                <View style={styles.legendItem}>
                  <View style={[styles.legendDot, { backgroundColor: ACCENT }]} />
                  <Text style={styles.legendText}>هذا الأسبوع</Text>
                </View>
                <View style={styles.legendItem}>
                  <View style={[styles.legendDot, { backgroundColor: "rgba(152, 132, 180, 0.4)" }]} />
                  <Text style={styles.legendText}>الأسبوع السابق</Text>
                </View>
              </View>
              <View style={styles.weeklySummary}>
                <View style={styles.summaryItem}>
                  <Text style={styles.summaryLabel}>هذا الأسبوع</Text>
                  <Text style={styles.summaryValue}>
                  <SarAmount amount={thisWeekTotal} style={styles.summaryValue} />
                  </Text>
                </View>
                <View style={styles.summaryItem}>
                  <Text style={styles.summaryLabel}>الأسبوع السابق</Text>
                  <Text style={styles.summaryValue}>
                  <SarAmount amount={lastWeekTotal} style={styles.summaryValue} />
                  </Text>
                </View>
              </View>
            </View>
          )}
        </View>
      </ScrollView>

      {/* Employee Account Management Modal - Full Edit Modal */}
      {isEmployee && (
        <EmployeeAccountModal
          loading={loading}
          employeeData={employeeData}
          {...employeeModal}
        />
      )}

      <EventDetailsModal
        visible={eventDetailsVisible}
        onClose={closeEventDetailsModal}
        event={resolvedDetailsEvent}
        employees={homeEmployees}
        providerServices={providerServices}
        isAdmin={isAdmin}
        isExpert={isExpert}
        currentEmployeeId={user?.employeeId || user?.teamMemberId || undefined}
        formatEventDate={formatEventDate}
        formatTimeRange={formatTimeRange}
        onRequestFinalPrice={handleRequestFinalPriceFromDetails}
        onDeletePress={handleEventDetailsDeletePress}
      />

      <TravelBookingApprovalModal
        visible={travelApprovalVisible}
        event={resolvedTravelEvent}
        employees={homeEmployees}
        onClose={closeTravelApprovalModal}
        onOpenChat={(ev) => {
          void handleEventDetailsChatPress(ev);
        }}
        formatEventDate={formatEventDate}
        formatTimeRange={formatTimeRange}
      />

      <FinalPriceModal
        visible={finalPriceModalVisible}
        event={resolvedFinalPriceEvent}
        onClose={handleFinalPriceModalClose}
        onSaved={handleFinalPriceSaved}
        formatEventDate={formatEventDate}
        formatTimeRange={formatTimeRange}
      />

      <OrderClientReviewModal
        visible={clientReview.modalVisible}
        clientName={clientReview.prompt?.clientName}
        clientId={clientReview.prompt?.clientUserId}
        clientAvatarUrl={clientReview.prompt?.clientAvatarUrl}
        clientAvatarColorIndex={clientReview.prompt?.clientAvatarColorIndex}
        submitting={clientReview.submitting}
        onClose={clientReview.dismiss}
        onLater={clientReview.dismiss}
        onSubmit={clientReview.submit}
      />
    </SafeAreaView>
  );
}

// Off Period Modal - Moved OUTSIDE component to ensure it appears on top of everything
export function OffPeriodModalWrapper({ 
  visible, 
  onClose, 
  ...props 
}: { 
  visible: boolean; 
  onClose: () => void;
  [key: string]: any;
}) {
  return (
    <Modal
      visible={visible}
      transparent={true}
      animationType="slide"
      onRequestClose={onClose}
      onShow={() => {}}
      onDismiss={() => {}}
      presentationStyle="overFullScreen"
      statusBarTranslucent={true}
    >
      {props.children}
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f2f2f7",
  },
  content: {
    padding: 16,
  },
  loading: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  loadingText: {
    fontFamily: "NotoNaskhArabic_500Medium",
    fontSize: 16,
    color: "#666",
  },
  header: {
    marginBottom: 16,
    alignItems: 'flex-start',
    width: '100%',
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    maxWidth: '100%',
    direction: 'ltr',
  },
  statusBadge: {
    position: 'absolute',
    bottom: -1,
    left: -1,
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 2.5,
    borderColor: '#ffffff',
  },
  statusTooltip: {
    position: 'absolute',
    top: 170,
    left: 20,
    backgroundColor: '#fff',
    padding: 12,
    borderRadius: 12,
    width: 240,
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 5 },
    elevation: 5,
  },
  statusTooltipArrow: {
    position: 'absolute',
    top: -8,
    left: 16,
    width: 0,
    height: 0,
    backgroundColor: 'transparent',
    borderStyle: 'solid',
    borderLeftWidth: 8,
    borderRightWidth: 8,
    borderBottomWidth: 8,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderBottomColor: '#fff',
  },
  statusTooltipText: {
    color: '#333333',
    fontSize: 12,
    fontFamily: 'NotoNaskhArabic_500Medium',
    textAlign: 'center',
    lineHeight: 20,
    width: '100%',
  },
  logoContainer: {
    alignItems: "center",
    marginBottom: 16,
  },
  headerTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 16,
  },
  greetingSection: {
    flex: 1,
  },
  greetingRow: {
    width: '100%',
    direction: 'ltr',
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginBottom: 4,
  },
  greeting: {
    fontFamily: "NotoNaskhArabic_400Regular",
    fontSize: 14,
    color: "#666",
    textAlign: 'right',
    writingDirection: 'rtl',
  },
  name: {
    flexShrink: 1,
    fontFamily: "NotoNaskhArabic_700Bold",
    fontSize: 24,
    color: "#333333",
    textAlign: 'right',
    writingDirection: 'rtl',
  },
  manageAccountButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 4,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: "rgba(152, 132, 180, 0.08)",
  },
  manageAccountText: {
    fontSize: 13,
    fontFamily: "NotoNaskhArabic_500Medium",
    color: ACCENT,
  },
  profileImageContainer: {
    position: 'relative',
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#ffffff',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 8,
    flexShrink: 0,
    overflow: 'visible',
  },
  profileImage: {
    width: 48,
    height: 48,
    borderRadius: 24,
  },
  profileImagePlaceholder: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: "rgba(152, 132, 180, 0.5)",
    justifyContent: "center",
    alignItems: "center",
  },
  quickStatsRow: {
    flexDirection: "row",
    gap: 12,
    marginBottom: 20,
    alignItems: "stretch",
  },
  quickStatCard: {
    flex: 1,
    flexDirection: "column",
    backgroundColor: "#ffffff",
    borderRadius: 16,
    padding: 16,
    shadowColor: "#000000", shadowOffset: { width: 0, height: 0 }, shadowOpacity: 0.08, shadowRadius: 6, elevation: 2,
  },
  quickStatInner: {
    width: "100%",
    flexDirection: "column",
    alignItems: "flex-start",
  },
  quickStatLabel: {
    fontFamily: "NotoNaskhArabic_500Medium",
    fontSize: 12,
    color: "#6b5a84",
    marginBottom: 6,
    writingDirection: "rtl",
    textAlign: "left",
    maxWidth: "100%",
  },
  quickStatValueWrap: {
    alignSelf: "flex-start",
    minHeight: 32,
    justifyContent: "center",
    overflow: "visible",
    maxWidth: "100%",
  },
  quickStatValue: {
    fontFamily: "NotoNaskhArabic_700Bold",
    fontSize: 22,
    color: "#333333",
    lineHeight: 30,
    writingDirection: "rtl",
    textAlign: "left",
  },
  quickStatTrendRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    direction: "ltr",
    gap: 4,
    minHeight: 32,
    alignSelf: "flex-end",
  },
  quickStatTrendValue: {
    fontFamily: "NotoNaskhArabic_700Bold",
    fontSize: 16,
    lineHeight: 22,
  },
  completionBanner: {
    backgroundColor: "#ffffff",
    borderRadius: 12,
    padding: 16,
    shadowColor: "#000000", shadowOffset: { width: 0, height: 0 }, shadowOpacity: 0.08, shadowRadius: 6, elevation: 2,
  },
  completionBannerContent: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  completionBannerText: {
    flex: 1,
  },
  completionBannerTitle: {
    fontFamily: "NotoNaskhArabic_600SemiBold",
    fontSize: 14,
    color: "#6b5a84",
    marginBottom: 2,
  },
  completionBannerSubtitle: {
    fontFamily: "NotoNaskhArabic_400Regular",
    fontSize: 12,
    color: "#6c62a8",
  },
  dashboard: {
    gap: 16,
    marginBottom: 16,
  },
  card: {
    backgroundColor: "#ffffff",
    borderRadius: 24,
    padding: 20,
    marginBottom: 24,
    shadowColor: "#000000", shadowOffset: { width: 0, height: 0 }, shadowOpacity: 0.08, shadowRadius: 6, elevation: 2,
  },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 20,
  },
  cardTitle: {
    fontFamily: "NotoNaskhArabic_700Bold",
    fontSize: 20,
    color: "#333333",
  },
  appointmentsList: {
    gap: 12,
    marginBottom: 12,
  },
  appointmentsLoadingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 32,
    gap: 12,
  },
  appointmentsLoadingText: {
    fontFamily: 'NotoNaskhArabic_400Regular',
    fontSize: 14,
    color: '#666',
  },
  appointmentItem: {
    flexDirection: "row",
    alignItems: "center",
    padding: 16,
    backgroundColor: "#ffffff",
    borderRadius: 12,
    shadowColor: "#000000", shadowOffset: { width: 0, height: 0 }, shadowOpacity: 0.08, shadowRadius: 6, elevation: 2,
  },
  appointmentTime: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginRight: 12,
  },
  appointmentTimeText: {
    fontFamily: "NotoNaskhArabic_600SemiBold",
    fontSize: 14,
    color: "#666",
  },
  appointmentDetails: {
    flex: 1,
  },
  appointmentClient: {
    fontFamily: "NotoNaskhArabic_600SemiBold",
    fontSize: 14,
    color: "#333333",
    marginBottom: 2,
  },
  appointmentService: {
    fontFamily: "NotoNaskhArabic_400Regular",
    fontSize: 12,
    color: "#666",
    marginBottom: 2,
  },
  appointmentEmployee: {
    fontFamily: "NotoNaskhArabic_400Regular",
    fontSize: 11,
    color: "#999",
  },
  appointmentActions: {
    flexDirection: "row",
    gap: 8,
  },
  actionBtn: {
    padding: 4,
  },
  viewAllBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 11,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#e6deef",
    backgroundColor: "#ffffff",
    marginTop: 8,
  },
  viewAllText: {
    fontFamily: "NotoNaskhArabic_600SemiBold",
    fontSize: 14,
    color: "#4f3b73",
    marginLeft: 4,
  },
  emptyText: {
    fontFamily: "NotoNaskhArabic_400Regular",
    fontSize: 14,
    color: "#999",
    textAlign: "center",
    paddingVertical: 20,
  },
  // Calendar-style appointment card styles
  appointmentItemHome: {
    backgroundColor: "#fff",
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "#e8e8e8",
    shadowColor: "#000",
    shadowOpacity: 0.05,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 4,
    elevation: 2,
  },
  appointmentHeaderHome: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 12,
  },
  appointmentTitleHome: {
    fontFamily: "NotoNaskhArabic_700Bold",
    fontSize: 16,
    color: "#333333",
    marginBottom: 4,
  },
  appointmentServiceNameHome: {
    fontFamily: "NotoNaskhArabic_400Regular",
    fontSize: 13,
    color: "#666",
  },
  appointmentServiceTypeBadgeHome: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    marginLeft: 8,
  },
  appointmentServiceTypeBadgeTextHome: {
    fontFamily: "NotoNaskhArabic_500Medium",
    fontSize: 11,
    color: "#fff",
  },
  appointmentStatusSectionHome: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: "#f0f0f0",
  },
  appointmentStatusLabelHome: {
    fontFamily: "NotoNaskhArabic_600SemiBold",
    fontSize: 13,
    color: "#666",
  },
  appointmentStatusBadgeLargeHome: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  appointmentStatusBadgeLargeTextHome: {
    fontFamily: "NotoNaskhArabic_600SemiBold",
    fontSize: 13,
    color: "#fff",
  },
  appointmentDetailsCompactHome: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 12,
  },
  appointmentDetailCompactItemHome: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  appointmentDetailCompactTextHome: {
    fontFamily: "NotoNaskhArabic_400Regular",
    fontSize: 12,
    color: "#666",
  },
  appointmentActionsCompactHome: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginLeft: "auto",
  },
  appointmentCallButtonCompactHome: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "#2196F3",
    justifyContent: "center",
    alignItems: "center",
  },
  appointmentMapsButtonCompactHome: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "#4CAF50",
    justifyContent: "center",
    alignItems: "center",
  },
  earningsChange: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  earningsChangeText: {
    fontFamily: "NotoNaskhArabic_600SemiBold",
    fontSize: 12,
  },
  earningsAmount: {
    fontFamily: "NotoNaskhArabic_700Bold",
    fontSize: 32,
    color: "#333333",
    marginBottom: 4,
  },
  earningsSubtext: {
    fontFamily: "NotoNaskhArabic_400Regular",
    fontSize: 12,
    color: "#666",
  },
  chartContainer: {
    alignItems: "center",
    marginVertical: 8,
  },
  chartLegend: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 20,
    marginTop: 12,
    marginBottom: 12,
  },
  legendItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  legendDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  legendText: {
    fontFamily: "NotoNaskhArabic_400Regular",
    fontSize: 12,
    color: "#666",
  },
  weeklySummary: {
    flexDirection: "row",
    justifyContent: "space-around",
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: "#f0f0f0",
  },
  summaryItem: {
    alignItems: "center",
  },
  summaryLabel: {
    fontFamily: "NotoNaskhArabic_400Regular",
    fontSize: 12,
    color: "#666",
    marginBottom: 4,
  },
  summaryValue: {
    fontFamily: "NotoNaskhArabic_700Bold",
    fontSize: 16,
    color: "#333333",
  },
  // Modal styles
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "flex-end",
  },
  modalContent: {
    backgroundColor: "#fff",
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: "90%",
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: "#f0f0f0",
  },
  modalTitle: {
    fontSize: 20,
    fontFamily: "NotoNaskhArabic_700Bold",
    color: "#333",
  },
  modalBody: {
    padding: 20,
  },
  modalSection: {
    marginBottom: 24,
  },
  modalSectionTitle: {
    fontSize: 18,
    fontFamily: "NotoNaskhArabic_600SemiBold",
    color: "#333",
    marginBottom: 12,
    textAlign: "left",
  },
  modalText: {
    fontSize: 16,
    fontFamily: "NotoNaskhArabic_400Regular",
    color: "#666",
    marginBottom: 8,
    textAlign: "left",
  },
  modalPhoto: {
    width: 100,
    height: 100,
    borderRadius: 50,
    marginTop: 12,
    alignSelf: "flex-end",
  },
  modalLoading: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 40,
  },
  // Employee profile styles
  profileField: {
    marginBottom: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#f0f0f0",
  },
  profileLabel: {
    fontFamily: "NotoNaskhArabic_600SemiBold",
    fontSize: 14,
    color: "#6b5a84",
    marginBottom: 8,
    textAlign: "left",
  },
  profileValue: {
    fontFamily: "NotoNaskhArabic_500Medium",
    fontSize: 16,
    color: "#333333",
    textAlign: "left",
  },
  workingHoursContainer: {
    gap: 12,
  },
  workingHourRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 8,
  },
  workingHourDay: {
    fontFamily: "NotoNaskhArabic_500Medium",
    fontSize: 14,
    color: "#666",
  },
  workingHourTime: {
    fontFamily: "NotoNaskhArabic_500Medium",
    fontSize: 14,
    color: "#333333",
  },
  serviceTagsContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 8,
  },
  serviceTag: {
    backgroundColor: "#f6f5fb",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: ACCENT,
  },
  serviceTagText: {
    fontFamily: "NotoNaskhArabic_500Medium",
    fontSize: 12,
    color: ACCENT,
  },
  // Employee edit modal styles
  employeeField: {
    marginBottom: 20,
  },
  employeeLabel: {
    fontFamily: "NotoNaskhArabic_600SemiBold",
    fontSize: 16,
    color: "#333",
    marginBottom: 8,
    textAlign: "left",
  },
  employeeInput: {
    borderWidth: 1,
    borderColor: "#e0e0e0",
    borderRadius: 12,
    padding: 14,
    fontSize: 16,
    fontFamily: "NotoNaskhArabic_400Regular",
    backgroundColor: "#fff",
    textAlign: "left",
  },
  employeeHint: {
    fontFamily: "NotoNaskhArabic_400Regular",
    fontSize: 12,
    color: "#999",
    marginTop: 6,
    textAlign: "left",
  },
  accountTypeContainer: {
    backgroundColor: "#ffffff",
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: "#e8e8e8",
  },
  accountTypeLabel: {
    fontFamily: "NotoNaskhArabic_600SemiBold",
    fontSize: 16,
    color: "#333",
    marginBottom: 8,
    textAlign: "left",
  },
  accountTypeDescription: {
    fontFamily: "NotoNaskhArabic_400Regular",
    fontSize: 13,
    color: "#666",
    textAlign: "left",
    lineHeight: 20,
  },
  imageUploadContainer: {
    marginTop: 8,
    gap: 12,
  },
  imagePreview: {
    position: "relative",
    width: "100%",
    height: 200,
    borderRadius: 12,
    overflow: "hidden",
    backgroundColor: "#f5f5f5",
    marginBottom: 8,
  },
  imagePreviewImage: {
    width: "100%",
    height: "100%",
    resizeMode: "cover",
  },
  imageRemoveBtn: {
    position: "absolute",
    top: 8,
    right: 8,
    backgroundColor: "rgba(255, 255, 255, 0.9)",
    borderRadius: 20,
    padding: 4,
  },
  imagePlaceholder: {
    width: "100%",
    height: 200,
    borderRadius: 12,
    backgroundColor: "#f5f5f5",
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 2,
    borderColor: "#e0e0e0",
    borderStyle: "dashed",
    marginBottom: 8,
  },
  imagePlaceholderText: {
    fontFamily: "NotoNaskhArabic_400Regular",
    fontSize: 14,
    color: "#999",
    marginTop: 8,
    textAlign: "center",
  },
  imageUploadBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 12,
    paddingHorizontal: 20,
    backgroundColor: ACCENT,
    borderRadius: 10,
    alignSelf: "flex-start",
  },
  imageUploadBtnDisabled: {
    opacity: 0.6,
  },
  imageUploadBtnText: {
    fontFamily: "NotoNaskhArabic_600SemiBold",
    fontSize: 14,
    color: "#fff",
  },
  applyToAllRow: {
    marginBottom: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#e0e0e0",
  },
  checkboxContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: "#ccc",
    backgroundColor: "#fff",
    justifyContent: "center",
    alignItems: "center",
  },
  checkboxChecked: {
    backgroundColor: ACCENT,
    borderColor: ACCENT,
  },
  checkboxLabel: {
    fontFamily: "NotoNaskhArabic_500Medium",
    fontSize: 15,
    color: "#333",
    textAlign: "left",
  },
  scheduleDayRow: {
    flexDirection: "column",
    marginBottom: 20,
    paddingBottom: 20,
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#f0f0f0",
  },
  scheduleDayHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  scheduleDayLabel: {
    fontFamily: "NotoNaskhArabic_600SemiBold",
    fontSize: 16,
    color: "#333",
    textAlign: "left",
  },
  dayToggleContainer: {
    marginLeft: 16,
  },
  dayToggle: {
    width: 50,
    height: 28,
    borderRadius: 14,
    backgroundColor: "#ddd",
    justifyContent: "center",
    paddingHorizontal: 2,
    borderWidth: 1,
    borderColor: "#ccc",
  },
  dayToggleActive: {
    backgroundColor: ACCENT,
    borderColor: ACCENT,
  },
  dayToggleCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: "#fff",
    alignSelf: "flex-start",
    shadowColor: "#000000", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.15, shadowRadius: 12, elevation: 8,
  },
  dayToggleCircleActive: {
    alignSelf: "flex-end",
  },
  scheduleTimeInputs: {
    flexDirection: "row",
    gap: 12,
    marginTop: 8,
    justifyContent: "flex-end",
  },
  scheduleTimeInput: {
    flex: 1,
  },
  scheduleTimeLabel: {
    fontFamily: "NotoNaskhArabic_500Medium",
    fontSize: 12,
    color: "#666",
    marginBottom: 6,
    textAlign: "left",
  },
  timeButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#f5f5f5",
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#e0e0e0",
    paddingHorizontal: 10,
    paddingVertical: 8,
    minHeight: 40,
  },
  timeButtonText: {
    fontFamily: "NotoNaskhArabic_500Medium",
    fontSize: 14,
    color: "#333",
  },
  offPeriodsHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
  },
  addOffPeriodIconBtn: {
    padding: 4,
  },
  emptyOffPeriods: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 40,
    gap: 8,
  },
  emptyOffPeriodsText: {
    fontFamily: "NotoNaskhArabic_400Regular",
    fontSize: 14,
    color: "#999",
    textAlign: "center",
  },
  offPeriodsList: {
    gap: 12,
  },
  offPeriodItem: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 16,
    backgroundColor: "#ffffff",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#e8e8e8",
  },
  offPeriodItemRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flex: 1,
  },
  offPeriodItemText: {
    fontFamily: "NotoNaskhArabic_500Medium",
    fontSize: 14,
    color: "#333",
    textAlign: "left",
  },
  offPeriodItemActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  offPeriodIconButton: {
    padding: 4,
  },
  saveEmployeeBtn: {
    backgroundColor: ACCENT,
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: "center",
    marginTop: 24,
    marginBottom: 24,
  },
  saveEmployeeBtnDisabled: {
    opacity: 0.6,
  },
  saveEmployeeBtnText: {
    fontFamily: "NotoNaskhArabic_600SemiBold",
    fontSize: 16,
    color: "#fff",
  },
  timePickerOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "center",
    alignItems: "center",
  },
  timePickerContent: {
    backgroundColor: "#fff",
    borderRadius: 20,
    padding: 24,
    width: "90%",
    maxWidth: 400,
  },
  timePickerHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 20,
  },
  timePickerTitle: {
    fontFamily: "NotoNaskhArabic_700Bold",
    fontSize: 18,
    color: "#333",
  },
  timePickerBody: {
    gap: 20,
  },
  timePickerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 20,
  },
  timePickerLabel: {
    fontFamily: "NotoNaskhArabic_600SemiBold",
    fontSize: 14,
    color: "#666",
    minWidth: 60,
  },
  timePickerScroll: {
    flexDirection: "row",
    gap: 8,
    flex: 1,
  },
  timePickerOption: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#e0e0e0",
    backgroundColor: "#fff",
  },
  timePickerOptionSelected: {
    backgroundColor: ACCENT,
    borderColor: ACCENT,
  },
  timePickerOptionText: {
    fontFamily: "NotoNaskhArabic_500Medium",
    fontSize: 14,
    color: "#333",
  },
  timePickerOptionTextSelected: {
    color: "#fff",
  },
  offPeriodModalOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "flex-end",
    zIndex: 9999,
    elevation: 9999, // For Android
  },
  offPeriodModalContent: {
    backgroundColor: "#fff",
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: "70%",
    paddingTop: 20,
  },
  offPeriodModalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 24,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#f0f0f0",
  },
  offPeriodModalTitle: {
    fontFamily: "NotoNaskhArabic_700Bold",
    fontSize: 20,
    color: "#333",
  },
  offPeriodModalBody: {
    paddingHorizontal: 24,
    paddingTop: 20,
  },
  offPeriodTypeSelector: {
    flexDirection: "row",
    gap: 12,
    marginBottom: 24,
  },
  offPeriodTypeButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#e0e0e0",
    backgroundColor: "#fff",
    alignItems: "center",
  },
  offPeriodTypeButtonSelected: {
    backgroundColor: ACCENT,
    borderColor: ACCENT,
  },
  offPeriodTypeButtonActive: {
    backgroundColor: "#fff",
    shadowColor: "#000000", shadowOffset: { width: 0, height: 0 }, shadowOpacity: 0.08, shadowRadius: 6, elevation: 2,
  },
  offPeriodTypeButtonText: {
    fontFamily: "NotoNaskhArabic_500Medium",
    fontSize: 14,
    color: "#333",
  },
  offPeriodTypeButtonTextSelected: {
    color: "#fff",
  },
  offPeriodTypeButtonTextActive: {
    color: "#333333",
  },
  field: {
    marginBottom: 20,
  },
  label: {
    fontFamily: "NotoNaskhArabic_600SemiBold",
    fontSize: 14,
    color: "#333",
    marginBottom: 8,
    textAlign: "left",
  },
  dateButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: '#e0e0e0',
    borderRadius: 12,
    padding: 14,
    backgroundColor: '#f9f9f9',
    gap: 12,
    width: '100%',
  },
  dateButtonText: {
    fontFamily: 'NotoNaskhArabic_400Regular',
    fontSize: 14,
    color: '#333',
    flex: 1,
    textAlign: 'left',
  },
  datePickerModalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "flex-end",
  },
  datePickerModalContent: {
    backgroundColor: "#fff",
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingBottom: 40,
  },
  datePickerModalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#e0e0e0",
  },
  datePickerModalTitle: {
    fontFamily: "NotoNaskhArabic_600SemiBold",
    fontSize: 18,
    color: "#333",
  },
  datePickerIOS: {
    width: "100%",
    height: 200,
  },
  modalActions: {
    flexDirection: "row",
    gap: 12,
    marginTop: 20,
  },
  cancelBtn: {
    flex: 1,
    backgroundColor: "#f5f5f5",
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: "center",
  },
  cancelBtnText: {
    fontFamily: "NotoNaskhArabic_600SemiBold",
    fontSize: 16,
    color: "#666",
  },
  saveBtn: {
    flex: 1,
    backgroundColor: ACCENT,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: "center",
    marginTop: 8,
    ...DesignSystem.shadows.purple,
  },
  saveBtnDisabled: {
    opacity: 0.6,
  },
  saveBtnText: {
    fontFamily: "NotoNaskhArabic_600SemiBold",
    fontSize: 16,
    color: "#fff",
  },
  offPeriodDateField: {
    marginBottom: 20,
  },
  offPeriodDateLabel: {
    fontFamily: "NotoNaskhArabic_600SemiBold",
    fontSize: 14,
    color: "#333",
    marginBottom: 8,
    textAlign: "left",
  },
  offPeriodDateButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderWidth: 1,
    borderColor: "#e0e0e0",
    borderRadius: 12,
    padding: 14,
    backgroundColor: "#f9f9f9",
    gap: 12,
    width: "100%",
  },
  offPeriodDateButtonText: {
    fontFamily: "NotoNaskhArabic_400Regular",
    fontSize: 14,
    color: "#333",
    flex: 1,
    textAlign: "left",
  },
  offPeriodModalActions: {
    flexDirection: "row",
    gap: 12,
    marginTop: 20,
    marginBottom: 24,
  },
  offPeriodModalCancelBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#ddd",
    alignItems: "center",
  },
  offPeriodModalCancelBtnText: {
    fontFamily: "NotoNaskhArabic_600SemiBold",
    fontSize: 16,
    color: "#666",
  },
  offPeriodModalSaveBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 8,
    backgroundColor: ACCENT,
    alignItems: "center",
  },
  offPeriodModalSaveBtnText: {
    fontFamily: "NotoNaskhArabic_600SemiBold",
    fontSize: 16,
    color: "#fff",
  },
  tagsContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    marginTop: 8,
    justifyContent: "flex-start",
    alignItems: "flex-start",
  },
  tagButton: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: ACCENT,
    backgroundColor: "#fff",
  },
  tagButtonSelected: {
    backgroundColor: ACCENT,
    borderColor: ACCENT,
  },
  tagButtonText: {
    fontFamily: "NotoNaskhArabic_500Medium",
    fontSize: 14,
    color: ACCENT,
  },
  tagButtonTextSelected: {
    color: "#fff",
  },
  // Status Modal Styles - Copied from calendar.tsx
  statusModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center', // Changed from 'flex-end' to 'center' to appear near button
    alignItems: 'center',
  },
  statusModalContent: {
    backgroundColor: '#fff',
    borderRadius: 20, // Changed from borderTopLeftRadius/borderTopRightRadius to full borderRadius
    width: '90%',
    maxHeight: '70%',
    paddingTop: 20,
    paddingBottom: 40,
    shadowColor: "#000000", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.15, shadowRadius: 12, elevation: 8 // For Android
  },
  statusModalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#e9ecef',
  },
  statusModalTitle: {
    fontSize: 20,
    fontFamily: 'NotoNaskhArabic_600SemiBold',
    color: '#333333',
  },
  statusModalList: {
    paddingHorizontal: 20,
    paddingTop: 8,
  },
  statusModalItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 16,
    paddingHorizontal: 16,
    borderRadius: 12,
    marginBottom: 8,
    backgroundColor: '#ffffff',
    gap: 12,
  },
  statusModalItemDisabled: {
    opacity: 0.5,
    backgroundColor: '#f0f0f0',
  },
  statusModalItemActive: {
    backgroundColor: 'rgba(152, 132, 180, 0.1)',
    borderWidth: 2,
    borderColor: '#9884b4',
  },
  statusModalItemText: {
    fontSize: 16,
    fontFamily: 'NotoNaskhArabic_500Medium',
    color: '#333',
    flex: 1,
    textAlign: 'right',
  },
  statusModalItemTextActive: {
    color: '#9884b4',
    fontFamily: 'NotoNaskhArabic_600SemiBold',
  },
  statusModalItemTextDisabled: {
    color: '#999',
  },
});
