import React, { useEffect, useState, useCallback } from "react";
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
import { BarChart } from "react-native-chart-kit";
import { providerFirebaseApi as providerApi } from "../../lib/provider/firebase-provider-api";
import { homeApi } from "../../lib/home/mock";
import { updateBookingStatus } from "../../lib/calendar/firebase";
import { useBookings } from "../../lib/calendar/useBookings";
import type { BookingStatus } from "../../types/calendar";
import { StatusModal } from "../../components/calendar/StatusModal";
import { AppointmentCard } from "../../components/calendar/AppointmentCard";
import type { ProviderProfile } from "../../lib/provider/types";
import type { CalendarEvent } from "../../types/calendar";
import { AppHeader } from "../../components/ui";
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

export default function HomePage() {
  const [fontsLoaded] = useFonts({
    NotoNaskhArabic_400Regular,
    NotoNaskhArabic_500Medium,
    NotoNaskhArabic_600SemiBold,
    NotoNaskhArabic_700Bold,
  });

  const [profile, setProfile] = useState<ProviderProfile | null>(null);
  const [employeeData, setEmployeeData] = useState<StylistTeamMember | null>(null);
  const { todayEvents: todayAppointments, loading: todayAppointmentsLoading } = useBookings({ filterToday: true });
  const [todayEarnings, setTodayEarnings] = useState<{ today: number; yesterday: number } | null>(null);
  const [weeklyEarnings, setWeeklyEarnings] = useState<{ thisWeek: number[]; lastWeek: number[] } | null>(null);
  const [loading, setLoading] = useState(true);
  const [showEmployeeAccountModal, setShowEmployeeAccountModal] = useState(false);
  
  // Employee edit modal state
  const [editingName, setEditingName] = useState("");
  const [editingRole, setEditingRole] = useState("");
  const [editingPhoto, setEditingPhoto] = useState<string | null>(null);
  const [editingServiceTags, setEditingServiceTags] = useState<string[]>([]);
  const [editingSchedule, setEditingSchedule] = useState<{ [day: string]: { start: string; end: string } }>({});
  const [editingOffPeriods, setEditingOffPeriods] = useState<Array<{ date: string } | { startDate: string; endDate: string }>>([]);
  const [enabledDays, setEnabledDays] = useState<Set<string>>(new Set());
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [savingEmployee, setSavingEmployee] = useState(false);
  const [availableServiceGroups, setAvailableServiceGroups] = useState<string[]>([]);
  
  // Apply to all checkbox state
  const [applyToAll, setApplyToAll] = useState(false);
  const [applyToAllStartTime, setApplyToAllStartTime] = useState({ hour: 9, minute: 0 });
  const [applyToAllEndTime, setApplyToAllEndTime] = useState({ hour: 18, minute: 0 });
  
  // Time picker state
  const [showTimePickerModal, setShowTimePickerModal] = useState(false);
  const [editingTime, setEditingTime] = useState<{ day: string; field: "start" | "end" } | null>(null);
  const [tempHour, setTempHour] = useState(9);
  const [tempMinute, setTempMinute] = useState(0);
  
  // Off period modal state
  const [showOffPeriodModal, setShowOffPeriodModal] = useState(false);
  
  // Debug: Log when showOffPeriodModal changes
  useEffect(() => {
    console.log("🔓 showOffPeriodModal state changed to:", showOffPeriodModal);
  }, [showOffPeriodModal]);
  const [editingOffPeriodIndex, setEditingOffPeriodIndex] = useState<number | null>(null);
  const [offPeriodType, setOffPeriodType] = useState<"single" | "range">("single");
  const [singleOffDate, setSingleOffDate] = useState<Date | null>(null);
  const [showSingleDatePicker, setShowSingleDatePicker] = useState(false);
  const [rangeStartDate, setRangeStartDate] = useState<Date | null>(null);
  const [rangeEndDate, setRangeEndDate] = useState<Date | null>(null);
  const [showRangeStartPicker, setShowRangeStartPicker] = useState(false);
  const [showRangeEndPicker, setShowRangeEndPicker] = useState(false);

  const { firebaseUser, loading: authLoading, user } = useAuth();
  const { isEmployee, isAdmin, isExpert } = usePermissions();
  
  // Status modal state
  const [statusModalVisible, setStatusModalVisible] = useState(false);
  const [selectedEventForStatus, setSelectedEventForStatus] = useState<CalendarEvent | null>(null);
  
  // Debug: Log when modal state changes
  useEffect(() => {
    if (statusModalVisible) {
      console.log('🟢 STATUS MODAL VISIBILITY CHANGED TO TRUE');
      console.log('🟢 selectedEventForStatus:', selectedEventForStatus ? {
        id: selectedEventForStatus.id,
        bookingStatus: selectedEventForStatus.bookingStatus,
        start: selectedEventForStatus.start,
      } : 'null');
    }
  }, [statusModalVisible, selectedEventForStatus]);
  useEffect(() => {
    console.log('🔵 Status modal state changed:', {
      visible: statusModalVisible,
      hasSelectedEvent: !!selectedEventForStatus,
      eventId: selectedEventForStatus?.id,
    });
    
    if (statusModalVisible && selectedEventForStatus) {
      const currentStatus = selectedEventForStatus.bookingStatus || 'confirmed';
      const now = new Date();
      const appointmentStart = new Date(selectedEventForStatus.start);
      const appointmentEnd = new Date(selectedEventForStatus.end);
      const today = new Date(now);
      today.setHours(0, 0, 0, 0);
      const appointmentDay = new Date(appointmentStart);
      appointmentDay.setHours(0, 0, 0, 0);
      const isPastDay = appointmentDay < today;
      const isFutureDay = appointmentDay > today;
      const isToday = !isPastDay && !isFutureDay;
      const isPastTime = appointmentEnd < now;
      
      console.log('🔵 Modal content calculations:', {
        eventId: selectedEventForStatus.id,
        currentStatus,
        isPastDay,
        isFutureDay,
        isToday,
        isPastTime,
        appointmentStart: appointmentStart.toISOString(),
        appointmentEnd: appointmentEnd.toISOString(),
      });
      
      // Calculate available statuses for debugging
      const availableStatuses = [
        { status: 'confirmed', enabled: currentStatus !== 'confirmed' && !isPastDay },
        { status: 'in_progress', enabled: currentStatus !== 'in_progress' && isToday && currentStatus !== 'completed' && currentStatus !== 'cancelled_by_provider' },
        { status: 'completed', enabled: currentStatus !== 'completed' && currentStatus !== 'cancelled_by_provider' },
        { status: 'no_show', enabled: currentStatus !== 'no_show' && (isPastDay || isPastTime) && currentStatus !== 'completed' && currentStatus !== 'cancelled_by_provider' },
        { status: 'cancelled_by_provider', enabled: currentStatus !== 'cancelled_by_provider' },
      ];
      
      console.log('🔵 Available statuses count:', availableStatuses.length, availableStatuses);
    }
  }, [statusModalVisible, selectedEventForStatus]);
  
  // Debug: Log employee status
  console.log('=== EMPLOYEE HOME SCREEN DEBUG ===');
  console.log('isEmployee:', isEmployee);
  console.log('user?.employeeRole:', user?.employeeRole);
  console.log('user?.stylistId:', user?.stylistId);
  console.log('user?.teamMemberId:', user?.teamMemberId);
  console.log('employeeData:', employeeData);
  console.log('==================================');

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
      return;
    }

    try {
      setLoading(true);
      
      // If employee, load employee data instead of full profile
      console.log('=== LOAD DATA CHECK ===');
      console.log('isEmployee:', isEmployee);
      console.log('user?.stylistId:', user?.stylistId);
      console.log('user?.teamMemberId:', user?.teamMemberId);
      
      if (isEmployee && user?.stylistId && user?.teamMemberId) {
        console.log('✅ Loading employee data...');
        const employee = await stylistFirebaseService.getEmployeeTeamMemberData(
          user?.stylistId!,
          user?.teamMemberId!,
          firebaseUser?.uid // Pass firebaseUid as fallback
        );
        console.log('✅ Employee data loaded:', employee);
        setEmployeeData(employee);
        // Employees don't need earnings or weekly data
        setTodayEarnings(null);
        setWeeklyEarnings(null);
        // Appointments are loaded via real-time subscription in useEffect
      } else {
        // Admin/expert: load full profile
        const [profileData, earnings, weekly] = await Promise.all([
          providerApi.getProfile(),
          homeApi.getTodayEarnings(),
          homeApi.getWeeklyEarnings(),
        ]);
        setProfile(profileData);
        setTodayEarnings(earnings);
        setWeeklyEarnings(weekly);

        // Appointments are loaded via real-time subscription in useEffect
      }
    } catch (error) {
      console.error("Error loading home data:", error);
    } finally {
      setLoading(false);
    }
  }, [authLoading, firebaseUser, user, isEmployee]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Note: Appointments are now loaded via real-time subscription in useEffect above
  // No need to reload on focus since subscription handles updates automatically

  // Initialize edit state when modal opens and employeeData is loaded
  useEffect(() => {
    if (showEmployeeAccountModal && employeeData) {
      console.log('📋 Initializing employee edit modal with data:', {
        name: employeeData.name,
        role: employeeData.role,
        serviceTags: employeeData.serviceTags,
        hasServiceTags: !!employeeData.serviceTags,
        serviceTagsLength: employeeData.serviceTags?.length || 0,
      });
      
      setEditingName(employeeData.name || "");
      setEditingRole(employeeData.role || ""); // Load role
      setEditingPhoto(employeeData.photo || null);
      setEditingSchedule(employeeData.scheduleTemplate || {});
      setEditingOffPeriods(employeeData.offPeriods || []);
      setEditingServiceTags(employeeData.serviceTags || []); // Load service tags
      
      console.log('✅ Set editingServiceTags to:', employeeData.serviceTags || []);
      
      // Initialize enabled days
      const enabled = new Set<string>();
      if (employeeData.scheduleTemplate) {
        Object.keys(employeeData.scheduleTemplate).forEach(day => {
          if (employeeData.scheduleTemplate?.[day]?.start && employeeData.scheduleTemplate?.[day]?.end) {
            enabled.add(day);
          }
        });
      }
      setEnabledDays(enabled);
      
      // Load available service groups from services
      const loadServiceGroups = async () => {
        try {
          console.log('🔍 Loading service groups for employee modal...');
          console.log('🔍 User info:', { 
            stylistId: user?.stylistId, 
            firebaseUid: firebaseUser?.uid,
            isEmployee 
          });
          
          // For employees, we need to load services from the stylist's collection
          // getAllServices() uses getCurrentUserId() which returns firebaseUid
          // But services are stored under stylists/{stylistId}/services
          // So we need to manually query using stylistId
          let services: any[] = [];
          
          if (isEmployee && user?.stylistId) {
            // For employees, load from stylist's services collection
            // Services are stored under stylists/{stylistId}/services
            // But getAllServices() uses firebaseUid, so we need to query directly
            console.log('🔍 Loading services from stylist:', user?.stylistId);
            const servicesCollection = collection(db, 'stylists', user?.stylistId!, 'services');
            const q = query(servicesCollection, orderBy('createdAt', 'desc'));
            const querySnapshot = await getDocs(q);
            services = querySnapshot.docs.map((doc) => ({
              id: doc.id,
              ...doc.data()
            }));
            console.log('📦 Services loaded from stylist collection:', services.length);
          } else {
            // For admin, use getAllServices() normally
            services = await getAllServices();
            console.log('📦 Services loaded via getAllServices():', services.length);
          }
          
          console.log('📦 All services loaded:', services.length, 'services');
          
          if (services.length === 0) {
            console.warn('⚠️ No services found at all! User needs to add services first.');
            setAvailableServiceGroups([]);
            return;
          }
          
          console.log('📦 Services with groups:', services.map(s => ({ 
            id: s.id,
            name: s.name, 
            group: s.group,
            hasGroup: !!s.group,
            groupLength: s.group?.length || 0
          })));
          
          const groupsWithValues = services
            .map(s => s.group)
            .filter(g => g && typeof g === 'string' && g.trim().length > 0)
            .map(g => g.trim()); // Normalize by trimming whitespace
          
          console.log('📦 Groups with values (before deduplication):', groupsWithValues);
          
          // Use Set to remove duplicates, case-insensitive comparison
          const uniqueGroupsMap = new Map<string, string>();
          groupsWithValues.forEach(group => {
            // Use lowercase for comparison, but keep original case for display
            const lowerKey = group.toLowerCase();
            if (!uniqueGroupsMap.has(lowerKey)) {
              uniqueGroupsMap.set(lowerKey, group);
            }
          });
          
          const uniqueGroups = Array.from(uniqueGroupsMap.values());
          
          console.log('✅ Unique service groups extracted:', uniqueGroups);
          setAvailableServiceGroups(uniqueGroups);
          
          if (uniqueGroups.length === 0) {
            console.warn('⚠️ No service groups found! All services have empty or missing group field.');
            console.warn('⚠️ Services details:', services.map(s => ({ 
              name: s.name, 
              group: s.group,
              groupType: typeof s.group,
              groupValue: s.group
            })));
          }
        } catch (error) {
          console.error('❌ Error loading service groups:', error);
          Alert.alert('تنبيه', 'تعذّر تحميل مجموعات الخدمات. تأكد من وجود خدمات في النظام.');
          setAvailableServiceGroups([]);
        }
      };
      loadServiceGroups();
    }
  }, [showEmployeeAccountModal, employeeData]);

  // Helper functions for employee modal
  const days = [
    { key: "sunday", label: "الأحد" },
    { key: "monday", label: "الاثنين" },
    { key: "tuesday", label: "الثلاثاء" },
    { key: "wednesday", label: "الأربعاء" },
    { key: "thursday", label: "الخميس" },
    { key: "friday", label: "الجمعة" },
    { key: "saturday", label: "السبت" },
  ];

  const parseTime = (timeStr: string): { hour: number; minute: number } => {
    if (!timeStr) return { hour: 9, minute: 0 };
    const [hour, minute] = timeStr.split(":").map(Number);
    return { hour: hour || 9, minute: minute || 0 };
  };

  const formatTime = (hour: number, minute: number): string => {
    return `${hour.toString().padStart(2, "0")}:${minute.toString().padStart(2, "0")}`;
  };

  const formatTimeDisplay = (timeStr: string): string => {
    const { hour, minute } = parseTime(timeStr);
    const period = hour >= 12 ? "م" : "ص";
    const displayHour = hour === 0 ? 12 : hour > 12 ? hour - 12 : hour;
    if (minute === 0) {
      return `${displayHour} ${period}`;
    }
    return `${displayHour}:${minute.toString().padStart(2, "0")} ${period}`;
  };

  const toggleDay = (dayKey: string) => {
    const newEnabled = new Set(enabledDays);
    if (newEnabled.has(dayKey)) {
      newEnabled.delete(dayKey);
      const newSchedule = { ...editingSchedule };
      delete newSchedule[dayKey];
      setEditingSchedule(newSchedule);
    } else {
      newEnabled.add(dayKey);
      setEditingSchedule({
        ...editingSchedule,
        [dayKey]: { start: "09:00", end: "18:00" },
      });
    }
    setEnabledDays(newEnabled);
  };

  const toggleServiceTag = (tag: string) => {
    const newTags = editingServiceTags.includes(tag)
      ? editingServiceTags.filter(t => t !== tag)
      : [...editingServiceTags, tag];
    setEditingServiceTags(newTags);
  };

  const openTimePicker = (day: string, field: "start" | "end") => {
    const currentTime = parseTime(editingSchedule[day]?.[field] || "09:00");
    setTempHour(currentTime.hour);
    setTempMinute(currentTime.minute);
    setEditingTime({ day, field });
    setShowTimePickerModal(true);
  };

  const saveTime = () => {
    if (!editingTime) return;
    const timeStr = formatTime(tempHour, tempMinute);
    const newSchedule = { ...editingSchedule };
    
    // If apply to all is enabled, apply to ALL 7 days of the week
    if (applyToAll) {
      const allDays = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
      allDays.forEach(dayKey => {
        // Ensure the day exists in schedule, then update the field
        if (!newSchedule[dayKey]) {
          newSchedule[dayKey] = { start: "09:00", end: "18:00" };
        }
        newSchedule[dayKey] = {
          ...newSchedule[dayKey],
          [editingTime.field]: timeStr,
        };
      });
      // Update apply to all time state
      if (editingTime.field === "start") {
        setApplyToAllStartTime({ hour: tempHour, minute: tempMinute });
      } else {
        setApplyToAllEndTime({ hour: tempHour, minute: tempMinute });
      }
    } else {
      // Only update the specific day
      if (!newSchedule[editingTime.day]) {
        newSchedule[editingTime.day] = { start: "09:00", end: "18:00" };
      }
      newSchedule[editingTime.day] = {
        ...newSchedule[editingTime.day],
        [editingTime.field]: timeStr,
      };
    }
    
    setEditingSchedule(newSchedule);
    setShowTimePickerModal(false);
    setEditingTime(null);
  };

  const handlePhotoUpload = async () => {
    if (uploadingPhoto) return;
    setUploadingPhoto(true);
    try {
      const uri = await pickImage(true, [1, 1]);
      if (!uri) {
        setUploadingPhoto(false);
        return;
      }

      const validation = await validateImageSize(uri);
      if (!validation.valid) {
        setUploadingPhoto(false);
        Alert.alert(
          "حجم الصورة كبير جداً",
          `حجم الصورة ${formatFileSize(validation.size)} يتجاوز الحد الأقصى ${formatFileSize(validation.maxSize)}`
        );
        return;
      }

      const uploadedUrl = await uploadImage(uri, `employees/${user?.teamMemberId || 'temp'}/photo`);
      setEditingPhoto(uploadedUrl);
    } catch (error: any) {
      Alert.alert("خطأ", error.message || "تعذّر رفع الصورة");
    } finally {
      setUploadingPhoto(false);
    }
  };

  const openAddOffPeriodModal = () => {
    setEditingOffPeriodIndex(null);
    setOffPeriodType("single");
    setSingleOffDate(null);
    setRangeStartDate(null);
    setRangeEndDate(null);
    setShowOffPeriodModal(true);
  };

  const openEditOffPeriodModal = (index: number) => {
    const period = editingOffPeriods[index];
    setEditingOffPeriodIndex(index);
    
    if ("date" in period) {
      setOffPeriodType("single");
      const date = new Date(period.date + "T00:00:00");
      setSingleOffDate(date);
      setRangeStartDate(null);
      setRangeEndDate(null);
    } else {
      setOffPeriodType("range");
      const startDate = new Date(period.startDate + "T00:00:00");
      const endDate = new Date(period.endDate + "T00:00:00");
      setRangeStartDate(startDate);
      setRangeEndDate(endDate);
      setSingleOffDate(null);
    }
    setShowOffPeriodModal(true);
  };

  const closeOffPeriodModal = () => {
    setShowOffPeriodModal(false);
    setEditingOffPeriodIndex(null);
    setOffPeriodType("single");
    setSingleOffDate(null);
    setRangeStartDate(null);
    setRangeEndDate(null);
  };

  const formatDateString = (date: Date): string => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  };

  const getTodayAtMidnight = (): Date => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return today;
  };

  const saveOffPeriod = () => {
    if (offPeriodType === "single") {
      if (!singleOffDate) {
        Alert.alert("تنبيه", "يرجى اختيار تاريخ");
        return;
      }
      // Validate that the date is not in the past
      const today = getTodayAtMidnight();
      const selectedDate = new Date(singleOffDate);
      selectedDate.setHours(0, 0, 0, 0);
      if (selectedDate < today) {
        Alert.alert("تنبيه", "لا يمكن اختيار تاريخ في الماضي");
        return;
      }
      const dateStr = formatDateString(singleOffDate);
      const newPeriod = { date: dateStr };
      
      if (editingOffPeriodIndex !== null) {
        // Update existing
        const updated = [...editingOffPeriods];
        updated[editingOffPeriodIndex] = newPeriod;
        setEditingOffPeriods(updated);
      } else {
        // Add new
        setEditingOffPeriods([...editingOffPeriods, newPeriod]);
      }
    } else {
      if (!rangeStartDate || !rangeEndDate) {
        console.log("❌ Missing range dates:", { 
          hasRangeStartDate: !!rangeStartDate, 
          hasRangeEndDate: !!rangeEndDate 
        });
        Alert.alert("تنبيه", "يرجى اختيار تاريخ البداية والنهاية");
        return;
      }
      const today = getTodayAtMidnight();
      const startDate = new Date(rangeStartDate);
      startDate.setHours(0, 0, 0, 0);
      const endDate = new Date(rangeEndDate);
      endDate.setHours(0, 0, 0, 0);
      
      if (startDate < today) {
        console.log("❌ Start date is in the past");
        Alert.alert("تنبيه", "لا يمكن اختيار تاريخ البداية في الماضي");
        return;
      }
      if (endDate < today) {
        console.log("❌ End date is in the past");
        Alert.alert("تنبيه", "لا يمكن اختيار تاريخ النهاية في الماضي");
        return;
      }
      if (startDate > endDate) {
        console.log("❌ Start date is after end date");
        Alert.alert("تنبيه", "تاريخ البداية يجب أن يكون قبل تاريخ النهاية");
        return;
      }
      const startStr = formatDateString(rangeStartDate);
      const endStr = formatDateString(rangeEndDate);
      const newPeriod = { startDate: startStr, endDate: endStr };
      
      console.log("✅ Adding/updating range off period:", newPeriod);
      
      if (editingOffPeriodIndex !== null) {
        const updated = [...editingOffPeriods];
        updated[editingOffPeriodIndex] = newPeriod;
        setEditingOffPeriods(updated);
        console.log("✅ Updated off period at index:", editingOffPeriodIndex, "New count:", updated.length);
      } else {
        const newOffPeriods = [...editingOffPeriods, newPeriod];
        setEditingOffPeriods(newOffPeriods);
        console.log("✅ Added new off period. Total periods:", newOffPeriods.length);
      }
    }
    
    console.log("✅ Closing off period modal");
    closeOffPeriodModal();
  };

  const deleteOffPeriod = (index: number) => {
    Alert.alert(
      "تأكيد الحذف",
      "هل أنت متأكدة من حذف هذه الإجازة؟",
      [
        { text: "إلغاء", style: "cancel" },
        {
          text: "حذف",
          style: "destructive",
          onPress: () => {
            setEditingOffPeriods(editingOffPeriods.filter((_, i) => i !== index));
          },
        },
      ]
    );
  };

  const handleSaveEmployee = async () => {
    if (!editingName.trim() || !editingRole.trim()) {
      Alert.alert("تنبيه", "الاسم والدور الوظيفي مطلوبان");
      return;
    }

    if (editingServiceTags.length === 0) {
      Alert.alert("تنبيه", "يجب اختيار علامة خدمة واحدة على الأقل");
      return;
    }

    if (!user?.stylistId || !user?.teamMemberId) {
      Alert.alert("خطأ", "معرف الصالون أو الموظف غير موجود");
      return;
    }

    try {
      setSavingEmployee(true);
      
      // Get current stylist document
      const stylistRef = doc(db, 'stylists', user.stylistId);
      const stylistSnap = await getDoc(stylistRef);
      
      if (!stylistSnap.exists()) {
        Alert.alert("خطأ", "معرف الصالون غير موجود");
        return;
      }

      const stylistData = stylistSnap.data() as any;
      const currentTeam = stylistData.team || [];
      
      // Update employee data in team array
      // IMPORTANT: This must match exactly what TeamMemberModal saves in profile.tsx
      const memberData: any = {
        id: user.teamMemberId,
        name: editingName.trim(),
        role: editingRole.trim(),
        employeeRole: "employee", // Always employee, cannot change
      };
      
      // Only add optional fields if they have values (Firestore doesn't accept undefined)
      if (editingPhoto) {
        memberData.photo = editingPhoto;
      }
      
      if (Object.keys(editingSchedule).length > 0) {
        memberData.scheduleTemplate = editingSchedule;
      }
      
      if (editingOffPeriods.length > 0) {
        memberData.offPeriods = editingOffPeriods;
      }
      
      if (editingServiceTags.length > 0) {
        memberData.serviceTags = editingServiceTags;
      }
      
      // Preserve existing invite credentials if they exist
      if (employeeData?.inviteCredentials) {
        memberData.inviteCredentials = employeeData.inviteCredentials;
      }
      
      // Preserve firebaseUid if it exists
      const firebaseUid = (user as any).firebaseUid || employeeData?.firebaseUid;
      if (firebaseUid) {
        memberData.firebaseUid = firebaseUid;
      }
      
      const updatedMember = memberData as StylistTeamMember;
      
      console.log("💾 Saving employee data (from employee modal):", JSON.stringify(updatedMember, null, 2));
      console.log("🔍 Current team before update:", currentTeam.map((m: any) => ({ 
        id: m.id, 
        name: m.name, 
        employeeRole: m.employeeRole,
        firebaseUid: m.firebaseUid 
      })));
      console.log("🔍 Looking for team member with:", { 
        teamMemberId: user.teamMemberId, 
        firebaseUid: (user as any).firebaseUid 
      });

      // CRITICAL SECURITY: Find the exact team member to update
      // We MUST be 100% certain we're updating the correct employee, not the admin!
      const currentFirebaseUid = firebaseUser?.uid || (user as any).firebaseUid || employeeData?.firebaseUid;
      
      console.log("🔒 SECURITY CHECK - Current user Firebase UID:", firebaseUser?.uid);
      console.log("🔒 SECURITY CHECK - Looking for employee with:", {
        teamMemberId: user.teamMemberId,
        firebaseUid: currentFirebaseUid,
        isEmployee: isEmployee
      });
      
      // CRITICAL: Log all team members for debugging
      console.log("🔍 All team members before search:", currentTeam.map((m: any, idx: number) => ({
        index: idx,
        id: m.id,
        name: m.name,
        employeeRole: m.employeeRole,
        firebaseUid: m.firebaseUid || (m as any).inviteCredentials?.firebaseUid
      })));
      
      // Find the team member - MUST match employee, not admin
      let foundMemberIndex = -1;
      let foundMember: any = null;
      
      // CRITICAL: First, verify we're looking for an employee (not admin)
      if (!isEmployee) {
        console.error("❌ FATAL: handleSaveEmployee called but user is not an employee!");
        Alert.alert("خطأ", "هذه الوظيفة للموظفين فقط.");
        return;
      }
      
      // Search for employee by ID first (most reliable)
      for (let i = 0; i < currentTeam.length; i++) {
        const member = currentTeam[i];
        
        // CRITICAL: Skip admin members - we should NEVER update admin from employee modal
        if (member.employeeRole === "admin") {
          console.log("⏭️ Skipping admin member at index", i, ":", member.id, member.name);
          continue;
        }
        
        // First, try exact ID match (most reliable)
        if (member.id === user.teamMemberId) {
          foundMemberIndex = i;
          foundMember = member;
          console.log("✅ Found team member by exact ID match at index:", i, "Name:", member.name, "ID:", member.id);
          break;
        }
      }
      
      // If not found by ID, try firebaseUid match (but ONLY for employees, not admin)
      if (foundMemberIndex === -1 && currentFirebaseUid) {
        console.log("🔍 ID match failed, trying firebaseUid match...");
        for (let i = 0; i < currentTeam.length; i++) {
          const member = currentTeam[i];
          
          // CRITICAL: Skip admin members
          if (member.employeeRole === "admin") {
            console.log("⏭️ Skipping admin member at index", i, "during firebaseUid search");
            continue;
          }
          
          const memberFirebaseUid = member.firebaseUid || (member as any).inviteCredentials?.firebaseUid;
          if (memberFirebaseUid === currentFirebaseUid) {
            // CRITICAL: Double-check this is the right member
            if (foundMemberIndex === -1) {
              foundMemberIndex = i;
              foundMember = member;
              console.log("✅ Found team member by firebaseUid match at index:", i, "Name:", member.name, "UID:", memberFirebaseUid);
            } else {
              console.error("❌ FATAL: Multiple employees found with same firebaseUid!");
              Alert.alert("خطأ", "تم العثور على موظفين متعددين بنفس المعرف. يرجى الاتصال بالدعم.");
              return;
            }
          }
        }
      }
      
      // SAFETY CHECK: Verify we found the correct member
      if (foundMemberIndex === -1 || !foundMember) {
        console.error("❌ FATAL: Employee team member not found in team array!");
        console.error("❌ Available team members:", currentTeam.map((m: any) => ({
          id: m.id,
          name: m.name,
          employeeRole: m.employeeRole,
          firebaseUid: m.firebaseUid
        })));
        Alert.alert(
          "خطأ خطير", 
          "لم يتم العثور على بيانات الموظف في قائمة الفريق. يرجى إعادة تسجيل الدخول أو الاتصال بالدعم."
        );
        return;
      }
      
      console.log("✅ Found member to update:", {
        index: foundMemberIndex,
        id: foundMember.id,
        name: foundMember.name,
        employeeRole: foundMember.employeeRole,
        firebaseUid: foundMember.firebaseUid
      });
      
      // CRITICAL SAFETY CHECK: Verify this is NOT an admin account
      if (foundMember.employeeRole === "admin") {
        console.error("❌ FATAL SECURITY ERROR: Attempted to update admin account from employee modal!");
        console.error("❌ This should NEVER happen - BLOCKING update to prevent data corruption");
        Alert.alert(
          "خطأ أمني خطير", 
          "تم منع التحديث لحماية حساب الآدمن. يرجى الاتصال بالدعم."
        );
        return;
      }
      
      // CRITICAL SAFETY CHECK: Verify we're not changing employeeRole from employee to admin
      if (foundMember.employeeRole === "employee" && updatedMember.employeeRole !== "employee") {
        console.error("❌ FATAL: Attempted to change employee role - BLOCKED!");
        Alert.alert(
          "خطأ", 
          "لا يمكن تغيير دور الموظف. هذا خطأ في النظام."
        );
        return;
      }
      
      // CRITICAL SAFETY CHECK: Verify the found member's firebaseUid matches current user
      if (currentFirebaseUid) {
        const memberFirebaseUid = foundMember.firebaseUid || (foundMember as any).inviteCredentials?.firebaseUid;
        if (memberFirebaseUid && memberFirebaseUid !== currentFirebaseUid) {
          console.error("❌ FATAL SECURITY ERROR: Firebase UID mismatch!");
          console.error("❌ Found member UID:", memberFirebaseUid, "Current user UID:", currentFirebaseUid);
          Alert.alert(
            "خطأ أمني", 
            "عدم تطابق في بيانات المستخدم. يرجى إعادة تسجيل الدخول."
          );
          return;
        }
      }
      
      // CRITICAL: Create a DEEP copy of the team array to ensure we don't modify original
      const updatedTeam = currentTeam.map((m: any) => ({ ...m }));
      
      // CRITICAL SAFETY CHECK: Store admin data BEFORE any changes
      const adminMembersBefore = currentTeam
        .filter((m: any) => m.employeeRole === "admin")
        .map((m: any) => ({ ...m })); // Deep copy
      const adminCountBefore = adminMembersBefore.length;
      console.log("🔒 SECURITY: Admin count before update:", adminCountBefore);
      console.log("🔒 SECURITY: Admin members before update:", adminMembersBefore.map((m: any) => ({
        id: m.id,
        name: m.name,
        employeeRole: m.employeeRole
      })));
      
      // CRITICAL: Verify the member we're about to update is NOT an admin
      if (foundMember.employeeRole === "admin") {
        console.error("❌ FATAL SECURITY ERROR: Attempted to update admin from employee modal!");
        Alert.alert(
          "خطأ أمني خطير", 
          "لا يمكن تحديث حساب الآدمن من واجهة الموظف. تم منع العملية."
        );
        return;
      }
      
      // CRITICAL: Verify updatedMember is NOT an admin
      if (updatedMember.employeeRole === "admin") {
        console.error("❌ FATAL SECURITY ERROR: Attempted to set employeeRole to admin!");
        Alert.alert(
          "خطأ أمني خطير", 
          "لا يمكن تغيير دور الموظف إلى آدمن. تم منع العملية."
        );
        return;
      }
      
      // CRITICAL: Ensure updatedMember.employeeRole is "employee" (never admin)
      updatedMember.employeeRole = "employee";
      
      // Update ONLY the found member at the specific index
      updatedTeam[foundMemberIndex] = updatedMember;
      
      // CRITICAL SAFETY CHECK: Verify all admin members are still intact
      const adminMembersAfter = updatedTeam
        .filter((m: any) => m.employeeRole === "admin")
        .map((m: any) => ({ ...m })); // Deep copy
      const adminCountAfter = adminMembersAfter.length;
      console.log("🔒 SECURITY: Admin count after update:", adminCountAfter);
      console.log("🔒 SECURITY: Admin members after update:", adminMembersAfter.map((m: any) => ({
        id: m.id,
        name: m.name,
        employeeRole: m.employeeRole
      })));
      
      // CRITICAL SAFETY CHECK: Verify admin count hasn't changed
      if (adminCountBefore !== adminCountAfter) {
        console.error("❌ FATAL SECURITY ERROR: Admin count changed during update!");
        console.error("❌ Before:", adminCountBefore, "After:", adminCountAfter);
        Alert.alert(
          "خطأ أمني خطير", 
          "تم اكتشاف محاولة تعديل على حساب الآدمن. تم منع الحفظ لحماية البيانات."
        );
        return;
      }
      
      // CRITICAL SAFETY CHECK: Verify each admin member is unchanged
      for (const adminBefore of adminMembersBefore) {
        const adminAfter = adminMembersAfter.find((a: any) => a.id === adminBefore.id);
        if (!adminAfter) {
          console.error("❌ FATAL SECURITY ERROR: Admin member missing after update!", adminBefore.id);
          Alert.alert(
            "خطأ أمني خطير", 
            "تم اكتشاف محاولة حذف حساب الآدمن. تم منع الحفظ."
          );
          return;
        }
        // Verify critical fields haven't changed
        if (adminAfter.employeeRole !== "admin" || 
            adminAfter.name !== adminBefore.name ||
            adminAfter.id !== adminBefore.id) {
          console.error("❌ FATAL SECURITY ERROR: Admin member data changed!", {
            before: adminBefore,
            after: adminAfter
          });
          Alert.alert(
            "خطأ أمني خطير", 
            "تم اكتشاف محاولة تعديل بيانات الآدمن. تم منع الحفظ."
          );
          return;
        }
      }
      
      // CRITICAL SAFETY CHECK: Verify admin still exists in team
      const adminExists = updatedTeam.some((m: any) => m.employeeRole === "admin");
      if (!adminExists) {
        console.error("❌ FATAL SECURITY ERROR: No admin found in team array after update!");
        Alert.alert(
          "خطأ أمني خطير", 
          "تم اكتشاف محاولة حذف حساب الآدمن. تم منع الحفظ لحماية البيانات."
        );
        return;
      }
      
      // CRITICAL SAFETY CHECK: Verify no duplicate IDs in team array
      const teamIds = updatedTeam.map((m: any) => m.id);
      const duplicateIds = teamIds.filter((id: string, index: number) => teamIds.indexOf(id) !== index);
      if (duplicateIds.length > 0) {
        console.error("❌ FATAL ERROR: Duplicate IDs found in team array:", duplicateIds);
        Alert.alert(
          "خطأ خطير", 
          "تم اكتشاف تكرار في بيانات الفريق. تم منع الحفظ لحماية البيانات."
        );
        return;
      }
      
      // CRITICAL SAFETY CHECK: Verify we're not updating more than one member
      const changedMembers = updatedTeam.filter((m: any, idx: number) => {
        const original = currentTeam[idx];
        return original && (m.id !== original.id || m.name !== original.name || m.employeeRole !== original.employeeRole);
      });
      if (changedMembers.length > 1) {
        console.error("❌ FATAL ERROR: More than one member changed!", changedMembers);
        Alert.alert(
          "خطأ خطير", 
          "تم اكتشاف تعديل على أكثر من عضو. تم منع الحفظ."
        );
        return;
      }
      
      console.log("✅ Team array updated safely. Member at index", foundMemberIndex, "replaced.");
      console.log("✅ Final team array:", updatedTeam.map((m: any) => ({
        id: m.id,
        name: m.name,
        employeeRole: m.employeeRole
      })));

      // Save to Firestore
      // IMPORTANT: This must save to the same location as providerApi.updateProfile({ team: ... })
      await updateDoc(stylistRef, {
        team: updatedTeam,
      });
      
      console.log("✅ Employee data saved to Firestore. Updated team array:", updatedTeam.length, "members");

      // Reload employee data to ensure we have the latest from Firestore
      const updated = await stylistFirebaseService.getEmployeeTeamMemberData(
        user.stylistId,
        user.teamMemberId,
        (firebaseUser as any)?.uid
      );
      setEmployeeData(updated);
      
      console.log("✅ Employee data reloaded from Firestore:", {
        name: updated?.name,
        role: updated?.role,
        photo: updated?.photo ? "exists" : "null",
        serviceTags: updated?.serviceTags?.length || 0,
        offPeriods: updated?.offPeriods?.length || 0,
        scheduleTemplate: updated?.scheduleTemplate ? Object.keys(updated.scheduleTemplate).length + " days" : "none"
      });
      
      Alert.alert("نجح", "تم حفظ التغييرات بنجاح");
      setShowEmployeeAccountModal(false);
    } catch (error: any) {
      console.error("Error saving employee:", error);
      Alert.alert("خطأ", error.message || "تعذّر حفظ التغييرات");
    } finally {
      setSavingEmployee(false);
    }
  };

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
  const nextAppointment = todayAppointmentsLoading
    ? null
    : [...todayAppointments]
        .filter((apt: any) => apt?.start)
        .sort(
          (a: any, b: any) =>
            new Date(a.start).getTime() - new Date(b.start).getTime()
        )[0] || null;
  const nextAppointmentClient =
    (nextAppointment as any)?.clientName ||
    (nextAppointment as any)?.title ||
    "موعد قادم";
  const nextAppointmentTime = nextAppointment
    ? getTimeString(new Date((nextAppointment as any).start))
    : "";

  // Show same dashboard for both admin and employee
  // Only difference: "Manage Account" button goes to different pages
  return (
    <SafeAreaView style={styles.container} edges={['left', 'right']}>
      <AppHeader />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {/* Header: Greeting + profile */}
        <View style={styles.header}>
          <View style={styles.headerTop}>
            <View style={styles.greetingSection}>
              <Text style={styles.greeting}>
                {new Date().getHours() < 12 ? "صباح الخير" : "مساء الخير"}
              </Text>
              <Text style={styles.name}>{profile?.name || user?.name || "مستخدم"}</Text>
              <Text style={styles.heroSubtitle}>لوحة اليوم - متابعة سريعة لأهم مؤشرات العمل</Text>
            </View>
            <View style={styles.profileSection}>
              <View style={styles.profileImageContainer}>
                {profile?.profileImage ? (
                  <Image source={{ uri: profile.profileImage }} style={styles.profileImage} />
                ) : (
                  <View style={styles.profileImagePlaceholder}>
                    <Ionicons name="person" size={24} color={ACCENT} />
                  </View>
                )}
              </View>
            </View>
          </View>

          <View style={styles.quickStatsRow}>
            <View style={styles.quickStatCard}>
              <View style={styles.quickStatInner}>
                <Text style={styles.quickStatLabel}>مواعيد اليوم</Text>
                <View style={styles.quickStatValueWrap}>
                  <Text style={styles.quickStatValue}>
                    {todayAppointmentsLoading ? '…' : String(todayAppointments.length)}
                  </Text>
                </View>
              </View>
            </View>
            <View style={styles.quickStatCard}>
              <View style={styles.quickStatInner}>
                <Text style={styles.quickStatLabel}>مؤشر اليوم</Text>
                <View style={styles.quickStatTrendRow}>
                  <Ionicons
                    name={earningsChange >= 0 ? 'trending-up' : 'trending-down'}
                    size={14}
                    color={earningsChange >= 0 ? '#2e7d32' : '#d32f2f'}
                  />
                  <Text
                    style={[
                      styles.quickStatTrendValue,
                      { color: earningsChange >= 0 ? '#2e7d32' : '#d32f2f' },
                    ]}
                  >
                    {earningsChange >= 0 ? '+' : ''}
                    {earningsPercent}%
                  </Text>
                </View>
              </View>
            </View>
          </View>

          {/* Account Management Ribbon - Only for employees */}
          {isEmployee && (
            <Pressable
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
            </Pressable>
          )}
        </View>

        {nextAppointment && (
          <Pressable style={styles.nextAppointmentCard} onPress={() => router.push("/calendar")}>
            <View style={styles.nextAppointmentTop}>
              <Text style={styles.nextAppointmentLabel}>الموعد القادم</Text>
              <Ionicons name="chevron-back" size={16} color="#6b5a84" />
            </View>
            <Text style={styles.nextAppointmentClient}>{nextAppointmentClient}</Text>
            <View style={styles.nextAppointmentMetaRow}>
              <Ionicons name="time-outline" size={14} color="#6b5a84" />
              <Text style={styles.nextAppointmentMetaText}>{nextAppointmentTime}</Text>
            </View>
          </Pressable>
        )}

        {/* Today's Dashboard */}
        <View style={styles.dashboard}>
          {/* Today's Appointments */}
        <View style={styles.card}>
            <View style={styles.cardHeader}>
              <Text style={styles.cardTitle}>مواعيد اليوم</Text>
            </View>
            {todayAppointmentsLoading ? (
              <View style={styles.appointmentsLoadingContainer}>
                <ActivityIndicator size="small" color="#9884b4" />
                <Text style={styles.appointmentsLoadingText}>جاري تحميل المواعيد...</Text>
              </View>
            ) : todayAppointments.length === 0 ? (
              <Text style={styles.emptyText}>لا توجد مواعيد اليوم</Text>
            ) : (
              <View style={styles.appointmentsList}>
                {todayAppointments.map((apt) => {
                  // Get employee name (similar to calendar logic)
                  let employeeName = (apt as any).employeeName || (apt as any).providerName;
                  
                  // Check permissions for status update
                  const eventEmpId = String(apt.employeeId || '');
                  const currentEmpId = String(user?.employeeId || '');
                  const canUpdate = isAdmin || (isExpert && eventEmpId === currentEmpId && currentEmpId !== '');
                  
                  // Use bookingDocumentId as key for unique identification (not orderId)
                  const uniqueKey = (apt as any).bookingDocumentId || apt.id;

                  return (
                    <AppointmentCard
                      key={uniqueKey}
                      event={apt}
                      employeeName={employeeName}
                      canUpdateStatus={canUpdate}
                      onPress={() => router.push("/calendar")}
                      onStatusPress={(event) => {
                        setSelectedEventForStatus(event);
                        setStatusModalVisible(true);
                      }}
                      formatDate={formatEventDate}
                      variant="home"
                    />
                  );
                })}
              </View>
            )}
            <TouchableOpacity
              style={styles.viewAllBtn}
              onPress={() => router.push("/calendar")}
            >
              <Text style={styles.viewAllText}>عرض كل المواعيد</Text>
              <Ionicons name="chevron-back" size={16} color="#666" />
            </TouchableOpacity>
        </View>

        {/* Weekly Earnings Chart */}
          {weeklyEarnings && (
            <View style={styles.card}>
              <View style={styles.cardHeader}>
                <Text style={styles.cardTitle}>إيرادات الأسبوع</Text>
                <View style={styles.earningsChange}>
                  {(() => {
                    const change = weeklyDelta;
                    const changePercent = lastWeekTotal > 0 ? Math.round((change / lastWeekTotal) * 100) : 0;
                    return (
                      <>
                        {change >= 0 ? (
                          <Ionicons name="trending-up" size={16} color="#2e7d32" />
                        ) : (
                          <Ionicons name="trending-down" size={16} color="#d32f2f" />
                        )}
                        <Text
                          style={[
                            styles.earningsChangeText,
                            { color: change >= 0 ? "#2e7d32" : "#d32f2f" },
                          ]}
                        >
                          {change >= 0 ? "+" : ""}
                          {changePercent}%
                        </Text>
                      </>
                    );
                  })()}
                </View>
              </View>
              <View style={styles.chartContainer}>
                <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                  <BarChart
                    data={{
                      labels: dayLabels,
                      datasets: [
                        {
                          data: weeklyEarnings.thisWeek,
                        },
                        {
                          data: weeklyEarnings.lastWeek,
                        },
                      ],
                    }}
                    width={Math.max(Dimensions.get("window").width - 64, 350)}
                    height={220}
                    fromZero
                    showValuesOnTopOfBars
                    chartConfig={{
                      backgroundGradientFrom: "#fff",
                      backgroundGradientTo: "#fff",
                      decimalPlaces: 0,
                      barPercentage: 0.6,
                      categoryPercentage: 0.7,
                      color: (opacity = 1, dataIndex = 0) => {
                        // First dataset (this week) - full color
                        if (dataIndex === 0) return ACCENT;
                        // Second dataset (last week) - lighter color
                        return "rgba(152, 132, 180, 0.5)";
                      },
                      labelColor: (opacity = 1) => "#666",
                      propsForLabels: {
                        fontSize: 11,
                        fontFamily: "NotoNaskhArabic_400Regular",
                      },
                      propsForBackgroundLines: {
                        strokeDasharray: "",
                        stroke: "#e8e8e8",
                        strokeWidth: 1,
                      },
                    }}
                    style={{
                      marginVertical: 8,
                      borderRadius: 12,
                    }}
                  />
                </ScrollView>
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
                    {thisWeekTotal.toLocaleString("en-US")} ر.س
                  </Text>
                </View>
                <View style={styles.summaryItem}>
                  <Text style={styles.summaryLabel}>الأسبوع السابق</Text>
                  <Text style={styles.summaryValue}>
                    {lastWeekTotal.toLocaleString("en-US")} ر.س
                  </Text>
                </View>
              </View>
            </View>
          )}
        </View>
      </ScrollView>

      {/* Employee Account Management Modal - Full Edit Modal */}
      {isEmployee && (
        <>
          <Modal
            visible={showEmployeeAccountModal}
            animationType="slide"
            transparent={true}
            onRequestClose={() => setShowEmployeeAccountModal(false)}
          >
            <View style={styles.modalOverlay}>
              <ScrollView 
                style={styles.modalContent} 
                contentContainerStyle={{ paddingBottom: 24, paddingHorizontal: 24 }}
                showsVerticalScrollIndicator={true}
              >
                <View style={styles.modalHeader}>
                  <Text style={styles.modalTitle}>إدارة الحساب</Text>
                  <TouchableOpacity onPress={() => setShowEmployeeAccountModal(false)}>
                    <Ionicons name="close" size={24} color="#666" />
                  </TouchableOpacity>
                </View>

                {loading ? (
                  <View style={styles.modalLoading}>
                    <ActivityIndicator size="large" color={ACCENT} />
                    <Text style={styles.modalText}>جاري تحميل البيانات...</Text>
                  </View>
                ) : employeeData ? (
                  <>
                    {/* Photo Upload */}
                    <View style={styles.employeeField}>
                      <Text style={styles.employeeLabel}>الصورة الشخصية</Text>
                      <View style={styles.imageUploadContainer}>
                        {editingPhoto ? (
                          <View style={styles.imagePreview}>
                            <Image source={{ uri: editingPhoto }} style={styles.imagePreviewImage} />
                            <TouchableOpacity
                              style={styles.imageRemoveBtn}
                              onPress={() => setEditingPhoto(null)}
                            >
                              <Ionicons name="close-circle" size={24} color="#fff" />
                            </TouchableOpacity>
                          </View>
                        ) : (
                          <TouchableOpacity
                            style={styles.imagePlaceholder}
                            onPress={handlePhotoUpload}
                            disabled={uploadingPhoto}
                          >
                            <Ionicons name="person" size={40} color="#ccc" />
                            <Text style={styles.imagePlaceholderText}>لا توجد صورة</Text>
                          </TouchableOpacity>
                        )}
                        <TouchableOpacity
                          style={[styles.imageUploadBtn, uploadingPhoto && styles.imageUploadBtnDisabled]}
                          onPress={handlePhotoUpload}
                          disabled={!!uploadingPhoto}
                        >
                          {uploadingPhoto ? (
                            <ActivityIndicator size="small" color="#fff" />
                          ) : (
                            <>
                              <Ionicons name="cloud-upload-outline" size={20} color="#fff" />
                              <Text style={styles.imageUploadBtnText}>
                                {editingPhoto ? "تغيير الصورة" : "رفع صورة"}
                              </Text>
                            </>
                          )}
                        </TouchableOpacity>
                      </View>
                    </View>

                    {/* Name */}
                    <View style={styles.employeeField}>
                      <Text style={styles.employeeLabel}>الاسم *</Text>
                      <TextInput
                        value={editingName}
                        onChangeText={setEditingName}
                        style={styles.employeeInput}
                        placeholder="اسمك"
                        textAlign="right"
                      />
                    </View>

                    {/* Role */}
                    <View style={styles.employeeField}>
                      <Text style={styles.employeeLabel}>الدور الوظيفي *</Text>
                      <TextInput
                        value={editingRole}
                        onChangeText={setEditingRole}
                        style={styles.employeeInput}
                        placeholder="مثال: مصففة شعر، خبيرة مكياج"
                        textAlign="right"
                      />
                    </View>

                    {/* Service Tags */}
                    <View style={styles.employeeField}>
                      <Text style={styles.employeeLabel}>علامات الخدمة *</Text>
                      <Text style={[styles.employeeHint, { marginBottom: 12 }]}>
                        اختري واحدة على الأقل من المجموعات المتوفرة
                      </Text>
                      
                      {availableServiceGroups.length === 0 ? (
                        <View>
                          <Text style={[styles.employeeHint, { color: "#999", marginBottom: 8 }]}>
                            لا توجد مجموعات خدمات متاحة.
                          </Text>
                          <Text style={[styles.employeeHint, { color: "#666", fontSize: 12 }]}>
                            يرجى إضافة خدمات في صفحة "إدارة الحساب" أولاً، وتأكد من إدخال "المجموعة" لكل خدمة.
                          </Text>
                        </View>
                      ) : (
                        <View style={styles.tagsContainer}>
                          {/* Display all available groups, with selected ones highlighted */}
                          {availableServiceGroups.map((group: string) => {
                            const isSelected = editingServiceTags.includes(group);
                            return (
                              <TouchableOpacity
                                key={group}
                                style={[
                                  styles.tagButton,
                                  isSelected && styles.tagButtonSelected,
                                ]}
                                onPress={() => toggleServiceTag(group)}
                              >
                                <Text
                                  style={[
                                    styles.tagButtonText,
                                    isSelected && styles.tagButtonTextSelected,
                                  ]}
                                >
                                  {group}
                                </Text>
                                {isSelected && (
                                  <Ionicons name="checkmark" size={18} color="#fff" style={{ marginRight: 6 }} />
                                )}
                              </TouchableOpacity>
                            );
                          })}
                        </View>
                      )}
                    </View>

                    {/* Working Hours */}
                    <View style={[styles.employeeField, { marginTop: 24 }]}>
                      <Text style={styles.employeeLabel}>ساعات العمل</Text>
                      <Text style={[styles.employeeHint, { marginBottom: 16 }]}>حددي أيام العمل وساعات العمل لكل يوم</Text>
                      
                      {/* Apply to All Checkbox */}
                      {enabledDays.size > 0 && (
                        <View style={styles.applyToAllRow}>
                          <TouchableOpacity
                            style={styles.checkboxContainer}
                            onPress={() => {
                              const newApplyToAll = !applyToAll;
                              setApplyToAll(newApplyToAll);
                              
                              if (newApplyToAll) {
                                // Get the first enabled day's times as default, or use defaults
                                const firstEnabledDay = enabledDays.size > 0 
                                  ? Array.from(enabledDays)[0] 
                                  : "sunday";
                                const firstStart = parseTime(editingSchedule[firstEnabledDay]?.start || "09:00");
                                const firstEnd = parseTime(editingSchedule[firstEnabledDay]?.end || "18:00");
                                setApplyToAllStartTime(firstStart);
                                setApplyToAllEndTime(firstEnd);
                                
                                // Apply to ALL 7 days of the week, not just enabled ones
                                const newSchedule = { ...editingSchedule };
                                const startTimeStr = formatTime(firstStart.hour, firstStart.minute);
                                const endTimeStr = formatTime(firstEnd.hour, firstEnd.minute);
                                const allDays = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
                                
                                // Enable all days and set their times
                                const allEnabledDays = new Set(allDays);
                                setEnabledDays(allEnabledDays);
                                
                                allDays.forEach(day => {
                                  newSchedule[day] = {
                                    start: startTimeStr,
                                    end: endTimeStr,
                                  };
                                });
                                setEditingSchedule(newSchedule);
                              }
                            }}
                          >
                            <View style={[styles.checkbox, applyToAll && styles.checkboxChecked]}>
                              {applyToAll && <Ionicons name="checkmark" size={16} color="#fff" />}
                            </View>
                            <Text style={styles.checkboxLabel}>تطبيق على جميع الأيام</Text>
                          </TouchableOpacity>
                        </View>
                      )}
                      
                      {days.map((day) => {
                        const isEnabled = enabledDays.has(day.key);
                        const schedule = editingSchedule[day.key];
                        const startTime = parseTime(schedule?.start || "09:00");
                        const endTime = parseTime(schedule?.end || "18:00");
                        
                        return (
                          <View key={day.key} style={styles.scheduleDayRow}>
                            <View style={styles.scheduleDayHeader}>
                              <Text style={styles.scheduleDayLabel}>{day.label}</Text>
                              <TouchableOpacity
                                onPress={() => toggleDay(day.key)}
                                style={styles.dayToggleContainer}
                              >
                                <View style={[styles.dayToggle, isEnabled && styles.dayToggleActive]}>
                                  <View style={[styles.dayToggleCircle, isEnabled && styles.dayToggleCircleActive]} />
                                </View>
                              </TouchableOpacity>
                            </View>
                            
                            {isEnabled && (
                              <View style={styles.scheduleTimeInputs}>
                                {/* Start Time - First */}
                                <View style={styles.scheduleTimeInput}>
                                  <Text style={styles.scheduleTimeLabel}>من</Text>
                                  <TouchableOpacity
                                    style={styles.timeButton}
                                    onPress={() => {
                                      const currentTime = applyToAll ? applyToAllStartTime : startTime;
                                      setTempHour(currentTime.hour);
                                      setTempMinute(currentTime.minute);
                                      setEditingTime({ day: day.key, field: "start" });
                                      setShowTimePickerModal(true);
                                    }}
                                  >
                                    <Text style={styles.timeButtonText}>
                                      {formatTime(
                                        applyToAll ? applyToAllStartTime.hour : startTime.hour,
                                        applyToAll ? applyToAllStartTime.minute : startTime.minute
                                      )}
                                    </Text>
                                    <Ionicons name="time-outline" size={20} color={ACCENT} />
                                  </TouchableOpacity>
                                </View>
                                
                                {/* End Time - Second */}
                                <View style={styles.scheduleTimeInput}>
                                  <Text style={styles.scheduleTimeLabel}>إلى</Text>
                                  <TouchableOpacity
                                    style={styles.timeButton}
                                    onPress={() => {
                                      const currentTime = applyToAll ? applyToAllEndTime : endTime;
                                      setTempHour(currentTime.hour);
                                      setTempMinute(currentTime.minute);
                                      setEditingTime({ day: day.key, field: "end" });
                                      setShowTimePickerModal(true);
                                    }}
                                  >
                                    <Text style={styles.timeButtonText}>
                                      {formatTime(
                                        applyToAll ? applyToAllEndTime.hour : endTime.hour,
                                        applyToAll ? applyToAllEndTime.minute : endTime.minute
                                      )}
                                    </Text>
                                    <Ionicons name="time-outline" size={20} color={ACCENT} />
                                  </TouchableOpacity>
                                </View>
                              </View>
                            )}
                          </View>
                        );
                      })}
                    </View>

                    {/* Off Periods */}
                    <View style={[styles.employeeField, { marginTop: 24 }]}>
                      <View style={styles.offPeriodsHeader}>
                        <Text style={styles.employeeLabel}>الإجازات</Text>
                        <TouchableOpacity
                          style={styles.addOffPeriodIconBtn}
                          onPress={() => {
                            console.log("🔓 Add vacation button pressed");
                            console.log("🔓 Current showOffPeriodModal:", showOffPeriodModal);
                            openAddOffPeriodModal();
                            console.log("🔓 After calling openAddOffPeriodModal");
                          }}
                        >
                          <Ionicons name="add-circle" size={24} color={ACCENT} />
                        </TouchableOpacity>
                      </View>
                      
                      {editingOffPeriods.length === 0 ? (
                        <View style={styles.emptyOffPeriods}>
                          <Ionicons name="calendar-outline" size={40} color="#ccc" />
                          <Text style={styles.emptyOffPeriodsText}>لا توجد إجازات محددة</Text>
                        </View>
                      ) : (
                        <View style={styles.offPeriodsList}>
                          {editingOffPeriods.map((period, index) => (
                            <TouchableOpacity 
                              key={index} 
                              style={styles.offPeriodItem}
                              onPress={() => openEditOffPeriodModal(index)}
                              activeOpacity={0.7}
                            >
                              <View style={styles.offPeriodItemRight}>
                                <Ionicons name="calendar-outline" size={18} color={ACCENT} />
                                <Text style={styles.offPeriodItemText}>
                                  {"date" in period
                                    ? new Date(period.date + "T00:00:00").toLocaleDateString('en-US')
                                    : `${new Date(period.startDate + "T00:00:00").toLocaleDateString('en-US')} - ${new Date(period.endDate + "T00:00:00").toLocaleDateString('en-US')}`}
                                </Text>
                              </View>
                              <View style={styles.offPeriodItemActions}>
                                <TouchableOpacity
                                  style={styles.offPeriodIconButton}
                                  onPress={(event) => {
                                    event.stopPropagation();
                                    openEditOffPeriodModal(index);
                                  }}
                                >
                                  <Ionicons name="create-outline" size={18} color={ACCENT} />
                                </TouchableOpacity>
                                <TouchableOpacity
                                  style={styles.offPeriodIconButton}
                                  onPress={(event) => {
                                    event.stopPropagation();
                                    deleteOffPeriod(index);
                                  }}
                                >
                                  <Ionicons name="trash-outline" size={18} color="#e74c3c" />
                                </TouchableOpacity>
                              </View>
                            </TouchableOpacity>
                          ))}
                        </View>
                      )}
                    </View>

                    {/* Save Button */}
                    <TouchableOpacity
                      style={[styles.saveEmployeeBtn, savingEmployee && styles.saveEmployeeBtnDisabled]}
                      onPress={handleSaveEmployee}
                      disabled={savingEmployee}
                    >
                      <Text style={styles.saveEmployeeBtnText}>
                        {savingEmployee ? "جاري الحفظ..." : "حفظ التغييرات"}
                      </Text>
                    </TouchableOpacity>
                  </>
                ) : (
                  <View style={styles.modalLoading}>
                    <Text style={styles.modalText}>لا توجد بيانات متاحة</Text>
                  </View>
                )}
              </ScrollView>
            </View>
          </Modal>

          {/* Time Picker Modal */}
          <Modal
            visible={showTimePickerModal}
            transparent={true}
            animationType="fade"
            onRequestClose={() => setShowTimePickerModal(false)}
          >
            <TouchableOpacity
              style={styles.timePickerOverlay}
              activeOpacity={1}
              onPress={() => {
                saveTime();
              }}
            >
              <View style={styles.timePickerContent}>
                <View style={styles.timePickerHeader}>
                  <Text style={styles.timePickerTitle}>اختر الوقت</Text>
                  <TouchableOpacity onPress={saveTime}>
                    <Ionicons name="checkmark" size={24} color={ACCENT} />
                  </TouchableOpacity>
                </View>
                <View style={styles.timePickerBody}>
                  <View style={styles.timePickerRow}>
                    <Text style={styles.timePickerLabel}>الساعة:</Text>
                    <View style={styles.timePickerScroll}>
                      {Array.from({ length: 24 }, (_, i) => i).map((hour) => (
                        <TouchableOpacity
                          key={hour}
                          style={[
                            styles.timePickerOption,
                            tempHour === hour && styles.timePickerOptionSelected,
                          ]}
                          onPress={() => setTempHour(hour)}
                        >
                          <Text
                            style={[
                              styles.timePickerOptionText,
                              tempHour === hour && styles.timePickerOptionTextSelected,
                            ]}
                          >
                            {hour.toString().padStart(2, "0")}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  </View>
                  <View style={styles.timePickerRow}>
                    <Text style={styles.timePickerLabel}>الدقيقة:</Text>
                    <View style={styles.timePickerScroll}>
                      {[0, 15, 30, 45].map((minute) => (
                        <TouchableOpacity
                          key={minute}
                          style={[
                            styles.timePickerOption,
                            tempMinute === minute && styles.timePickerOptionSelected,
                          ]}
                          onPress={() => setTempMinute(minute)}
                        >
                          <Text
                            style={[
                              styles.timePickerOptionText,
                              tempMinute === minute && styles.timePickerOptionTextSelected,
                            ]}
                          >
                            {minute.toString().padStart(2, "0")}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  </View>
                </View>
              </View>
            </TouchableOpacity>
          </Modal>

          {/* Off Period Modal - Separate Modal with higher z-index */}
          <Modal
            visible={showOffPeriodModal && showEmployeeAccountModal}
            transparent={true}
            animationType="slide"
            onRequestClose={closeOffPeriodModal}
          >
            <View style={styles.offPeriodModalOverlay}>
              <View style={styles.offPeriodModalContent}>
                <ScrollView 
                  contentContainerStyle={{ paddingBottom: 24, paddingHorizontal: 16 }}
                  showsVerticalScrollIndicator={true}
                >
                  <View style={styles.modalHeader}>
                    <Text style={styles.modalTitle}>
                      {editingOffPeriodIndex !== null ? "تعديل الإجازة" : "إضافة إجازة"}
                    </Text>
                    <TouchableOpacity onPress={closeOffPeriodModal}>
                      <Ionicons name="close" size={24} color="#666" />
                    </TouchableOpacity>
                  </View>
                  {/* Off Period Type Selector */}
                  <View style={styles.offPeriodTypeSelector}>
                    <TouchableOpacity
                      style={[
                        styles.offPeriodTypeButton,
                        offPeriodType === "single" && styles.offPeriodTypeButtonActive,
                      ]}
                      onPress={() => setOffPeriodType("single")}
                    >
                      <Text
                        style={[
                          styles.offPeriodTypeButtonText,
                          offPeriodType === "single" && styles.offPeriodTypeButtonTextActive,
                        ]}
                      >
                        يوم واحد
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[
                        styles.offPeriodTypeButton,
                        offPeriodType === "range" && styles.offPeriodTypeButtonActive,
                      ]}
                      onPress={() => setOffPeriodType("range")}
                    >
                      <Text
                        style={[
                          styles.offPeriodTypeButtonText,
                          offPeriodType === "range" && styles.offPeriodTypeButtonTextActive,
                        ]}
                      >
                        فترة
                      </Text>
                    </TouchableOpacity>
                  </View>

                  {/* Single Date Input */}
                  {offPeriodType === "single" && (
                    <View style={[styles.field, { alignItems: 'flex-start' }]}>
                      <Text style={styles.label}>التاريخ</Text>
                      <TouchableOpacity
                        style={styles.dateButton}
                        onPress={() => setShowSingleDatePicker(true)}
                      >
                        <Text style={styles.dateButtonText}>
                          {singleOffDate
                            ? singleOffDate.toLocaleDateString('en-US')
                            : 'اختر التاريخ'}
                        </Text>
                        <Ionicons name="calendar-outline" size={20} color={ACCENT} />
                      </TouchableOpacity>
                      {showSingleDatePicker && (
                        Platform.OS === "ios" ? (
                          <Modal
                            visible={showSingleDatePicker}
                            transparent={true}
                            animationType="slide"
                            onRequestClose={() => setShowSingleDatePicker(false)}
                          >
                            <TouchableOpacity 
                              style={styles.datePickerModalOverlay}
                              activeOpacity={1}
                              onPress={() => setShowSingleDatePicker(false)}
                            >
                              <TouchableOpacity 
                                style={styles.datePickerModalContent}
                                activeOpacity={1}
                                onPress={(e) => e.stopPropagation()}
                              >
                                <View style={styles.datePickerModalHeader}>
                                  <Text style={styles.datePickerModalTitle}>اختر التاريخ</Text>
                                  <TouchableOpacity onPress={() => setShowSingleDatePicker(false)}>
                                    <Ionicons name="checkmark" size={24} color={ACCENT} />
                                  </TouchableOpacity>
                                </View>
                                <DateTimePicker
                                  value={singleOffDate || getTodayAtMidnight()}
                                  mode="date"
                                  display="spinner"
                                  minimumDate={getTodayAtMidnight()}
                                  onChange={(event, selectedDate) => {
                                    if (selectedDate) {
                                      const today = getTodayAtMidnight();
                                      const selected = new Date(selectedDate);
                                      selected.setHours(0, 0, 0, 0);
                                      if (selected >= today) {
                                        setSingleOffDate(selectedDate);
                                      }
                                    }
                                  }}
                                  style={styles.datePickerIOS}
                                />
                              </TouchableOpacity>
                            </TouchableOpacity>
                          </Modal>
                        ) : (
                          <DateTimePicker
                            value={singleOffDate || getTodayAtMidnight()}
                            mode="date"
                            display="default"
                            minimumDate={getTodayAtMidnight()}
                            onChange={(event, selectedDate) => {
                              setShowSingleDatePicker(false);
                              if (event.type === "set" && selectedDate) {
                                const today = getTodayAtMidnight();
                                const selected = new Date(selectedDate);
                                selected.setHours(0, 0, 0, 0);
                                if (selected >= today) {
                                  setSingleOffDate(selectedDate);
                                }
                              }
                            }}
                          />
                        )
                      )}
                    </View>
                  )}

                  {/* Date Range Input */}
                  {offPeriodType === "range" && (
                    <View>
                      <View style={[styles.field, { alignItems: 'flex-start' }]}>
                        <Text style={styles.label}>تاريخ البداية</Text>
                        <TouchableOpacity
                          style={styles.dateButton}
                          onPress={() => setShowRangeStartPicker(true)}
                        >
                          <Text style={styles.dateButtonText}>
                            {rangeStartDate
                              ? rangeStartDate.toLocaleDateString('en-US')
                              : 'اختر تاريخ البداية'}
                          </Text>
                          <Ionicons name="calendar-outline" size={20} color={ACCENT} />
                        </TouchableOpacity>
                        {showRangeStartPicker && (
                          Platform.OS === "ios" ? (
                            <Modal
                              visible={showRangeStartPicker}
                              transparent={true}
                              animationType="slide"
                              onRequestClose={() => setShowRangeStartPicker(false)}
                            >
                              <TouchableOpacity 
                                style={styles.datePickerModalOverlay}
                                activeOpacity={1}
                                onPress={() => setShowRangeStartPicker(false)}
                              >
                                <TouchableOpacity 
                                  style={styles.datePickerModalContent}
                                  activeOpacity={1}
                                  onPress={(e) => e.stopPropagation()}
                                >
                                  <View style={styles.datePickerModalHeader}>
                                    <Text style={styles.datePickerModalTitle}>تاريخ البداية</Text>
                                    <TouchableOpacity onPress={() => setShowRangeStartPicker(false)}>
                                      <Ionicons name="checkmark" size={24} color={ACCENT} />
                                    </TouchableOpacity>
                                  </View>
                                  <DateTimePicker
                                    value={rangeStartDate || getTodayAtMidnight()}
                                    mode="date"
                                    display="spinner"
                                    minimumDate={getTodayAtMidnight()}
                                    onChange={(event, selectedDate) => {
                                      if (selectedDate) {
                                        const today = getTodayAtMidnight();
                                        const selected = new Date(selectedDate);
                                        selected.setHours(0, 0, 0, 0);
                                        if (selected >= today) {
                                          setRangeStartDate(selectedDate);
                                        }
                                      }
                                    }}
                                    style={styles.datePickerIOS}
                                  />
                                </TouchableOpacity>
                              </TouchableOpacity>
                            </Modal>
                          ) : (
                            <DateTimePicker
                              value={rangeStartDate || getTodayAtMidnight()}
                              mode="date"
                              display="default"
                              minimumDate={getTodayAtMidnight()}
                              onChange={(event, selectedDate) => {
                                setShowRangeStartPicker(false);
                                if (event.type === "set" && selectedDate) {
                                  const today = getTodayAtMidnight();
                                  const selected = new Date(selectedDate);
                                  selected.setHours(0, 0, 0, 0);
                                  if (selected >= today) {
                                    setRangeStartDate(selectedDate);
                                  }
                                }
                              }}
                            />
                          )
                        )}
                      </View>
                      <View style={[styles.field, { alignItems: 'flex-start' }]}>
                        <Text style={styles.label}>تاريخ النهاية</Text>
                        <TouchableOpacity
                          style={styles.dateButton}
                          onPress={() => setShowRangeEndPicker(true)}
                        >
                          <Text style={styles.dateButtonText}>
                            {rangeEndDate
                              ? rangeEndDate.toLocaleDateString('en-US')
                              : 'اختر تاريخ النهاية'}
                          </Text>
                          <Ionicons name="calendar-outline" size={20} color={ACCENT} />
                        </TouchableOpacity>
                        {showRangeEndPicker && (
                          Platform.OS === "ios" ? (
                            <Modal
                              visible={showRangeEndPicker}
                              transparent={true}
                              animationType="slide"
                              onRequestClose={() => setShowRangeEndPicker(false)}
                            >
                              <TouchableOpacity 
                                style={styles.datePickerModalOverlay}
                                activeOpacity={1}
                                onPress={() => setShowRangeEndPicker(false)}
                              >
                                <TouchableOpacity 
                                  style={styles.datePickerModalContent}
                                  activeOpacity={1}
                                  onPress={(e) => e.stopPropagation()}
                                >
                                  <View style={styles.datePickerModalHeader}>
                                    <Text style={styles.datePickerModalTitle}>تاريخ النهاية</Text>
                                    <TouchableOpacity onPress={() => setShowRangeEndPicker(false)}>
                                      <Ionicons name="checkmark" size={24} color={ACCENT} />
                                    </TouchableOpacity>
                                  </View>
                                  <DateTimePicker
                                    value={rangeEndDate || getTodayAtMidnight()}
                                    mode="date"
                                    display="spinner"
                                    minimumDate={rangeStartDate ? (() => {
                                      const start = new Date(rangeStartDate);
                                      start.setHours(0, 0, 0, 0);
                                      return start;
                                    })() : getTodayAtMidnight()}
                                    onChange={(event, selectedDate) => {
                                      if (selectedDate) {
                                        const today = getTodayAtMidnight();
                                        const minDate = rangeStartDate ? (() => {
                                          const start = new Date(rangeStartDate);
                                          start.setHours(0, 0, 0, 0);
                                          return start;
                                        })() : today;
                                        const selected = new Date(selectedDate);
                                        selected.setHours(0, 0, 0, 0);
                                        if (selected >= minDate) {
                                          setRangeEndDate(selectedDate);
                                        }
                                      }
                                    }}
                                    style={styles.datePickerIOS}
                                  />
                                </TouchableOpacity>
                              </TouchableOpacity>
                            </Modal>
                          ) : (
                            <DateTimePicker
                              value={rangeEndDate || getTodayAtMidnight()}
                              mode="date"
                              display="default"
                              minimumDate={rangeStartDate ? (() => {
                                const start = new Date(rangeStartDate);
                                start.setHours(0, 0, 0, 0);
                                return start;
                              })() : getTodayAtMidnight()}
                              onChange={(event, selectedDate) => {
                                setShowRangeEndPicker(false);
                                if (event.type === "set" && selectedDate) {
                                  const today = getTodayAtMidnight();
                                  const minDate = rangeStartDate ? (() => {
                                    const start = new Date(rangeStartDate);
                                    start.setHours(0, 0, 0, 0);
                                    return start;
                                  })() : today;
                                  const selected = new Date(selectedDate);
                                  selected.setHours(0, 0, 0, 0);
                                  if (selected >= minDate) {
                                    setRangeEndDate(selectedDate);
                                  }
                                }
                              }}
                            />
                          )
                        )}
                      </View>
                    </View>
                  )}

                  <View style={styles.modalActions}>
                    <TouchableOpacity style={styles.cancelBtn} onPress={closeOffPeriodModal}>
                      <Text style={styles.cancelBtnText}>إلغاء</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[
                        styles.saveBtn,
                        (offPeriodType === "single" && !singleOffDate) ||
                        (offPeriodType === "range" && (!rangeStartDate || !rangeEndDate))
                          ? styles.saveBtnDisabled
                          : null,
                      ]}
                      onPress={saveOffPeriod}
                      disabled={
                        (offPeriodType === "single" && !singleOffDate) ||
                        (offPeriodType === "range" && (!rangeStartDate || !rangeEndDate))
                      }
                    >
                      <Text style={styles.saveBtnText}>حفظ</Text>
                    </TouchableOpacity>
                  </View>
                </ScrollView>
              </View>
            </View>
          </Modal>
        </>
      )}

      {/* Status Update Modal - MUST be outside all conditionals to always render */}
      <StatusModal
        visible={statusModalVisible}
        event={selectedEventForStatus}
        onClose={() => setStatusModalVisible(false)}
        formatEventDate={formatEventDate}
        formatTimeRange={formatTimeRange}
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
      onShow={() => {
        console.log("✅ Off Period Modal is now visible");
        console.log("✅ visible prop:", visible);
      }}
      onDismiss={() => {
        console.log("❌ Off Period Modal dismissed");
      }}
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
    backgroundColor: "#ffffff",
  },
  content: {
    padding: 16,
    paddingBottom: 24,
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
  },
  logoContainer: {
    alignItems: "center",
    marginBottom: 16,
  },
  headerTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
  },
  greetingSection: {
    flex: 1,
  },
  greeting: {
    fontFamily: "NotoNaskhArabic_400Regular",
    fontSize: 14,
    color: "#666",
    marginBottom: 4,
  },
  name: {
    fontFamily: "NotoNaskhArabic_700Bold",
    fontSize: 24,
    color: "#241b49",
    marginBottom: 8,
  },
  heroSubtitle: {
    fontFamily: "NotoNaskhArabic_400Regular",
    fontSize: 12,
    color: "#7a7091",
    marginTop: 2,
  },
  manageAccountButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 4,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: "rgba(152, 132, 180, 0.1)",
    borderWidth: 1,
    borderColor: "rgba(152, 132, 180, 0.3)",
  },
  manageAccountText: {
    fontSize: 13,
    fontFamily: "NotoNaskhArabic_500Medium",
    color: ACCENT,
  },
  profileSection: {
    marginRight: 12,
  },
  profileImageContainer: {
    position: "relative",
  },
  profileImage: {
    width: 52,
    height: 52,
    borderRadius: 26,
  },
  profileImagePlaceholder: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: "rgba(152, 132, 180, 0.5)",
    justifyContent: "center",
    alignItems: "center",
  },
  quickStatsRow: {
    /** LTR + row-reverse: أول عنصر في الكود (مواعيد اليوم) يظهر يمين الشاشة بثبات */
    direction: "ltr",
    flexDirection: "row-reverse",
    gap: 10,
    marginBottom: 12,
    alignItems: "stretch",
  },
  quickStatCard: {
    flex: 1,
    /** يمنع تسرب نص العنوان من عمود إلى الآخر داخل صف flex */
    minWidth: 0,
    flexDirection: "column",
    alignItems: "stretch",
    justifyContent: "flex-start",
    backgroundColor: "#f7f5fb",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#ece6f5",
    paddingHorizontal: 12,
    paddingVertical: 12,
    minHeight: 84,
    overflow: "visible",
  },
  /** عمود LTR مع محاذاة لليمين البصري — يتجاوز اختلافات RTL في React Native */
  quickStatInner: {
    width: "100%",
    direction: "ltr",
    flexDirection: "column",
    alignItems: "flex-end",
  },
  quickStatLabel: {
    fontFamily: "NotoNaskhArabic_500Medium",
    fontSize: 12,
    color: "#6b5a84",
    marginBottom: 6,
    writingDirection: "rtl",
    textAlign: "right",
    maxWidth: "100%",
  },
  quickStatValueWrap: {
    alignSelf: "flex-end",
    minHeight: 32,
    justifyContent: "center",
    overflow: "visible",
    maxWidth: "100%",
  },
  quickStatValue: {
    fontFamily: "NotoNaskhArabic_700Bold",
    fontSize: 22,
    color: "#241b49",
    lineHeight: 30,
    writingDirection: "rtl",
    textAlign: "right",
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
    backgroundColor: "#f7f5fb",
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: "#ebe3f6",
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
  nextAppointmentCard: {
    backgroundColor: "#ffffff",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#e9e3f3",
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 14,
    shadowColor: "#000",
    shadowOpacity: 0.03,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 4,
    elevation: 1,
  },
  nextAppointmentTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 6,
  },
  nextAppointmentLabel: {
    fontFamily: "NotoNaskhArabic_500Medium",
    fontSize: 12,
    color: "#7b6a98",
  },
  nextAppointmentClient: {
    fontFamily: "NotoNaskhArabic_700Bold",
    fontSize: 16,
    color: "#241b49",
    marginBottom: 4,
  },
  nextAppointmentMetaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  nextAppointmentMetaText: {
    fontFamily: "NotoNaskhArabic_500Medium",
    fontSize: 12,
    color: "#6b5a84",
  },
  card: {
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: "#eceaf3",
    shadowColor: "#000",
    shadowOpacity: 0.04,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 6,
    elevation: 1,
  },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
  },
  cardTitle: {
    fontFamily: "NotoNaskhArabic_700Bold",
    fontSize: 18,
    color: "#241b49",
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
    padding: 12,
    backgroundColor: "#ffffff",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#e8e8e8",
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
    color: "#241b49",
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
    color: "#241b49",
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
    color: "#241b49",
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
    color: "#241b49",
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
    textAlign: "right",
  },
  modalText: {
    fontSize: 16,
    fontFamily: "NotoNaskhArabic_400Regular",
    color: "#666",
    marginBottom: 8,
    textAlign: "right",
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
    textAlign: "right",
  },
  profileValue: {
    fontFamily: "NotoNaskhArabic_500Medium",
    fontSize: 16,
    color: "#241b49",
    textAlign: "right",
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
    color: "#241b49",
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
    textAlign: "right",
  },
  employeeInput: {
    borderWidth: 1,
    borderColor: "#e0e0e0",
    borderRadius: 12,
    padding: 14,
    fontSize: 16,
    fontFamily: "NotoNaskhArabic_400Regular",
    backgroundColor: "#fff",
    textAlign: "right",
  },
  employeeHint: {
    fontFamily: "NotoNaskhArabic_400Regular",
    fontSize: 12,
    color: "#999",
    marginTop: 6,
    textAlign: "right",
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
    textAlign: "right",
  },
  accountTypeDescription: {
    fontFamily: "NotoNaskhArabic_400Regular",
    fontSize: 13,
    color: "#666",
    textAlign: "right",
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
    textAlign: "right",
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
    textAlign: "right",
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
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 2,
    elevation: 2,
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
    textAlign: "right",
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
    textAlign: "right",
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
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 1,
    },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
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
    color: "#241b49",
  },
  field: {
    marginBottom: 20,
  },
  label: {
    fontFamily: "NotoNaskhArabic_600SemiBold",
    fontSize: 14,
    color: "#333",
    marginBottom: 8,
    textAlign: "right",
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
    textAlign: "right",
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
    textAlign: "right",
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
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 10, // For Android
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
    color: '#241b49',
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
