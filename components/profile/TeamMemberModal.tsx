import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  TextInput,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  Pressable,
  Alert,
  Modal,
  Image,
  ActivityIndicator,
  Platform,
} from "react-native";
import { useFonts, NotoNaskhArabic_400Regular, NotoNaskhArabic_500Medium, NotoNaskhArabic_600SemiBold, NotoNaskhArabic_700Bold } from "@expo-google-fonts/noto-naskh-arabic";
import { Ionicons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import { useAuth } from "../../context/AuthContext";
import { usePermissions } from "../../hooks/usePermissions";
import { stylistFirebaseService } from "../../lib/stylist/firebase-service";
import type { StylistTeamMember } from "../../lib/stylist/types";
// Use Firestore API instead of mock
import { providerFirebaseApi as providerApi } from "../../lib/provider/firebase-provider-api";
import { httpsCallable } from "firebase/functions";
import { functions } from "../../lib/firebase";
import type { ProviderProfile, ServiceWithDuration } from "../../lib/provider/types";
import { normalizeArabicDigits as normArDigits } from "../../lib/arabicDigits";
import { formatGregorianDate } from "../../lib/utils";
import { AppHeader } from "../../components/ui";
import { SafeAreaView } from "react-native-safe-area-context";
import { DesignSystem } from "../../utils/designSystem";
import { pickImage, uploadImage, validateImageSize, formatFileSize } from "../../lib/storage/image-upload";
import LocationPicker from "../../components/LocationPicker";
import { Picker } from "@react-native-picker/picker";
import DateTimePicker from '@react-native-community/datetimepicker';
import {
  createService,
  updateService,
  deleteService,
  getAllServices,
  getServiceById,
  calculateDiscountPercentage,
  calculateDiscountedPrice,
  applyDiscountToRangeBounds,
} from '../../lib/services/firebase-service';
import type { ServiceDocument } from '../../lib/services/types';

const ACCENT = DesignSystem.colors.primary;


import { styles } from './profile-styles';
import { CustomTextInput } from "../../components/ui/CustomTextInput";


// Team Member Modal Component
export function TeamMemberModal({
  visible,
  member,
  isAddingSelf = false,
  stylistId,
  accountOwnerDefaultName = "",
  accountOwnerFirebaseUid,
  onSave,
  onCancel,
  onUploadPhoto,
  uploadingPhoto,
  availableServiceGroups,
  onDelete,
}: {
  visible: boolean;
  member: {
    id: string;
    name: string;
    role: string;
    employeeRole?: "admin" | "employee";
    photo?: string | null;
    scheduleTemplate?: { [day: string]: { start: string; end: string } };
    serviceTags?: string[];
    offPeriods?: Array<
      | { date: string }
      | { startDate: string; endDate: string }
    >;
    inviteCredentials?: {
      username: string;
      password: string;
      inviteLink?: string;
    };
  } | null;
  stylistId: string;
  accountOwnerDefaultName?: string;
  accountOwnerFirebaseUid?: string;
  onSave: (member: {
    id: string;
    name: string;
    role: string;
    employeeRole?: "admin" | "employee";
    photo?: string | null;
    scheduleTemplate?: { [day: string]: { start: string; end: string } };
    serviceTags?: string[];
    offPeriods?: Array<
      | { date: string }
      | { startDate: string; endDate: string }
    >;
    inviteCredentials?: {
      username: string;
      password: string;
      inviteLink?: string;
    };
    firebaseUid?: string;
  }) => void;
  onCancel: () => void;
  onUploadPhoto: (memberId: string, imageUri: string) => Promise<string>;
  uploadingPhoto: string | null;
  availableServiceGroups: string[];
  onDelete?: (memberId: string, memberName: string) => void;
}) {
  const [name, setName] = useState(member?.name || "");
  const [role, setRole] = useState(member?.role || "");
  const [employeeRole, setEmployeeRole] = useState<"admin" | "employee">(
    isAddingSelf ? "admin" : (member?.employeeRole || "employee")
  );
  const [photo, setPhoto] = useState<string | null>(member?.photo || null);
  const [serviceTags, setServiceTags] = useState<string[]>(member?.serviceTags || []);
  const [inviteCredentials, setInviteCredentials] = useState<{
    username: string;
    password: string;
    firebaseUid?: string;
    inviteLink?: string;
  } | null>(member?.inviteCredentials || null);
  const [showInviteCredentials, setShowInviteCredentials] = useState(false);
  const [generatingCredentials, setGeneratingCredentials] = useState(false);
  const [employeeRoleDropdownOpen, setEmployeeRoleDropdownOpen] = useState(false);
  const [scheduleTemplate, setScheduleTemplate] = useState<{ [day: string]: { start: string; end: string } }>(
    member?.scheduleTemplate || {}
  );
  const [offPeriods, setOffPeriods] = useState<Array<
    | { date: string }
    | { startDate: string; endDate: string }
  >>(member?.offPeriods || []);
  
  // Track which days are enabled (working days)
  const [enabledDays, setEnabledDays] = useState<Set<string>>(() => {
    const enabled = new Set<string>();
    if (member?.scheduleTemplate) {
      Object.keys(member.scheduleTemplate).forEach(day => {
        if (member.scheduleTemplate?.[day]?.start && member.scheduleTemplate?.[day]?.end) {
          enabled.add(day);
        }
      });
    }
    return enabled;
  });
  
  // Apply to all checkbox state
  const [applyToAll, setApplyToAll] = useState(false);
  const [applyToAllStartTime, setApplyToAllStartTime] = useState({ hour: 9, minute: 0 });
  const [applyToAllEndTime, setApplyToAllEndTime] = useState({ hour: 18, minute: 0 });
  
  // Time picker modal state
  const [showTimePickerModal, setShowTimePickerModal] = useState(false);
  const [editingTime, setEditingTime] = useState<{
    day: string;
    field: "start" | "end";
  } | null>(null);
  const [tempHour, setTempHour] = useState(9);
  const [tempMinute, setTempMinute] = useState(0);
  
  // Off periods state
  const [showOffPeriodModal, setShowOffPeriodModal] = useState(false);
  const [editingOffPeriodIndex, setEditingOffPeriodIndex] = useState<number | null>(null);
  const [offPeriodType, setOffPeriodType] = useState<"single" | "range">("single");
  const [singleOffDate, setSingleOffDate] = useState<Date | null>(null);
  const [showSingleDatePicker, setShowSingleDatePicker] = useState(false);
  const [rangeStartDate, setRangeStartDate] = useState<Date | null>(null);
  const [rangeEndDate, setRangeEndDate] = useState<Date | null>(null);
  const [showRangeStartPicker, setShowRangeStartPicker] = useState(false);
  const [showRangeEndPicker, setShowRangeEndPicker] = useState(false);

  const days = [
    { key: "sunday", label: "الأحد" },
    { key: "monday", label: "الاثنين" },
    { key: "tuesday", label: "الثلاثاء" },
    { key: "wednesday", label: "الأربعاء" },
    { key: "thursday", label: "الخميس" },
    { key: "friday", label: "الجمعة" },
    { key: "saturday", label: "السبت" },
  ];

  useEffect(() => {
    if (member) {
      setName(member.name || "");
      setRole(member.role || "");
      setEmployeeRole(isAddingSelf ? "admin" : (member.employeeRole || "employee"));
      setPhoto(member.photo || null);
      setScheduleTemplate(member.scheduleTemplate || {});
      setServiceTags(member.serviceTags || []);
      setOffPeriods(member.offPeriods || []);
      setInviteCredentials(member.inviteCredentials || null);
      setShowInviteCredentials(!!member.inviteCredentials);
      // Update enabled days
      const enabled = new Set<string>();
      if (member.scheduleTemplate) {
        Object.keys(member.scheduleTemplate).forEach(day => {
          if (member.scheduleTemplate?.[day]?.start && member.scheduleTemplate?.[day]?.end) {
            enabled.add(day);
          }
        });
      }
      setEnabledDays(enabled);
    } else if (isAddingSelf) {
      setName(accountOwnerDefaultName || "");
      setRole("صاحبة الحساب");
      setEmployeeRole("admin");
      setPhoto(null);
      setScheduleTemplate({});
      setServiceTags([]);
      setOffPeriods([]);
      setEnabledDays(new Set());
      setApplyToAll(false);
      setSingleOffDate(null);
      setRangeStartDate(null);
      setRangeEndDate(null);
      setOffPeriodType("single");
      setInviteCredentials(null);
      setShowInviteCredentials(false);
    } else {
      setName("");
      setRole("");
      setEmployeeRole("employee");
      setPhoto(null);
      setScheduleTemplate({});
      setServiceTags([]);
      setOffPeriods([]);
      setEnabledDays(new Set());
      setApplyToAll(false);
      setSingleOffDate(null);
      setRangeStartDate(null);
      setRangeEndDate(null);
      setOffPeriodType("single");
      setInviteCredentials(null);
      setShowInviteCredentials(false);
    }
  }, [member, visible, isAddingSelf, accountOwnerDefaultName]);
  
  const toggleDay = (dayKey: string) => {
    const newEnabled = new Set(enabledDays);
    if (newEnabled.has(dayKey)) {
      // Disable day - remove from schedule
      newEnabled.delete(dayKey);
      const newSchedule = { ...scheduleTemplate };
      delete newSchedule[dayKey];
      setScheduleTemplate(newSchedule);
    } else {
      // Enable day - add default times
      newEnabled.add(dayKey);
      setScheduleTemplate({
        ...scheduleTemplate,
        [dayKey]: {
          start: "09:00",
          end: "18:00",
        },
      });
    }
    setEnabledDays(newEnabled);
  };

  const toggleServiceTag = (tag: string) => {
    const newTags = serviceTags.includes(tag)
      ? serviceTags.filter(t => t !== tag)
      : [...serviceTags, tag];
    setServiceTags(newTags);
  };

  // Generate invite credentials by calling Cloud Function
  const generateInviteCredentials = async () => {
    // Validate required data
    if (!member?.id && !name.trim()) {
      Alert.alert("خطأ", "يجب إدخال اسم العضو أولاً");
      return;
    }

    if (!stylistId) {
      Alert.alert("خطأ", "معرف الصالون غير موجود");
      return;
    }

    // Generate team member ID if not exists (for new members)
    const teamMemberId = member?.id || `team_${Date.now()}`;

    // Generate a clean username from the employee's name
    // Convert Arabic to English transliteration or use first letters
    // For Arabic names, we'll use a simple approach: first name + last 4 digits of ID
    let username = '';
    
    // Try to extract a simple username from the name
    const nameParts = name.trim().split(/\s+/);
    if (nameParts.length > 0) {
      // Use first name, remove Arabic, keep only English letters/numbers
      const firstName = nameParts[0]
        .toLowerCase()
        .replace(/[^a-z0-9]/g, '')
        .substring(0, 10);
      username = firstName || 'employee';
    } else {
      username = 'employee';
    }
    
    // Add short ID to make it unique
    const shortId = teamMemberId.replace(/[^0-9]/g, '').slice(-4) || Math.floor(Math.random() * 1000).toString();
    const email = `${username}${shortId}@zaina-app.com`;

    try {
      setGeneratingCredentials(true);

      // Call Cloud Function to create employee
      const createEmployeeFn = httpsCallable(functions, 'createEmployee');
      const result = await createEmployeeFn({
        email: email,
        teamMemberId: teamMemberId,
        stylistId: stylistId,
        employeeRole: employeeRole,
        teamMemberName: name.trim(),
      });

      const data = result.data as {
        success: boolean;
        email: string;
        password: string;
        firebaseUid: string;
      };

      if (data.success) {
        // Store credentials (password shown once, never stored in Firestore)
        const credentials = {
          username: data.email,
          password: data.password, // Only in memory, never persisted
          firebaseUid: data.firebaseUid,
          inviteLink: `https://app.zaina.com/invite/${teamMemberId}`,
        };

        setInviteCredentials(credentials);
        setShowInviteCredentials(true);

        Alert.alert(
          "نجح",
          `تم إنشاء حساب الموظف بنجاح\n\nالبريد: ${data.email}\nكلمة المرور: ${data.password}\n\n⚠️ احفظي كلمة المرور الآن، لن تظهر مرة أخرى`,
          [{ text: "موافق" }]
        );
      }
    } catch (error: any) {
      console.error('Error creating employee:', error);
      
      let errorMessage = "فشل إنشاء حساب الموظف";
      if (error.code === 'already-exists') {
        errorMessage = "البريد الإلكتروني مسجل مسبقاً. يرجى المحاولة مرة أخرى.";
      } else if (error.code === 'permission-denied') {
        errorMessage = "ليس لديكِ صلاحية لإنشاء موظفين";
      } else if (error.code === 'unauthenticated') {
        errorMessage = "يجب تسجيل الدخول أولاً";
      } else if (error.message) {
        errorMessage = error.message;
      }
      
      Alert.alert("خطأ", errorMessage);
    } finally {
      setGeneratingCredentials(false);
    }
  };

  const handleSave = () => {
    if (!name.trim() || !role.trim()) {
      Alert.alert("تنبيه", "الاسم والدور مطلوبان");
      return;
    }
    
    if (serviceTags.length === 0) {
      Alert.alert("تنبيه", "يجب اختيار علامة خدمة واحدة على الأقل");
      return;
    }

    if (isAddingSelf && !stylistId?.trim()) {
      Alert.alert("خطأ", "تعذّر تحديد معرف الصالون. أعيدي تسجيل الدخول ثم حاولي مرة أخرى.");
      return;
    }

    // صاحبة الحساب = نفس معرف مستند الصالون في كل مكان (تقويم، حجز، ساعات عمل)
    const memberId = isAddingSelf
      ? stylistId.trim()
      : member?.id || `team_${Date.now()}`;

    const memberData: {
      id: string;
      name: string;
      role: string;
      employeeRole?: "admin" | "employee";
      photo?: string | null;
      scheduleTemplate?: { [day: string]: { start: string; end: string } };
      serviceTags?: string[];
      offPeriods?: Array<{ date: string } | { startDate: string; endDate: string }>;
      inviteCredentials?: { username: string; password: string; inviteLink?: string };
      firebaseUid?: string;
    } = {
      id: memberId,
      name: name.trim(),
      role: role.trim(),
      employeeRole: isAddingSelf ? "admin" : employeeRole,
      photo: photo || null,
      scheduleTemplate: member?.scheduleTemplate,
      offPeriods: member?.offPeriods,
      serviceTags: serviceTags.length > 0 ? serviceTags : undefined,
      inviteCredentials: isAddingSelf ? undefined : inviteCredentials || undefined,
    };

    if (isAddingSelf && accountOwnerFirebaseUid) {
      memberData.firebaseUid = accountOwnerFirebaseUid;
    } else if (member && (member as { firebaseUid?: string }).firebaseUid) {
      memberData.firebaseUid = (member as { firebaseUid?: string }).firebaseUid;
    }

    onSave(memberData);
  };
  
  // Helper function to get today's date at midnight (no time component)
  const getTodayAtMidnight = (): Date => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return today;
  };
  
  // Helper function to format date as YYYY-MM-DD
  const formatDateString = (date: Date): string => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  };
  
  // Open add off period modal
  const openAddOffPeriodModal = () => {
    setEditingOffPeriodIndex(null);
    setOffPeriodType("single");
    setSingleOffDate(null);
    setRangeStartDate(null);
    setRangeEndDate(null);
    setShowOffPeriodModal(true);
  };
  
  // Open edit off period modal
  const openEditOffPeriodModal = (index: number) => {
    const period = offPeriods[index];
    setEditingOffPeriodIndex(index);
    
    if ("date" in period) {
      // Single date
      setOffPeriodType("single");
      const date = new Date(period.date + "T00:00:00");
      setSingleOffDate(date);
      setRangeStartDate(null);
      setRangeEndDate(null);
    } else {
      // Date range
      setOffPeriodType("range");
      const startDate = new Date(period.startDate + "T00:00:00");
      const endDate = new Date(period.endDate + "T00:00:00");
      setRangeStartDate(startDate);
      setRangeEndDate(endDate);
      setSingleOffDate(null);
    }
    setShowOffPeriodModal(true);
  };
  
  // Close off period modal
  const closeOffPeriodModal = () => {
    setShowOffPeriodModal(false);
    setEditingOffPeriodIndex(null);
    setOffPeriodType("single");
    setSingleOffDate(null);
    setRangeStartDate(null);
    setRangeEndDate(null);
  };
  
  // Save off period (add or update)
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
        const updated = [...offPeriods];
        updated[editingOffPeriodIndex] = newPeriod;
        setOffPeriods(updated);
      } else {
        // Add new
        setOffPeriods([...offPeriods, newPeriod]);
      }
    } else {
      // Range
      if (!rangeStartDate || !rangeEndDate) {
        Alert.alert("تنبيه", "يرجى اختيار تاريخ البداية والنهاية");
        return;
      }
      // Validate dates are not in the past
      const today = getTodayAtMidnight();
      const startDate = new Date(rangeStartDate);
      startDate.setHours(0, 0, 0, 0);
      const endDate = new Date(rangeEndDate);
      endDate.setHours(0, 0, 0, 0);
      
      if (startDate < today) {
        Alert.alert("تنبيه", "لا يمكن اختيار تاريخ البداية في الماضي");
        return;
      }
      if (endDate < today) {
        Alert.alert("تنبيه", "لا يمكن اختيار تاريخ النهاية في الماضي");
        return;
      }
      if (startDate > endDate) {
        Alert.alert("تنبيه", "تاريخ البداية يجب أن يكون قبل تاريخ النهاية");
        return;
      }
      const startStr = formatDateString(rangeStartDate);
      const endStr = formatDateString(rangeEndDate);
      const newPeriod = { startDate: startStr, endDate: endStr };
      
      if (editingOffPeriodIndex !== null) {
        // Update existing
        const updated = [...offPeriods];
        updated[editingOffPeriodIndex] = newPeriod;
        setOffPeriods(updated);
      } else {
        // Add new
        setOffPeriods([...offPeriods, newPeriod]);
      }
    }
    
    closeOffPeriodModal();
  };
  
  // Remove off period
  const removeOffPeriod = (index: number) => {
    Alert.alert(
      "تأكيد الحذف",
      "هل أنتِ متأكدة من حذف هذه الإجازة؟",
      [
        { text: "إلغاء", style: "cancel" },
        {
          text: "حذف",
          style: "destructive",
          onPress: () => {
            setOffPeriods(offPeriods.filter((_, i) => i !== index));
          },
        },
      ]
    );
  };

  const handlePhotoUpload = async () => {
    try {
      const uri = await pickImage(true, [1, 1]);
      if (!uri) return;

      const validation = await validateImageSize(uri);
      if (!validation.valid) {
        Alert.alert(
          "حجم الصورة كبير جداً",
          `حجم الصورة ${formatFileSize(validation.size)} يتجاوز الحد الأقصى ${formatFileSize(validation.maxSize)}`
        );
        return;
      }

      const memberId = member?.id || `team_${Date.now()}`;
      const uploadedUrl = await onUploadPhoto(memberId, uri);
      setPhoto(uploadedUrl);
    } catch (error: any) {
      Alert.alert("خطأ", error.message || "تعذّر رفع الصورة");
    }
  };

  // Helper functions for time parsing
  const parseTime = (timeStr: string): { hour: number; minute: number } => {
    if (!timeStr) return { hour: 9, minute: 0 };
    const [hour, minute] = timeStr.split(":").map(Number);
    return { hour: hour || 9, minute: minute || 0 };
  };

  const formatTime = (hour: number, minute: number): string => {
    return `${hour.toString().padStart(2, "0")}:${minute.toString().padStart(2, "0")}`;
  };

  const updateSchedule = (day: string, field: "start" | "end", hour: number, minute: number) => {
    const timeStr = formatTime(hour, minute);
    const newSchedule = {
      ...scheduleTemplate,
    };
    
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
          [field]: timeStr,
        };
      });
      // Update apply to all time state
      if (field === "start") {
        setApplyToAllStartTime({ hour, minute });
      } else {
        setApplyToAllEndTime({ hour, minute });
      }
    } else {
      // Only update the specific day
      if (!newSchedule[day]) {
        newSchedule[day] = { start: "09:00", end: "18:00" };
      }
      newSchedule[day] = {
        ...newSchedule[day],
        [field]: timeStr,
      };
    }
    
    setScheduleTemplate(newSchedule);
  };

  // Generate time options (every 15 minutes)
  const hours = Array.from({ length: 24 }, (_, i) => i);
  const minutes = [0, 15, 30, 45];

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={true}
      onRequestClose={onCancel}
    >
      <View style={styles.modalOverlay}>
        <ScrollView 
          style={styles.modalContent} 
          contentContainerStyle={{ paddingBottom: 24, paddingHorizontal: 24 }}
          showsVerticalScrollIndicator={true}
        >
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>
              {isAddingSelf
                ? member
                  ? "تعديل صاحبة الحساب"
                  : "إضافة صاحبة الحساب"
                : member
                  ? "تعديل عضو الفريق"
                  : "إضافة عضو فريق"}
            </Text>
            <TouchableOpacity onPress={onCancel}>
              <Ionicons name="close" size={24} color="#666" />
            </TouchableOpacity>
          </View>

          {/* Photo Upload */}
          <View style={styles.field}>
            <Text style={styles.label}>الصورة الشخصية</Text>
            <View style={styles.imageUploadContainer}>
              {photo ? (
                <View style={styles.imagePreview}>
                  <Image source={{ uri: photo }} style={styles.imagePreviewImage} />
                  <TouchableOpacity
                    style={styles.imageRemoveBtn}
                    onPress={() => setPhoto(null)}
                  >
                    <Ionicons name="close-circle" size={24} color="#e74c3c" />
                  </TouchableOpacity>
                </View>
              ) : (
                <View style={styles.imagePlaceholder}>
                  <Ionicons name="person" size={40} color="#ccc" />
                  <Text style={styles.imagePlaceholderText}>لا توجد صورة</Text>
                </View>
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
                      {photo ? "تغيير الصورة" : "رفع صورة"}
                    </Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          </View>

          {/* Name */}
          <View style={styles.field}>
            <Text style={styles.label}>الاسم *</Text>
            <CustomTextInput
              value={name}
              onChangeText={setName}
              style={styles.input}
              placeholder="اسم العضو"
              textAlign="right"
            />
          </View>

          {isAddingSelf && !member && stylistId ? (
            <View style={styles.ownerIdInfoBox}>
              <Text style={styles.ownerIdInfoText}>
                المعرف الموحّد لصاحبة الحساب: {stylistId}
              </Text>
              <Text style={styles.ownerIdInfoHint}>
                نفس المعرف يُستخدم في التقويم وتطبيق العميلة وساعات العمل.
              </Text>
            </View>
          ) : null}

          {/* Employee Role (Admin/Employee) - Disabled when adding account owner */}
          <View style={styles.field}>
            <Text style={styles.label}>نوع الحساب *</Text>
            <View style={styles.inlineDropdown}>
              <TouchableOpacity
                style={[
                  styles.dropdownButton,
                  isAddingSelf && styles.dropdownButtonDisabled
                ]}
                onPress={() => {
                  if (!isAddingSelf) {
                    setEmployeeRoleDropdownOpen(!employeeRoleDropdownOpen);
                  }
                }}
                activeOpacity={isAddingSelf ? 1 : 0.8}
                disabled={isAddingSelf}
              >
                <Text style={[
                  styles.dropdownValue,
                  isAddingSelf && styles.dropdownValueDisabled
                ]}>
                  {isAddingSelf ? "صاحبة الحساب (Admin)" : employeeRole === "admin" ? "مدير (Admin)" : "موظف (Employee)"}
                </Text>
                {!isAddingSelf && <Ionicons name="chevron-down" size={18} color="#666" />}
              </TouchableOpacity>
              {employeeRoleDropdownOpen && !isAddingSelf && (
                  <View style={styles.dropdownOptions}>
                    <TouchableOpacity
                      style={[
                        styles.dropdownOption,
                        employeeRole === "admin" && styles.dropdownOptionSelected,
                      ]}
                      onPress={() => {
                        setEmployeeRole("admin");
                        setEmployeeRoleDropdownOpen(false);
                      }}
                    >
                      <Text
                        style={[
                          styles.dropdownOptionText,
                          employeeRole === "admin" && styles.dropdownOptionTextSelected,
                        ]}
                      >
                        مدير (Admin)
                      </Text>
                      {employeeRole === "admin" && (
                        <View style={[styles.radioCircle, styles.radioCircleSelected]}>
                          <Ionicons name="checkmark" size={14} color="#fff" />
                        </View>
                      )}
                      {employeeRole !== "admin" && (
                        <View style={styles.radioCircle} />
                      )}
                    </TouchableOpacity>
                    <View style={styles.dropdownDivider} />
                    <TouchableOpacity
                      style={[
                        styles.dropdownOption,
                        employeeRole === "employee" && styles.dropdownOptionSelected,
                      ]}
                      onPress={() => {
                        setEmployeeRole("employee");
                        setEmployeeRoleDropdownOpen(false);
                      }}
                    >
                      <Text
                        style={[
                          styles.dropdownOptionText,
                          employeeRole === "employee" && styles.dropdownOptionTextSelected,
                        ]}
                      >
                        موظف (Employee)
                      </Text>
                      {employeeRole === "employee" && (
                        <View style={[styles.radioCircle, styles.radioCircleSelected]}>
                          <Ionicons name="checkmark" size={14} color="#fff" />
                        </View>
                      )}
                      {employeeRole !== "employee" && (
                        <View style={styles.radioCircle} />
                      )}
                    </TouchableOpacity>
                  </View>
                )}
            </View>
            <Text style={styles.hint}>
              {employeeRole === "admin"
                ? "المدير يمكنه الوصول إلى جميع الميزات وإدارة الموظفين الآخرين"
                : "الموظف يمكنه رؤية مواعيده ومبيعاته فقط، ولا يمكنه الوصول إلى إدارة الحساب"}
            </Text>
          </View>

          {/* Role */}
          <View style={styles.field}>
            <Text style={styles.label}>الدور الوظيفي *</Text>
            <CustomTextInput
              value={role}
              onChangeText={setRole}
              style={styles.input}
              placeholder="مثال: مصففة شعر، خبيرة مكياج"
              textAlign="right"
            />
          </View>

          {/* Invite Credentials - Hidden when adding self */}
          {!isAddingSelf && (
            <View style={styles.field}>
              <Text style={styles.label}>رابط الدعوة</Text>
            {!inviteCredentials ? (
              <TouchableOpacity
                style={[styles.inviteButton, generatingCredentials && styles.inviteButtonDisabled]}
                onPress={generateInviteCredentials}
                disabled={generatingCredentials}
              >
                {generatingCredentials ? (
                  <ActivityIndicator size="small" color={ACCENT} />
                ) : (
                  <Ionicons name="link-outline" size={18} color={ACCENT} />
                )}
                <Text style={styles.inviteButtonText}>
                  {generatingCredentials ? "جاري الإنشاء..." : "إنشاء رابط الدعوة"}
                </Text>
              </TouchableOpacity>
            ) : (
              <View style={styles.inviteCredentialsContainer}>
                <View style={styles.inviteCredentialRow}>
                  <Text style={styles.inviteLabel}>اسم المستخدم:</Text>
                  <Text style={styles.inviteValue} selectable>{inviteCredentials.username}</Text>
                  <TouchableOpacity
                    onPress={() => {
                      // Copy to clipboard (you may need to add Clipboard from expo-clipboard)
                      Alert.alert("تم النسخ", "تم نسخ اسم المستخدم");
                    }}
                  >
                    <Ionicons name="copy-outline" size={18} color={ACCENT} />
                  </TouchableOpacity>
                </View>
                <View style={styles.inviteCredentialRow}>
                  <Text style={styles.inviteLabel}>كلمة المرور:</Text>
                  <Text style={styles.inviteValue} selectable>{inviteCredentials.password}</Text>
                  <TouchableOpacity
                    onPress={() => {
                      Alert.alert("تم النسخ", "تم نسخ كلمة المرور");
                    }}
                  >
                    <Ionicons name="copy-outline" size={18} color={ACCENT} />
                  </TouchableOpacity>
                </View>
                {inviteCredentials.inviteLink && (
                  <View style={styles.inviteCredentialRow}>
                    <Text style={styles.inviteLabel}>رابط الدعوة:</Text>
                    <Text style={styles.inviteValue} selectable>{inviteCredentials.inviteLink}</Text>
                    <TouchableOpacity
                      onPress={() => {
                        Alert.alert("تم النسخ", "تم نسخ رابط الدعوة");
                      }}
                    >
                      <Ionicons name="copy-outline" size={18} color={ACCENT} />
                    </TouchableOpacity>
                  </View>
                )}
                <TouchableOpacity
                  style={styles.regenerateButton}
                  onPress={() => {
                    Alert.alert(
                      "تأكيد",
                      "هل تريد إنشاء بيانات دعوة جديدة؟ سيتم استبدال البيانات الحالية.",
                      [
                        { text: "إلغاء", style: "cancel" },
                        {
                          text: "إنشاء جديد",
                          onPress: () => {
                            setInviteCredentials(null);
                            setShowInviteCredentials(false);
                          },
                        },
                      ]
                    );
                  }}
                >
                  <Text style={styles.regenerateButtonText}>إنشاء بيانات جديدة</Text>
                </TouchableOpacity>
              </View>
            )}
            <Text style={styles.hint}>
              يمكنكِ إنشاء رابط دعوة مع اسم مستخدم وكلمة مرور للموظف للدخول إلى حسابه
            </Text>
          </View>
          )}

          {/* Service Tags */}
          <View style={styles.field}>
            <Text style={styles.label}>علامات الخدمة *</Text>
            <Text style={[styles.hint, { marginBottom: 12 }]}>
              اختري واحدة على الأقل من المجموعات المتوفرة
            </Text>
            {availableServiceGroups.length === 0 ? (
              <Text style={[styles.hint, { color: "#999" }]}>
                لا توجد مجموعات خدمات متاحة. يرجى إضافة خدمات أولاً.
              </Text>
            ) : (
              <View style={styles.tagsContainer}>
                {availableServiceGroups.map((group: string) => {
                  const isSelected = serviceTags.includes(group);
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

          <View style={[styles.field, { marginTop: 24 }]}>
            <Text style={[styles.hint, { textAlign: 'right' }]}>
              ساعات العمل والإجازات تُعدَّل من أيقونة الساعة في التقويم.
            </Text>
          </View>

          {/* Off Period Modal — legacy UI hidden; vacations managed in calendar */}
          <Modal
            visible={showOffPeriodModal}
            transparent={true}
            animationType="slide"
            onRequestClose={closeOffPeriodModal}
          >
            <View style={[styles.modalOverlay, { justifyContent: "flex-end" }]}>
              <ScrollView 
                style={styles.offPeriodModalContent} 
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
                            ? formatGregorianDate(singleOffDate)
                            : 'اختاري التاريخ'}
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
                                  <Text style={styles.datePickerModalTitle}>اختاري التاريخ</Text>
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
                              ? formatGregorianDate(rangeStartDate)
                              : 'اختاري تاريخ البداية'}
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
                              ? formatGregorianDate(rangeEndDate)
                              : 'اختاري تاريخ النهاية'}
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
          </Modal>

          {/* Actions */}
          <View style={styles.modalActions}>
            <TouchableOpacity style={styles.cancelBtn} onPress={onCancel}>
              <Text style={styles.cancelBtnText}>إلغاء</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.saveBtn} onPress={handleSave}>
              <Text style={styles.saveBtnText}>حفظ</Text>
            </TouchableOpacity>
          </View>

          {member && onDelete && (
            <TouchableOpacity
              style={styles.dangerTextButton}
              onPress={() => onDelete(member.id, member.name)}
            >
              <Text style={styles.dangerTextButtonLabel}>حذف هذا العضو نهائياً</Text>
            </TouchableOpacity>
          )}
        </ScrollView>
      </View>
      
      {/* Time Picker Modal */}
      <Modal
        visible={showTimePickerModal}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowTimePickerModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.timePickerModalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>اختاري الوقت</Text>
              <TouchableOpacity onPress={() => setShowTimePickerModal(false)}>
                <Ionicons name="close" size={24} color="#666" />
              </TouchableOpacity>
            </View>
            
            <View style={styles.timePickerModalBody}>
              <View style={styles.timePickerRow}>
                <View style={styles.timePickerColumn}>
                  <Text style={styles.timePickerLabel}>الساعة</Text>
                  <View style={styles.largePickerContainer}>
                    <Picker
                      selectedValue={tempHour}
                      onValueChange={setTempHour}
                      style={styles.largeTimePicker}
                      itemStyle={styles.largePickerItem}
                    >
                      {hours.map((h) => (
                        <Picker.Item key={h} label={h.toString().padStart(2, "0")} value={h} />
                      ))}
                    </Picker>
                  </View>
                </View>
                
                <Text style={styles.largeTimeSeparator}>:</Text>
                
                <View style={styles.timePickerColumn}>
                  <Text style={styles.timePickerLabel}>الدقيقة</Text>
                  <View style={styles.largePickerContainer}>
                    <Picker
                      selectedValue={tempMinute}
                      onValueChange={setTempMinute}
                      style={styles.largeTimePicker}
                      itemStyle={styles.largePickerItem}
                    >
                      {minutes.map((m) => (
                        <Picker.Item key={m} label={m.toString().padStart(2, "0")} value={m} />
                      ))}
                    </Picker>
                  </View>
                </View>
              </View>
              
              <View style={styles.timePickerPreview}>
                <Text style={styles.timePickerPreviewText}>
                  {formatTime(tempHour, tempMinute)}
                </Text>
              </View>
              
              <View style={styles.modalActions}>
                <TouchableOpacity
                  style={styles.cancelBtn}
                  onPress={() => setShowTimePickerModal(false)}
                >
                  <Text style={styles.cancelBtnText}>إلغاء</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.saveBtn}
                  onPress={() => {
                    if (editingTime) {
                      updateSchedule(editingTime.day, editingTime.field, tempHour, tempMinute);
                    }
                    setShowTimePickerModal(false);
                    setEditingTime(null);
                  }}
                >
                  <Text style={styles.saveBtnText}>تأكيد</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </View>
      </Modal>
    </Modal>
  );
}
