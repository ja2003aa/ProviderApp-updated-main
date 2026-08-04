/**
 * useEmployeeAccountModal
 * Manages all state and logic for the employee account edit modal.
 * Extracted from home.tsx to improve maintainability.
 */

import { useState, useEffect, useCallback } from 'react';
import { Alert } from 'react-native';
import { doc, getDoc, updateDoc, collection, query, getDocs, orderBy } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { stylistFirebaseService } from '../lib/stylist/firebase-service';
import { getAllServices } from '../lib/services/firebase-service';
import { pickImage, uploadImage, validateImageSize, formatFileSize } from '../lib/storage/image-upload';
import type { StylistTeamMember } from '../lib/stylist/types';
import type { User } from '../lib/auth/types';

interface UseEmployeeAccountModalOptions {
  isEmployee: boolean;
  user: User | null;
  firebaseUser: { uid: string } | null;
  employeeData: StylistTeamMember | null;
  setEmployeeData: (data: StylistTeamMember | null) => void;
}

export function useEmployeeAccountModal({
  isEmployee,
  user,
  firebaseUser,
  employeeData,
  setEmployeeData,
}: UseEmployeeAccountModalOptions) {
  // Modal visibility
  const [visible, setVisible] = useState(false);

  // Edit fields
  const [editingName, setEditingName] = useState('');
  const [editingRole, setEditingRole] = useState('');
  const [editingPhoto, setEditingPhoto] = useState<string | null>(null);
  const [editingServiceTags, setEditingServiceTags] = useState<string[]>([]);
  const [editingSchedule, setEditingSchedule] = useState<{ [day: string]: { start: string; end: string } }>({});
  const [editingOffPeriods, setEditingOffPeriods] = useState<Array<{ date: string } | { startDate: string; endDate: string }>>([]);
  const [enabledDays, setEnabledDays] = useState<Set<string>>(new Set());
  const [availableServiceGroups, setAvailableServiceGroups] = useState<string[]>([]);

  // Upload / save state
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [saving, setSaving] = useState(false);

  // Apply-to-all checkbox
  const [applyToAll, setApplyToAll] = useState(false);
  const [applyToAllStartTime, setApplyToAllStartTime] = useState({ hour: 9, minute: 0 });
  const [applyToAllEndTime, setApplyToAllEndTime] = useState({ hour: 18, minute: 0 });

  // Time picker
  const [showTimePickerModal, setShowTimePickerModal] = useState(false);
  const [editingTime, setEditingTime] = useState<{ day: string; field: 'start' | 'end' } | null>(null);
  const [tempHour, setTempHour] = useState(9);
  const [tempMinute, setTempMinute] = useState(0);

  // Off-period modal
  const [showOffPeriodModal, setShowOffPeriodModal] = useState(false);
  const [editingOffPeriodIndex, setEditingOffPeriodIndex] = useState<number | null>(null);
  const [offPeriodType, setOffPeriodType] = useState<'single' | 'range'>('single');
  const [singleOffDate, setSingleOffDate] = useState<Date | null>(null);
  const [showSingleDatePicker, setShowSingleDatePicker] = useState(false);
  const [rangeStartDate, setRangeStartDate] = useState<Date | null>(null);
  const [rangeEndDate, setRangeEndDate] = useState<Date | null>(null);
  const [showRangeStartPicker, setShowRangeStartPicker] = useState(false);
  const [showRangeEndPicker, setShowRangeEndPicker] = useState(false);

  // ─── Initialize state when modal opens ──────────────────────────────────────

  const loadServiceGroups = useCallback(async () => {
    try {
      let services: any[] = [];
      if (isEmployee && user?.stylistId) {
        const servicesCollection = collection(db, 'stylists', user.stylistId!, 'services');
        const q = query(servicesCollection, orderBy('createdAt', 'desc'));
        const querySnapshot = await getDocs(q);
        services = querySnapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
      } else {
        services = await getAllServices();
      }

      if (services.length === 0) {
        console.warn('⚠️ No services found — user needs to add services first.');
        setAvailableServiceGroups([]);
        return;
      }

      const groupsWithValues = services
        .map((s) => s.group)
        .filter((g) => g && typeof g === 'string' && g.trim().length > 0)
        .map((g) => g.trim());

      const uniqueGroupsMap = new Map<string, string>();
      groupsWithValues.forEach((group) => {
        const lowerKey = group.toLowerCase();
        if (!uniqueGroupsMap.has(lowerKey)) {
          uniqueGroupsMap.set(lowerKey, group);
        }
      });

      setAvailableServiceGroups(Array.from(uniqueGroupsMap.values()));
    } catch (error) {
      console.error('❌ Error loading service groups:', error);
      Alert.alert('تنبيه', 'تعذّر تحميل مجموعات الخدمات. تأكدي من وجود خدمات في النظام.');
      setAvailableServiceGroups([]);
    }
  }, [isEmployee, user?.stylistId]);

  useEffect(() => {
    if (visible && employeeData) {
      setEditingName(employeeData.name || '');
      setEditingRole(employeeData.role || '');
      setEditingPhoto(employeeData.photo || null);
      setEditingSchedule(employeeData.scheduleTemplate || {});
      setEditingOffPeriods(employeeData.offPeriods || []);
      setEditingServiceTags(employeeData.serviceTags || []);

      const enabled = new Set<string>();
      if (employeeData.scheduleTemplate) {
        Object.keys(employeeData.scheduleTemplate).forEach((day) => {
          if (employeeData.scheduleTemplate?.[day]?.start && employeeData.scheduleTemplate?.[day]?.end) {
            enabled.add(day);
          }
        });
      }
      setEnabledDays(enabled);
      loadServiceGroups();
    }
  }, [visible, employeeData, loadServiceGroups]);

  // ─── Helper functions ────────────────────────────────────────────────────────

  const parseTime = (timeStr: string) => {
    if (!timeStr) return { hour: 9, minute: 0 };
    const [hour, minute] = timeStr.split(':').map(Number);
    return { hour: hour || 9, minute: minute || 0 };
  };

  const formatTime = (hour: number, minute: number) =>
    `${hour.toString().padStart(2, '0')}:${minute.toString().padStart(2, '0')}`;

  const formatTimeDisplay = (timeStr: string) => {
    const { hour, minute } = parseTime(timeStr);
    const period = hour >= 12 ? 'م' : 'ص';
    const displayHour = hour === 0 ? 12 : hour > 12 ? hour - 12 : hour;
    return minute === 0
      ? `${displayHour} ${period}`
      : `${displayHour}:${minute.toString().padStart(2, '0')} ${period}`;
  };

  const formatDateString = (date: Date) => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  const getTodayAtMidnight = () => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return today;
  };

  // ─── Day / tag toggles ───────────────────────────────────────────────────────

  const toggleDay = (dayKey: string) => {
    const newEnabled = new Set(enabledDays);
    if (newEnabled.has(dayKey)) {
      newEnabled.delete(dayKey);
      const newSchedule = { ...editingSchedule };
      delete newSchedule[dayKey];
      setEditingSchedule(newSchedule);
    } else {
      newEnabled.add(dayKey);
      setEditingSchedule({ ...editingSchedule, [dayKey]: { start: '09:00', end: '18:00' } });
    }
    setEnabledDays(newEnabled);
  };

  const toggleServiceTag = (tag: string) => {
    setEditingServiceTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  // ─── Time picker ─────────────────────────────────────────────────────────────

  const openTimePicker = (day: string, field: 'start' | 'end') => {
    const currentTime = parseTime(editingSchedule[day]?.[field] || '09:00');
    setTempHour(currentTime.hour);
    setTempMinute(currentTime.minute);
    setEditingTime({ day, field });
    setShowTimePickerModal(true);
  };

  const saveTime = () => {
    if (!editingTime) return;
    const timeStr = formatTime(tempHour, tempMinute);
    const newSchedule = { ...editingSchedule };

    if (applyToAll) {
      const allDays = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
      allDays.forEach((dayKey) => {
        if (!newSchedule[dayKey]) newSchedule[dayKey] = { start: '09:00', end: '18:00' };
        newSchedule[dayKey] = { ...newSchedule[dayKey], [editingTime.field]: timeStr };
      });
      if (editingTime.field === 'start') setApplyToAllStartTime({ hour: tempHour, minute: tempMinute });
      else setApplyToAllEndTime({ hour: tempHour, minute: tempMinute });
    } else {
      if (!newSchedule[editingTime.day]) newSchedule[editingTime.day] = { start: '09:00', end: '18:00' };
      newSchedule[editingTime.day] = { ...newSchedule[editingTime.day], [editingTime.field]: timeStr };
    }

    setEditingSchedule(newSchedule);
    setShowTimePickerModal(false);
    setEditingTime(null);
  };

  // ─── Photo upload ─────────────────────────────────────────────────────────────

  const handlePhotoUpload = async () => {
    if (uploadingPhoto) return;
    setUploadingPhoto(true);
    try {
      const uri = await pickImage(true, [1, 1]);
      if (!uri) return;

      const validation = await validateImageSize(uri);
      if (!validation.valid) {
        Alert.alert(
          'حجم الصورة كبير جداً',
          `حجم الصورة ${formatFileSize(validation.size)} يتجاوز الحد الأقصى ${formatFileSize(validation.maxSize)}`
        );
        return;
      }

      const uploadedUrl = await uploadImage(uri, `employees/${user?.teamMemberId || 'temp'}/photo`);
      setEditingPhoto(uploadedUrl);
    } catch (error: any) {
      Alert.alert('خطأ', error.message || 'تعذّر رفع الصورة');
    } finally {
      setUploadingPhoto(false);
    }
  };

  // ─── Off-period modal ─────────────────────────────────────────────────────────

  const openAddOffPeriodModal = () => {
    setEditingOffPeriodIndex(null);
    setOffPeriodType('single');
    setSingleOffDate(null);
    setRangeStartDate(null);
    setRangeEndDate(null);
    setShowOffPeriodModal(true);
  };

  const openEditOffPeriodModal = (index: number) => {
    const period = editingOffPeriods[index];
    setEditingOffPeriodIndex(index);
    if ('date' in period) {
      setOffPeriodType('single');
      setSingleOffDate(new Date(period.date + 'T00:00:00'));
      setRangeStartDate(null);
      setRangeEndDate(null);
    } else {
      setOffPeriodType('range');
      setRangeStartDate(new Date(period.startDate + 'T00:00:00'));
      setRangeEndDate(new Date(period.endDate + 'T00:00:00'));
      setSingleOffDate(null);
    }
    setShowOffPeriodModal(true);
  };

  const closeOffPeriodModal = () => {
    setShowOffPeriodModal(false);
    setEditingOffPeriodIndex(null);
    setOffPeriodType('single');
    setSingleOffDate(null);
    setRangeStartDate(null);
    setRangeEndDate(null);
  };

  const saveOffPeriod = () => {
    if (offPeriodType === 'single') {
      if (!singleOffDate) {
        Alert.alert('تنبيه', 'يرجى اختيار تاريخ');
        return;
      }
      const today = getTodayAtMidnight();
      const selectedDate = new Date(singleOffDate);
      selectedDate.setHours(0, 0, 0, 0);
      if (selectedDate < today) {
        Alert.alert('تنبيه', 'لا يمكن اختيار تاريخ في الماضي');
        return;
      }
      const newPeriod = { date: formatDateString(singleOffDate) };
      if (editingOffPeriodIndex !== null) {
        const updated = [...editingOffPeriods];
        updated[editingOffPeriodIndex] = newPeriod;
        setEditingOffPeriods(updated);
      } else {
        setEditingOffPeriods([...editingOffPeriods, newPeriod]);
      }
    } else {
      if (!rangeStartDate || !rangeEndDate) {
        Alert.alert('تنبيه', 'يرجى اختيار تاريخ البداية والنهاية');
        return;
      }
      const today = getTodayAtMidnight();
      const startDate = new Date(rangeStartDate);
      startDate.setHours(0, 0, 0, 0);
      const endDate = new Date(rangeEndDate);
      endDate.setHours(0, 0, 0, 0);

      if (startDate < today) { Alert.alert('تنبيه', 'لا يمكن اختيار تاريخ البداية في الماضي'); return; }
      if (endDate < today) { Alert.alert('تنبيه', 'لا يمكن اختيار تاريخ النهاية في الماضي'); return; }
      if (startDate > endDate) { Alert.alert('تنبيه', 'تاريخ البداية يجب أن يكون قبل تاريخ النهاية'); return; }

      const newPeriod = { startDate: formatDateString(rangeStartDate), endDate: formatDateString(rangeEndDate) };
      if (editingOffPeriodIndex !== null) {
        const updated = [...editingOffPeriods];
        updated[editingOffPeriodIndex] = newPeriod;
        setEditingOffPeriods(updated);
      } else {
        setEditingOffPeriods([...editingOffPeriods, newPeriod]);
      }
    }
    closeOffPeriodModal();
  };

  const deleteOffPeriod = (index: number) => {
    Alert.alert('تأكيد الحذف', 'هل أنتِ متأكدة من حذف هذه الإجازة؟', [
      { text: 'إلغاء', style: 'cancel' },
      {
        text: 'حذف',
        style: 'destructive',
        onPress: () => setEditingOffPeriods(editingOffPeriods.filter((_, i) => i !== index)),
      },
    ]);
  };

  // ─── Save employee ─────────────────────────────────────────────────────────────

  const handleSave = async () => {
    if (!editingName.trim() || !editingRole.trim()) {
      Alert.alert('تنبيه', 'الاسم والدور الوظيفي مطلوبان');
      return;
    }
    if (editingServiceTags.length === 0) {
      Alert.alert('تنبيه', 'يجب اختيار علامة خدمة واحدة على الأقل');
      return;
    }
    if (!user?.stylistId || !user?.teamMemberId) {
      Alert.alert('خطأ', 'معرف الصالون أو الموظف غير موجود');
      return;
    }

    try {
      setSaving(true);

      const stylistRef = doc(db, 'stylists', user.stylistId);
      const stylistSnap = await getDoc(stylistRef);
      if (!stylistSnap.exists()) {
        Alert.alert('خطأ', 'معرف الصالون غير موجود');
        return;
      }

      const currentTeam: any[] = stylistSnap.data().team || [];
      const currentFirebaseUid = firebaseUser?.uid || (user as any).firebaseUid || employeeData?.firebaseUid;

      // Build updated member object (Firestore-safe — no undefined fields)
      const memberData: any = {
        id: user.teamMemberId,
        name: editingName.trim(),
        role: editingRole.trim(),
        employeeRole: 'employee',
      };
      if (editingPhoto) memberData.photo = editingPhoto;
      if (editingServiceTags.length > 0) memberData.serviceTags = editingServiceTags;
      if (employeeData?.inviteCredentials) memberData.inviteCredentials = employeeData.inviteCredentials;
      const firebaseUid = (user as any).firebaseUid || employeeData?.firebaseUid;
      if (firebaseUid) memberData.firebaseUid = firebaseUid;

      // --- CRITICAL SECURITY: find the exact employee, never admin ---
      if (!isEmployee) {
        Alert.alert('خطأ', 'هذه الوظيفة للموظفين فقط.');
        return;
      }

      let foundMemberIndex = -1;
      let foundMember: any = null;

      // Try exact ID match first
      for (let i = 0; i < currentTeam.length; i++) {
        if (currentTeam[i].employeeRole === 'admin') continue;
        if (currentTeam[i].id === user.teamMemberId) {
          foundMemberIndex = i;
          foundMember = currentTeam[i];
          break;
        }
      }

      // Fallback: try firebaseUid match
      if (foundMemberIndex === -1 && currentFirebaseUid) {
        for (let i = 0; i < currentTeam.length; i++) {
          if (currentTeam[i].employeeRole === 'admin') continue;
          const memberUid = currentTeam[i].firebaseUid || currentTeam[i].inviteCredentials?.firebaseUid;
          if (memberUid === currentFirebaseUid) {
            if (foundMemberIndex === -1) { foundMemberIndex = i; foundMember = currentTeam[i]; }
            else {
              console.error('❌ FATAL: Multiple employees found with same firebaseUid!');
              Alert.alert('خطأ', 'تم العثور على موظفين متعددين بنفس المعرف. يرجى الاتصال بالدعم.');
              return;
            }
          }
        }
      }

      if (foundMemberIndex === -1 || !foundMember) {
        console.error('❌ FATAL: Employee team member not found in team array!');
        Alert.alert('خطأ خطير', 'لم يتم العثور على بيانات الموظف. يرجى إعادة تسجيل الدخول.');
        return;
      }

      // Security guards
      if (foundMember.employeeRole === 'admin') {
        console.error('❌ FATAL SECURITY ERROR: Attempted to update admin from employee modal!');
        Alert.alert('خطأ أمني خطير', 'تم منع التحديث لحماية حساب الآدمن.');
        return;
      }
      if (currentFirebaseUid) {
        const memberUid = foundMember.firebaseUid || foundMember.inviteCredentials?.firebaseUid;
        if (memberUid && memberUid !== currentFirebaseUid) {
          console.error('❌ FATAL SECURITY ERROR: Firebase UID mismatch!');
          Alert.alert('خطأ أمني', 'عدم تطابق في بيانات المستخدم. يرجى إعادة تسجيل الدخول.');
          return;
        }
      }

      // Build & validate updated team
      const updatedTeam = currentTeam.map((m: any) => ({ ...m }));
      const adminCountBefore = updatedTeam.filter((m: any) => m.employeeRole === 'admin').length;

      memberData.employeeRole = 'employee';
      updatedTeam[foundMemberIndex] = { ...foundMember, ...memberData };

      const adminCountAfter = updatedTeam.filter((m: any) => m.employeeRole === 'admin').length;
      if (adminCountBefore !== adminCountAfter) {
        console.error('❌ FATAL SECURITY ERROR: Admin count changed during update!');
        Alert.alert('خطأ أمني خطير', 'تم اكتشاف محاولة تعديل على حساب الآدمن. تم منع الحفظ.');
        return;
      }

      // Save
      await updateDoc(stylistRef, { team: updatedTeam });

      // Reload from Firestore
      const updated = await stylistFirebaseService.getEmployeeTeamMemberData(
        user.stylistId,
        user.teamMemberId,
        (firebaseUser as any)?.uid
      );
      setEmployeeData(updated);

      Alert.alert('نجح', 'تم حفظ التغييرات بنجاح');
      setVisible(false);
    } catch (error: any) {
      console.error('Error saving employee:', error);
      Alert.alert('خطأ', error.message || 'تعذّر حفظ التغييرات');
    } finally {
      setSaving(false);
    }
  };

  // ─── Public API ───────────────────────────────────────────────────────────────

  return {
    // Modal visibility
    visible,
    open: () => setVisible(true),
    close: () => setVisible(false),

    // Edit fields
    editingName, setEditingName,
    editingRole, setEditingRole,
    editingPhoto, setEditingPhoto,
    editingServiceTags,
    editingSchedule, setEditingSchedule,
    editingOffPeriods,
    enabledDays,
    availableServiceGroups,

    // Upload / save
    uploadingPhoto,
    saving,

    // Apply-to-all
    applyToAll, setApplyToAll,
    applyToAllStartTime,
    applyToAllEndTime,

    // Time picker
    showTimePickerModal,
    tempHour, setTempHour,
    tempMinute, setTempMinute,

    // Off-period
    showOffPeriodModal,
    editingOffPeriodIndex,
    offPeriodType, setOffPeriodType,
    singleOffDate, setSingleOffDate,
    showSingleDatePicker, setShowSingleDatePicker,
    rangeStartDate, setRangeStartDate,
    rangeEndDate, setRangeEndDate,
    showRangeStartPicker, setShowRangeStartPicker,
    showRangeEndPicker, setShowRangeEndPicker,

    // Actions
    toggleDay,
    toggleServiceTag,
    openTimePicker,
    saveTime,
    handlePhotoUpload,
    openAddOffPeriodModal,
    openEditOffPeriodModal,
    closeOffPeriodModal,
    saveOffPeriod,
    deleteOffPeriod,
    handleSave,
    getTodayAtMidnight,
    formatTimeDisplay,
  };
}
