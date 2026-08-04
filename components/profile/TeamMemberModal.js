"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.TeamMemberModal = TeamMemberModal;
const react_1 = __importStar(require("react"));
const react_native_1 = require("react-native");
const vector_icons_1 = require("@expo/vector-icons");
const functions_1 = require("firebase/functions");
const firebase_1 = require("../../lib/firebase");
const designSystem_1 = require("../../utils/designSystem");
const image_upload_1 = require("../../lib/storage/image-upload");
const picker_1 = require("@react-native-picker/picker");
const datetimepicker_1 = __importDefault(require("@react-native-community/datetimepicker"));
const ACCENT = designSystem_1.DesignSystem.colors.primary;
const profile_styles_1 = require("./profile-styles");
const CustomTextInput_1 = require("../../components/ui/CustomTextInput");
// Team Member Modal Component
function TeamMemberModal({ visible, member, isAddingSelf = false, stylistId, accountOwnerDefaultName = "", accountOwnerFirebaseUid, onSave, onCancel, onUploadPhoto, uploadingPhoto, availableServiceGroups, onDelete, }) {
    const [name, setName] = (0, react_1.useState)(member?.name || "");
    const [role, setRole] = (0, react_1.useState)(member?.role || "");
    const [employeeRole, setEmployeeRole] = (0, react_1.useState)(isAddingSelf ? "admin" : (member?.employeeRole || "employee"));
    const [photo, setPhoto] = (0, react_1.useState)(member?.photo || null);
    const [serviceTags, setServiceTags] = (0, react_1.useState)(member?.serviceTags || []);
    const [inviteCredentials, setInviteCredentials] = (0, react_1.useState)(member?.inviteCredentials || null);
    const [showInviteCredentials, setShowInviteCredentials] = (0, react_1.useState)(false);
    const [generatingCredentials, setGeneratingCredentials] = (0, react_1.useState)(false);
    const [employeeRoleDropdownOpen, setEmployeeRoleDropdownOpen] = (0, react_1.useState)(false);
    const [scheduleTemplate, setScheduleTemplate] = (0, react_1.useState)(member?.scheduleTemplate || {});
    const [offPeriods, setOffPeriods] = (0, react_1.useState)(member?.offPeriods || []);
    // Track which days are enabled (working days)
    const [enabledDays, setEnabledDays] = (0, react_1.useState)(() => {
        const enabled = new Set();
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
    const [applyToAll, setApplyToAll] = (0, react_1.useState)(false);
    const [applyToAllStartTime, setApplyToAllStartTime] = (0, react_1.useState)({ hour: 9, minute: 0 });
    const [applyToAllEndTime, setApplyToAllEndTime] = (0, react_1.useState)({ hour: 18, minute: 0 });
    // Time picker modal state
    const [showTimePickerModal, setShowTimePickerModal] = (0, react_1.useState)(false);
    const [editingTime, setEditingTime] = (0, react_1.useState)(null);
    const [tempHour, setTempHour] = (0, react_1.useState)(9);
    const [tempMinute, setTempMinute] = (0, react_1.useState)(0);
    // Off periods state
    const [showOffPeriodModal, setShowOffPeriodModal] = (0, react_1.useState)(false);
    const [editingOffPeriodIndex, setEditingOffPeriodIndex] = (0, react_1.useState)(null);
    const [offPeriodType, setOffPeriodType] = (0, react_1.useState)("single");
    const [singleOffDate, setSingleOffDate] = (0, react_1.useState)(null);
    const [showSingleDatePicker, setShowSingleDatePicker] = (0, react_1.useState)(false);
    const [rangeStartDate, setRangeStartDate] = (0, react_1.useState)(null);
    const [rangeEndDate, setRangeEndDate] = (0, react_1.useState)(null);
    const [showRangeStartPicker, setShowRangeStartPicker] = (0, react_1.useState)(false);
    const [showRangeEndPicker, setShowRangeEndPicker] = (0, react_1.useState)(false);
    const days = [
        { key: "sunday", label: "الأحد" },
        { key: "monday", label: "الاثنين" },
        { key: "tuesday", label: "الثلاثاء" },
        { key: "wednesday", label: "الأربعاء" },
        { key: "thursday", label: "الخميس" },
        { key: "friday", label: "الجمعة" },
        { key: "saturday", label: "السبت" },
    ];
    (0, react_1.useEffect)(() => {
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
            const enabled = new Set();
            if (member.scheduleTemplate) {
                Object.keys(member.scheduleTemplate).forEach(day => {
                    if (member.scheduleTemplate?.[day]?.start && member.scheduleTemplate?.[day]?.end) {
                        enabled.add(day);
                    }
                });
            }
            setEnabledDays(enabled);
        }
        else if (isAddingSelf) {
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
        }
        else {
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
    const toggleDay = (dayKey) => {
        const newEnabled = new Set(enabledDays);
        if (newEnabled.has(dayKey)) {
            // Disable day - remove from schedule
            newEnabled.delete(dayKey);
            const newSchedule = { ...scheduleTemplate };
            delete newSchedule[dayKey];
            setScheduleTemplate(newSchedule);
        }
        else {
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
    const toggleServiceTag = (tag) => {
        const newTags = serviceTags.includes(tag)
            ? serviceTags.filter(t => t !== tag)
            : [...serviceTags, tag];
        setServiceTags(newTags);
    };
    // Generate invite credentials by calling Cloud Function
    const generateInviteCredentials = async () => {
        // Validate required data
        if (!member?.id && !name.trim()) {
            react_native_1.Alert.alert("خطأ", "يجب إدخال اسم العضو أولاً");
            return;
        }
        if (!stylistId) {
            react_native_1.Alert.alert("خطأ", "معرف الصالون غير موجود");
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
        }
        else {
            username = 'employee';
        }
        // Add short ID to make it unique
        const shortId = teamMemberId.replace(/[^0-9]/g, '').slice(-4) || Math.floor(Math.random() * 1000).toString();
        const email = `${username}${shortId}@zaina-app.com`;
        try {
            setGeneratingCredentials(true);
            // Call Cloud Function to create employee
            const createEmployeeFn = (0, functions_1.httpsCallable)(firebase_1.functions, 'createEmployee');
            const result = await createEmployeeFn({
                email: email,
                teamMemberId: teamMemberId,
                stylistId: stylistId,
                employeeRole: employeeRole,
                teamMemberName: name.trim(),
            });
            const data = result.data;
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
                react_native_1.Alert.alert("نجح", `تم إنشاء حساب الموظف بنجاح\n\nالبريد: ${data.email}\nكلمة المرور: ${data.password}\n\n⚠️ احفظي كلمة المرور الآن، لن تظهر مرة أخرى`, [{ text: "موافق" }]);
            }
        }
        catch (error) {
            console.error('Error creating employee:', error);
            let errorMessage = "فشل إنشاء حساب الموظف";
            if (error.code === 'already-exists') {
                errorMessage = "البريد الإلكتروني مسجل مسبقاً. يرجى المحاولة مرة أخرى.";
            }
            else if (error.code === 'permission-denied') {
                errorMessage = "ليس لديك صلاحية لإنشاء موظفين";
            }
            else if (error.code === 'unauthenticated') {
                errorMessage = "يجب تسجيل الدخول أولاً";
            }
            else if (error.message) {
                errorMessage = error.message;
            }
            react_native_1.Alert.alert("خطأ", errorMessage);
        }
        finally {
            setGeneratingCredentials(false);
        }
    };
    const handleSave = () => {
        if (!name.trim() || !role.trim()) {
            react_native_1.Alert.alert("تنبيه", "الاسم والدور مطلوبان");
            return;
        }
        if (serviceTags.length === 0) {
            react_native_1.Alert.alert("تنبيه", "يجب اختيار علامة خدمة واحدة على الأقل");
            return;
        }
        if (isAddingSelf && !stylistId?.trim()) {
            react_native_1.Alert.alert("خطأ", "تعذّر تحديد معرف الصالون. أعيدي تسجيل الدخول ثم حاولي مرة أخرى.");
            return;
        }
        // صاحبة الحساب = نفس معرف مستند الصالون في كل مكان (تقويم، حجز، ساعات عمل)
        const memberId = isAddingSelf
            ? stylistId.trim()
            : member?.id || `team_${Date.now()}`;
        const memberData = {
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
        }
        else if (member && member.firebaseUid) {
            memberData.firebaseUid = member.firebaseUid;
        }
        onSave(memberData);
    };
    // Helper function to get today's date at midnight (no time component)
    const getTodayAtMidnight = () => {
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        return today;
    };
    // Helper function to format date as YYYY-MM-DD
    const formatDateString = (date) => {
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
    const openEditOffPeriodModal = (index) => {
        const period = offPeriods[index];
        setEditingOffPeriodIndex(index);
        if ("date" in period) {
            // Single date
            setOffPeriodType("single");
            const date = new Date(period.date + "T00:00:00");
            setSingleOffDate(date);
            setRangeStartDate(null);
            setRangeEndDate(null);
        }
        else {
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
                react_native_1.Alert.alert("تنبيه", "يرجى اختيار تاريخ");
                return;
            }
            // Validate that the date is not in the past
            const today = getTodayAtMidnight();
            const selectedDate = new Date(singleOffDate);
            selectedDate.setHours(0, 0, 0, 0);
            if (selectedDate < today) {
                react_native_1.Alert.alert("تنبيه", "لا يمكن اختيار تاريخ في الماضي");
                return;
            }
            const dateStr = formatDateString(singleOffDate);
            const newPeriod = { date: dateStr };
            if (editingOffPeriodIndex !== null) {
                // Update existing
                const updated = [...offPeriods];
                updated[editingOffPeriodIndex] = newPeriod;
                setOffPeriods(updated);
            }
            else {
                // Add new
                setOffPeriods([...offPeriods, newPeriod]);
            }
        }
        else {
            // Range
            if (!rangeStartDate || !rangeEndDate) {
                react_native_1.Alert.alert("تنبيه", "يرجى اختيار تاريخ البداية والنهاية");
                return;
            }
            // Validate dates are not in the past
            const today = getTodayAtMidnight();
            const startDate = new Date(rangeStartDate);
            startDate.setHours(0, 0, 0, 0);
            const endDate = new Date(rangeEndDate);
            endDate.setHours(0, 0, 0, 0);
            if (startDate < today) {
                react_native_1.Alert.alert("تنبيه", "لا يمكن اختيار تاريخ البداية في الماضي");
                return;
            }
            if (endDate < today) {
                react_native_1.Alert.alert("تنبيه", "لا يمكن اختيار تاريخ النهاية في الماضي");
                return;
            }
            if (startDate > endDate) {
                react_native_1.Alert.alert("تنبيه", "تاريخ البداية يجب أن يكون قبل تاريخ النهاية");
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
            }
            else {
                // Add new
                setOffPeriods([...offPeriods, newPeriod]);
            }
        }
        closeOffPeriodModal();
    };
    // Remove off period
    const removeOffPeriod = (index) => {
        react_native_1.Alert.alert("تأكيد الحذف", "هل أنت متأكدة من حذف هذه الإجازة؟", [
            { text: "إلغاء", style: "cancel" },
            {
                text: "حذف",
                style: "destructive",
                onPress: () => {
                    setOffPeriods(offPeriods.filter((_, i) => i !== index));
                },
            },
        ]);
    };
    const handlePhotoUpload = async () => {
        try {
            const uri = await (0, image_upload_1.pickImage)(true, [1, 1]);
            if (!uri)
                return;
            const validation = await (0, image_upload_1.validateImageSize)(uri);
            if (!validation.valid) {
                react_native_1.Alert.alert("حجم الصورة كبير جداً", `حجم الصورة ${(0, image_upload_1.formatFileSize)(validation.size)} يتجاوز الحد الأقصى ${(0, image_upload_1.formatFileSize)(validation.maxSize)}`);
                return;
            }
            const memberId = member?.id || `team_${Date.now()}`;
            const uploadedUrl = await onUploadPhoto(memberId, uri);
            setPhoto(uploadedUrl);
        }
        catch (error) {
            react_native_1.Alert.alert("خطأ", error.message || "تعذّر رفع الصورة");
        }
    };
    // Helper functions for time parsing
    const parseTime = (timeStr) => {
        if (!timeStr)
            return { hour: 9, minute: 0 };
        const [hour, minute] = timeStr.split(":").map(Number);
        return { hour: hour || 9, minute: minute || 0 };
    };
    const formatTime = (hour, minute) => {
        return `${hour.toString().padStart(2, "0")}:${minute.toString().padStart(2, "0")}`;
    };
    const updateSchedule = (day, field, hour, minute) => {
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
            }
            else {
                setApplyToAllEndTime({ hour, minute });
            }
        }
        else {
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
    return (<react_native_1.Modal visible={visible} animationType="slide" transparent={true} onRequestClose={onCancel}>
      <react_native_1.View style={profile_styles_1.styles.modalOverlay}>
        <react_native_1.ScrollView style={profile_styles_1.styles.modalContent} contentContainerStyle={{ paddingBottom: 24, paddingHorizontal: 24 }} showsVerticalScrollIndicator={true}>
          <react_native_1.View style={profile_styles_1.styles.modalHeader}>
            <react_native_1.Text style={profile_styles_1.styles.modalTitle}>
              {isAddingSelf
            ? member
                ? "تعديل صاحبة الحساب"
                : "إضافة صاحبة الحساب"
            : member
                ? "تعديل عضو الفريق"
                : "إضافة عضو فريق"}
            </react_native_1.Text>
            <react_native_1.TouchableOpacity onPress={onCancel}>
              <vector_icons_1.Ionicons name="close" size={24} color="#666"/>
            </react_native_1.TouchableOpacity>
          </react_native_1.View>

          {/* Photo Upload */}
          <react_native_1.View style={profile_styles_1.styles.field}>
            <react_native_1.Text style={profile_styles_1.styles.label}>الصورة الشخصية</react_native_1.Text>
            <react_native_1.View style={profile_styles_1.styles.imageUploadContainer}>
              {photo ? (<react_native_1.View style={profile_styles_1.styles.imagePreview}>
                  <react_native_1.Image source={{ uri: photo }} style={profile_styles_1.styles.imagePreviewImage}/>
                  <react_native_1.TouchableOpacity style={profile_styles_1.styles.imageRemoveBtn} onPress={() => setPhoto(null)}>
                    <vector_icons_1.Ionicons name="close-circle" size={24} color="#e74c3c"/>
                  </react_native_1.TouchableOpacity>
                </react_native_1.View>) : (<react_native_1.View style={profile_styles_1.styles.imagePlaceholder}>
                  <vector_icons_1.Ionicons name="person" size={40} color="#ccc"/>
                  <react_native_1.Text style={profile_styles_1.styles.imagePlaceholderText}>لا توجد صورة</react_native_1.Text>
                </react_native_1.View>)}
              <react_native_1.TouchableOpacity style={[profile_styles_1.styles.imageUploadBtn, uploadingPhoto && profile_styles_1.styles.imageUploadBtnDisabled]} onPress={handlePhotoUpload} disabled={!!uploadingPhoto}>
                {uploadingPhoto ? (<react_native_1.ActivityIndicator size="small" color="#fff"/>) : (<>
                    <vector_icons_1.Ionicons name="cloud-upload-outline" size={20} color="#fff"/>
                    <react_native_1.Text style={profile_styles_1.styles.imageUploadBtnText}>
                      {photo ? "تغيير الصورة" : "رفع صورة"}
                    </react_native_1.Text>
                  </>)}
              </react_native_1.TouchableOpacity>
            </react_native_1.View>
          </react_native_1.View>

          {/* Name */}
          <react_native_1.View style={profile_styles_1.styles.field}>
            <react_native_1.Text style={profile_styles_1.styles.label}>الاسم *</react_native_1.Text>
            <CustomTextInput_1.CustomTextInput value={name} onChangeText={setName} style={profile_styles_1.styles.input} placeholder="اسم العضو" textAlign="right"/>
          </react_native_1.View>

          {isAddingSelf && !member && stylistId ? (<react_native_1.View style={profile_styles_1.styles.ownerIdInfoBox}>
              <react_native_1.Text style={profile_styles_1.styles.ownerIdInfoText}>
                المعرف الموحّد لصاحبة الحساب: {stylistId}
              </react_native_1.Text>
              <react_native_1.Text style={profile_styles_1.styles.ownerIdInfoHint}>
                نفس المعرف يُستخدم في التقويم وتطبيق العميلة وساعات العمل.
              </react_native_1.Text>
            </react_native_1.View>) : null}

          {/* Employee Role (Admin/Employee) - Disabled when adding account owner */}
          <react_native_1.View style={profile_styles_1.styles.field}>
            <react_native_1.Text style={profile_styles_1.styles.label}>نوع الحساب *</react_native_1.Text>
            <react_native_1.View style={profile_styles_1.styles.inlineDropdown}>
              <react_native_1.TouchableOpacity style={[
            profile_styles_1.styles.dropdownButton,
            isAddingSelf && profile_styles_1.styles.dropdownButtonDisabled
        ]} onPress={() => {
            if (!isAddingSelf) {
                setEmployeeRoleDropdownOpen(!employeeRoleDropdownOpen);
            }
        }} activeOpacity={isAddingSelf ? 1 : 0.8} disabled={isAddingSelf}>
                <react_native_1.Text style={[
            profile_styles_1.styles.dropdownValue,
            isAddingSelf && profile_styles_1.styles.dropdownValueDisabled
        ]}>
                  {isAddingSelf ? "صاحبة الحساب (Admin)" : employeeRole === "admin" ? "مدير (Admin)" : "موظف (Employee)"}
                </react_native_1.Text>
                {!isAddingSelf && <vector_icons_1.Ionicons name="chevron-down" size={18} color="#666"/>}
              </react_native_1.TouchableOpacity>
              {employeeRoleDropdownOpen && !isAddingSelf && (<react_native_1.View style={profile_styles_1.styles.dropdownOptions}>
                    <react_native_1.TouchableOpacity style={[
                profile_styles_1.styles.dropdownOption,
                employeeRole === "admin" && profile_styles_1.styles.dropdownOptionSelected,
            ]} onPress={() => {
                setEmployeeRole("admin");
                setEmployeeRoleDropdownOpen(false);
            }}>
                      <react_native_1.Text style={[
                profile_styles_1.styles.dropdownOptionText,
                employeeRole === "admin" && profile_styles_1.styles.dropdownOptionTextSelected,
            ]}>
                        مدير (Admin)
                      </react_native_1.Text>
                      {employeeRole === "admin" && (<react_native_1.View style={[profile_styles_1.styles.radioCircle, profile_styles_1.styles.radioCircleSelected]}>
                          <vector_icons_1.Ionicons name="checkmark" size={14} color="#fff"/>
                        </react_native_1.View>)}
                      {employeeRole !== "admin" && (<react_native_1.View style={profile_styles_1.styles.radioCircle}/>)}
                    </react_native_1.TouchableOpacity>
                    <react_native_1.View style={profile_styles_1.styles.dropdownDivider}/>
                    <react_native_1.TouchableOpacity style={[
                profile_styles_1.styles.dropdownOption,
                employeeRole === "employee" && profile_styles_1.styles.dropdownOptionSelected,
            ]} onPress={() => {
                setEmployeeRole("employee");
                setEmployeeRoleDropdownOpen(false);
            }}>
                      <react_native_1.Text style={[
                profile_styles_1.styles.dropdownOptionText,
                employeeRole === "employee" && profile_styles_1.styles.dropdownOptionTextSelected,
            ]}>
                        موظف (Employee)
                      </react_native_1.Text>
                      {employeeRole === "employee" && (<react_native_1.View style={[profile_styles_1.styles.radioCircle, profile_styles_1.styles.radioCircleSelected]}>
                          <vector_icons_1.Ionicons name="checkmark" size={14} color="#fff"/>
                        </react_native_1.View>)}
                      {employeeRole !== "employee" && (<react_native_1.View style={profile_styles_1.styles.radioCircle}/>)}
                    </react_native_1.TouchableOpacity>
                  </react_native_1.View>)}
              </react_native_1.View>
              <react_native_1.Text style={profile_styles_1.styles.hint}>
                {employeeRole === "admin"
            ? "المدير يمكنه الوصول إلى جميع الميزات وإدارة الموظفين الآخرين"
            : "الموظف يمكنه رؤية مواعيده ومبيعاته فقط، ولا يمكنه الوصول إلى إدارة الحساب"}
              </react_native_1.Text>
            </react_native_1.View>
          )}

          {/* Role */}
          <react_native_1.View style={profile_styles_1.styles.field}>
            <react_native_1.Text style={profile_styles_1.styles.label}>الدور الوظيفي *</react_native_1.Text>
            <CustomTextInput_1.CustomTextInput value={role} onChangeText={setRole} style={profile_styles_1.styles.input} placeholder="مثال: مصففة شعر، خبيرة مكياج" textAlign="right"/>
          </react_native_1.View>

          {/* Invite Credentials - Hidden when adding self */}
          {!isAddingSelf && (<react_native_1.View style={profile_styles_1.styles.field}>
              <react_native_1.Text style={profile_styles_1.styles.label}>رابط الدعوة</react_native_1.Text>
            {!inviteCredentials ? (<react_native_1.TouchableOpacity style={[profile_styles_1.styles.inviteButton, generatingCredentials && profile_styles_1.styles.inviteButtonDisabled]} onPress={generateInviteCredentials} disabled={generatingCredentials}>
                {generatingCredentials ? (<react_native_1.ActivityIndicator size="small" color={ACCENT}/>) : (<vector_icons_1.Ionicons name="link-outline" size={18} color={ACCENT}/>)}
                <react_native_1.Text style={profile_styles_1.styles.inviteButtonText}>
                  {generatingCredentials ? "جاري الإنشاء..." : "إنشاء رابط الدعوة"}
                </react_native_1.Text>
              </react_native_1.TouchableOpacity>) : (<react_native_1.View style={profile_styles_1.styles.inviteCredentialsContainer}>
                <react_native_1.View style={profile_styles_1.styles.inviteCredentialRow}>
                  <react_native_1.Text style={profile_styles_1.styles.inviteLabel}>اسم المستخدم:</react_native_1.Text>
                  <react_native_1.Text style={profile_styles_1.styles.inviteValue} selectable>{inviteCredentials.username}</react_native_1.Text>
                  <react_native_1.TouchableOpacity onPress={() => {
                    // Copy to clipboard (you may need to add Clipboard from expo-clipboard)
                    react_native_1.Alert.alert("تم النسخ", "تم نسخ اسم المستخدم");
                }}>
                    <vector_icons_1.Ionicons name="copy-outline" size={18} color={ACCENT}/>
                  </react_native_1.TouchableOpacity>
                </react_native_1.View>
                <react_native_1.View style={profile_styles_1.styles.inviteCredentialRow}>
                  <react_native_1.Text style={profile_styles_1.styles.inviteLabel}>كلمة المرور:</react_native_1.Text>
                  <react_native_1.Text style={profile_styles_1.styles.inviteValue} selectable>{inviteCredentials.password}</react_native_1.Text>
                  <react_native_1.TouchableOpacity onPress={() => {
                    react_native_1.Alert.alert("تم النسخ", "تم نسخ كلمة المرور");
                }}>
                    <vector_icons_1.Ionicons name="copy-outline" size={18} color={ACCENT}/>
                  </react_native_1.TouchableOpacity>
                </react_native_1.View>
                {inviteCredentials.inviteLink && (<react_native_1.View style={profile_styles_1.styles.inviteCredentialRow}>
                    <react_native_1.Text style={profile_styles_1.styles.inviteLabel}>رابط الدعوة:</react_native_1.Text>
                    <react_native_1.Text style={profile_styles_1.styles.inviteValue} selectable>{inviteCredentials.inviteLink}</react_native_1.Text>
                    <react_native_1.TouchableOpacity onPress={() => {
                        react_native_1.Alert.alert("تم النسخ", "تم نسخ رابط الدعوة");
                    }}>
                      <vector_icons_1.Ionicons name="copy-outline" size={18} color={ACCENT}/>
                    </react_native_1.TouchableOpacity>
                  </react_native_1.View>)}
                <react_native_1.TouchableOpacity style={profile_styles_1.styles.regenerateButton} onPress={() => {
                    react_native_1.Alert.alert("تأكيد", "هل تريد إنشاء بيانات دعوة جديدة؟ سيتم استبدال البيانات الحالية.", [
                        { text: "إلغاء", style: "cancel" },
                        {
                            text: "إنشاء جديد",
                            onPress: () => {
                                setInviteCredentials(null);
                                setShowInviteCredentials(false);
                            },
                        },
                    ]);
                }}>
                  <react_native_1.Text style={profile_styles_1.styles.regenerateButtonText}>إنشاء بيانات جديدة</react_native_1.Text>
                </react_native_1.TouchableOpacity>
              </react_native_1.View>)}
            <react_native_1.Text style={profile_styles_1.styles.hint}>
              يمكنك إنشاء رابط دعوة مع اسم مستخدم وكلمة مرور للموظف للدخول إلى حسابه
            </react_native_1.Text>
          </react_native_1.View>)}

          {/* Service Tags */}
          <react_native_1.View style={profile_styles_1.styles.field}>
            <react_native_1.Text style={profile_styles_1.styles.label}>علامات الخدمة *</react_native_1.Text>
            <react_native_1.Text style={[profile_styles_1.styles.hint, { marginBottom: 12 }]}>
              اختري واحدة على الأقل من المجموعات المتوفرة
            </react_native_1.Text>
            {availableServiceGroups.length === 0 ? (<react_native_1.Text style={[profile_styles_1.styles.hint, { color: "#999" }]}>
                لا توجد مجموعات خدمات متاحة. يرجى إضافة خدمات أولاً.
              </react_native_1.Text>) : (<react_native_1.View style={profile_styles_1.styles.tagsContainer}>
                {availableServiceGroups.map((group) => {
                const isSelected = serviceTags.includes(group);
                return (<react_native_1.TouchableOpacity key={group} style={[
                        profile_styles_1.styles.tagButton,
                        isSelected && profile_styles_1.styles.tagButtonSelected,
                    ]} onPress={() => toggleServiceTag(group)}>
                      <react_native_1.Text style={[
                        profile_styles_1.styles.tagButtonText,
                        isSelected && profile_styles_1.styles.tagButtonTextSelected,
                    ]}>
                        {group}
                      </react_native_1.Text>
                      {isSelected && (<vector_icons_1.Ionicons name="checkmark" size={18} color="#fff" style={{ marginRight: 6 }}/>)}
                    </react_native_1.TouchableOpacity>);
            })}
              </react_native_1.View>)}
          </react_native_1.View>

          <react_native_1.View style={[profile_styles_1.styles.field, { marginTop: 24 }]}>
            <react_native_1.Text style={[profile_styles_1.styles.hint, { textAlign: 'right' }]}>
              ساعات العمل والإجازات تُعدَّل من أيقونة الساعة في التقويم.
            </react_native_1.Text>
          </react_native_1.View>

          {/* Off Period Modal — legacy UI hidden; vacations managed in calendar */}
          <react_native_1.Modal visible={showOffPeriodModal} transparent={true} animationType="slide" onRequestClose={closeOffPeriodModal}>
            <react_native_1.View style={[profile_styles_1.styles.modalOverlay, { justifyContent: "flex-end" }]}>
              <react_native_1.ScrollView style={profile_styles_1.styles.offPeriodModalContent} contentContainerStyle={{ paddingBottom: 24, paddingHorizontal: 16 }} showsVerticalScrollIndicator={true}>
                <react_native_1.View style={profile_styles_1.styles.modalHeader}>
                  <react_native_1.Text style={profile_styles_1.styles.modalTitle}>
                    {editingOffPeriodIndex !== null ? "تعديل الإجازة" : "إضافة إجازة"}
                  </react_native_1.Text>
                  <react_native_1.TouchableOpacity onPress={closeOffPeriodModal}>
                    <vector_icons_1.Ionicons name="close" size={24} color="#666"/>
                  </react_native_1.TouchableOpacity>
                </react_native_1.View>
                  {/* Off Period Type Selector */}
                  <react_native_1.View style={profile_styles_1.styles.offPeriodTypeSelector}>
                    <react_native_1.TouchableOpacity style={[
            profile_styles_1.styles.offPeriodTypeButton,
            offPeriodType === "single" && profile_styles_1.styles.offPeriodTypeButtonActive,
        ]} onPress={() => setOffPeriodType("single")}>
                      <react_native_1.Text style={[
            profile_styles_1.styles.offPeriodTypeButtonText,
            offPeriodType === "single" && profile_styles_1.styles.offPeriodTypeButtonTextActive,
        ]}>
                        يوم واحد
                      </react_native_1.Text>
                    </react_native_1.TouchableOpacity>
                    <react_native_1.TouchableOpacity style={[
            profile_styles_1.styles.offPeriodTypeButton,
            offPeriodType === "range" && profile_styles_1.styles.offPeriodTypeButtonActive,
        ]} onPress={() => setOffPeriodType("range")}>
                      <react_native_1.Text style={[
            profile_styles_1.styles.offPeriodTypeButtonText,
            offPeriodType === "range" && profile_styles_1.styles.offPeriodTypeButtonTextActive,
        ]}>
                        فترة
                      </react_native_1.Text>
                    </react_native_1.TouchableOpacity>
                  </react_native_1.View>

                  {/* Single Date Input */}
                  {offPeriodType === "single" && (<react_native_1.View style={[profile_styles_1.styles.field, { alignItems: 'flex-start' }]}>
                      <react_native_1.Text style={profile_styles_1.styles.label}>التاريخ</react_native_1.Text>
                      <react_native_1.TouchableOpacity style={profile_styles_1.styles.dateButton} onPress={() => setShowSingleDatePicker(true)}>
                        <react_native_1.Text style={profile_styles_1.styles.dateButtonText}>
                          {singleOffDate
                ? singleOffDate.toLocaleDateString('en-US')
                : 'اختاري التاريخ'}
                        </react_native_1.Text>
                        <vector_icons_1.Ionicons name="calendar-outline" size={20} color={ACCENT}/>
                      </react_native_1.TouchableOpacity>
                      {showSingleDatePicker && (react_native_1.Platform.OS === "ios" ? (<react_native_1.Modal visible={showSingleDatePicker} transparent={true} animationType="slide" onRequestClose={() => setShowSingleDatePicker(false)}>
                            <react_native_1.TouchableOpacity style={profile_styles_1.styles.datePickerModalOverlay} activeOpacity={1} onPress={() => setShowSingleDatePicker(false)}>
                              <react_native_1.TouchableOpacity style={profile_styles_1.styles.datePickerModalContent} activeOpacity={1} onPress={(e) => e.stopPropagation()}>
                                <react_native_1.View style={profile_styles_1.styles.datePickerModalHeader}>
                                  <react_native_1.Text style={profile_styles_1.styles.datePickerModalTitle}>اختاري التاريخ</react_native_1.Text>
                                  <react_native_1.TouchableOpacity onPress={() => setShowSingleDatePicker(false)}>
                                    <vector_icons_1.Ionicons name="checkmark" size={24} color={ACCENT}/>
                                  </react_native_1.TouchableOpacity>
                                </react_native_1.View>
                                <datetimepicker_1.default value={singleOffDate || getTodayAtMidnight()} mode="date" display="spinner" minimumDate={getTodayAtMidnight()} onChange={(event, selectedDate) => {
                    if (selectedDate) {
                        const today = getTodayAtMidnight();
                        const selected = new Date(selectedDate);
                        selected.setHours(0, 0, 0, 0);
                        if (selected >= today) {
                            setSingleOffDate(selectedDate);
                        }
                    }
                }} style={profile_styles_1.styles.datePickerIOS}/>
                              </react_native_1.TouchableOpacity>
                            </react_native_1.TouchableOpacity>
                          </react_native_1.Modal>) : (<datetimepicker_1.default value={singleOffDate || getTodayAtMidnight()} mode="date" display="default" minimumDate={getTodayAtMidnight()} onChange={(event, selectedDate) => {
                    setShowSingleDatePicker(false);
                    if (event.type === "set" && selectedDate) {
                        const today = getTodayAtMidnight();
                        const selected = new Date(selectedDate);
                        selected.setHours(0, 0, 0, 0);
                        if (selected >= today) {
                            setSingleOffDate(selectedDate);
                        }
                    }
                }}/>))}
                    </react_native_1.View>)}

                  {/* Date Range Input */}
                  {offPeriodType === "range" && (<react_native_1.View>
                      <react_native_1.View style={[profile_styles_1.styles.field, { alignItems: 'flex-start' }]}>
                        <react_native_1.Text style={profile_styles_1.styles.label}>تاريخ البداية</react_native_1.Text>
                        <react_native_1.TouchableOpacity style={profile_styles_1.styles.dateButton} onPress={() => setShowRangeStartPicker(true)}>
                          <react_native_1.Text style={profile_styles_1.styles.dateButtonText}>
                            {rangeStartDate
                ? rangeStartDate.toLocaleDateString('en-US')
                : 'اختاري تاريخ البداية'}
                          </react_native_1.Text>
                          <vector_icons_1.Ionicons name="calendar-outline" size={20} color={ACCENT}/>
                        </react_native_1.TouchableOpacity>
                        {showRangeStartPicker && (react_native_1.Platform.OS === "ios" ? (<react_native_1.Modal visible={showRangeStartPicker} transparent={true} animationType="slide" onRequestClose={() => setShowRangeStartPicker(false)}>
                              <react_native_1.TouchableOpacity style={profile_styles_1.styles.datePickerModalOverlay} activeOpacity={1} onPress={() => setShowRangeStartPicker(false)}>
                                <react_native_1.TouchableOpacity style={profile_styles_1.styles.datePickerModalContent} activeOpacity={1} onPress={(e) => e.stopPropagation()}>
                                  <react_native_1.View style={profile_styles_1.styles.datePickerModalHeader}>
                                    <react_native_1.Text style={profile_styles_1.styles.datePickerModalTitle}>تاريخ البداية</react_native_1.Text>
                                    <react_native_1.TouchableOpacity onPress={() => setShowRangeStartPicker(false)}>
                                      <vector_icons_1.Ionicons name="checkmark" size={24} color={ACCENT}/>
                                    </react_native_1.TouchableOpacity>
                                  </react_native_1.View>
                                  <datetimepicker_1.default value={rangeStartDate || getTodayAtMidnight()} mode="date" display="spinner" minimumDate={getTodayAtMidnight()} onChange={(event, selectedDate) => {
                    if (selectedDate) {
                        const today = getTodayAtMidnight();
                        const selected = new Date(selectedDate);
                        selected.setHours(0, 0, 0, 0);
                        if (selected >= today) {
                            setRangeStartDate(selectedDate);
                        }
                    }
                }} style={profile_styles_1.styles.datePickerIOS}/>
                                </react_native_1.TouchableOpacity>
                              </react_native_1.TouchableOpacity>
                            </react_native_1.Modal>) : (<datetimepicker_1.default value={rangeStartDate || getTodayAtMidnight()} mode="date" display="default" minimumDate={getTodayAtMidnight()} onChange={(event, selectedDate) => {
                    setShowRangeStartPicker(false);
                    if (event.type === "set" && selectedDate) {
                        const today = getTodayAtMidnight();
                        const selected = new Date(selectedDate);
                        selected.setHours(0, 0, 0, 0);
                        if (selected >= today) {
                            setRangeStartDate(selectedDate);
                        }
                    }
                }}/>))}
                      </react_native_1.View>
                      <react_native_1.View style={[profile_styles_1.styles.field, { alignItems: 'flex-start' }]}>
                        <react_native_1.Text style={profile_styles_1.styles.label}>تاريخ النهاية</react_native_1.Text>
                        <react_native_1.TouchableOpacity style={profile_styles_1.styles.dateButton} onPress={() => setShowRangeEndPicker(true)}>
                          <react_native_1.Text style={profile_styles_1.styles.dateButtonText}>
                            {rangeEndDate
                ? rangeEndDate.toLocaleDateString('en-US')
                : 'اختاري تاريخ النهاية'}
                          </react_native_1.Text>
                          <vector_icons_1.Ionicons name="calendar-outline" size={20} color={ACCENT}/>
                        </react_native_1.TouchableOpacity>
                        {showRangeEndPicker && (react_native_1.Platform.OS === "ios" ? (<react_native_1.Modal visible={showRangeEndPicker} transparent={true} animationType="slide" onRequestClose={() => setShowRangeEndPicker(false)}>
                              <react_native_1.TouchableOpacity style={profile_styles_1.styles.datePickerModalOverlay} activeOpacity={1} onPress={() => setShowRangeEndPicker(false)}>
                                <react_native_1.TouchableOpacity style={profile_styles_1.styles.datePickerModalContent} activeOpacity={1} onPress={(e) => e.stopPropagation()}>
                                  <react_native_1.View style={profile_styles_1.styles.datePickerModalHeader}>
                                    <react_native_1.Text style={profile_styles_1.styles.datePickerModalTitle}>تاريخ النهاية</react_native_1.Text>
                                    <react_native_1.TouchableOpacity onPress={() => setShowRangeEndPicker(false)}>
                                      <vector_icons_1.Ionicons name="checkmark" size={24} color={ACCENT}/>
                                    </react_native_1.TouchableOpacity>
                                  </react_native_1.View>
                                  <datetimepicker_1.default value={rangeEndDate || getTodayAtMidnight()} mode="date" display="spinner" minimumDate={rangeStartDate ? (() => {
                    const start = new Date(rangeStartDate);
                    start.setHours(0, 0, 0, 0);
                    return start;
                })() : getTodayAtMidnight()} onChange={(event, selectedDate) => {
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
                }} style={profile_styles_1.styles.datePickerIOS}/>
                                </react_native_1.TouchableOpacity>
                              </react_native_1.TouchableOpacity>
                            </react_native_1.Modal>) : (<datetimepicker_1.default value={rangeEndDate || getTodayAtMidnight()} mode="date" display="default" minimumDate={rangeStartDate ? (() => {
                    const start = new Date(rangeStartDate);
                    start.setHours(0, 0, 0, 0);
                    return start;
                })() : getTodayAtMidnight()} onChange={(event, selectedDate) => {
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
                }}/>))}
                      </react_native_1.View>
                    </react_native_1.View>)}

                <react_native_1.View style={profile_styles_1.styles.modalActions}>
                  <react_native_1.TouchableOpacity style={profile_styles_1.styles.cancelBtn} onPress={closeOffPeriodModal}>
                    <react_native_1.Text style={profile_styles_1.styles.cancelBtnText}>إلغاء</react_native_1.Text>
                  </react_native_1.TouchableOpacity>
                  <react_native_1.TouchableOpacity style={[
            profile_styles_1.styles.saveBtn,
            (offPeriodType === "single" && !singleOffDate) ||
                (offPeriodType === "range" && (!rangeStartDate || !rangeEndDate))
                ? profile_styles_1.styles.saveBtnDisabled
                : null,
        ]} onPress={saveOffPeriod} disabled={(offPeriodType === "single" && !singleOffDate) ||
            (offPeriodType === "range" && (!rangeStartDate || !rangeEndDate))}>
                    <react_native_1.Text style={profile_styles_1.styles.saveBtnText}>حفظ</react_native_1.Text>
                  </react_native_1.TouchableOpacity>
                </react_native_1.View>
              </react_native_1.ScrollView>
            </react_native_1.View>
          </react_native_1.Modal>

          {/* Actions */}
          <react_native_1.View style={profile_styles_1.styles.modalActions}>
            <react_native_1.TouchableOpacity style={profile_styles_1.styles.cancelBtn} onPress={onCancel}>
              <react_native_1.Text style={profile_styles_1.styles.cancelBtnText}>إلغاء</react_native_1.Text>
            </react_native_1.TouchableOpacity>
            <react_native_1.TouchableOpacity style={profile_styles_1.styles.saveBtn} onPress={handleSave}>
              <react_native_1.Text style={profile_styles_1.styles.saveBtnText}>حفظ</react_native_1.Text>
            </react_native_1.TouchableOpacity>
          </react_native_1.View>

          {member && onDelete && (<react_native_1.TouchableOpacity style={profile_styles_1.styles.dangerTextButton} onPress={() => onDelete(member.id, member.name)}>
              <react_native_1.Text style={profile_styles_1.styles.dangerTextButtonLabel}>حذف هذا العضو نهائياً</react_native_1.Text>
            </react_native_1.TouchableOpacity>)}
        </react_native_1.ScrollView>
      </react_native_1.View>
      
      {/* Time Picker Modal */}
      <react_native_1.Modal visible={showTimePickerModal} animationType="slide" transparent={true} onRequestClose={() => setShowTimePickerModal(false)}>
        <react_native_1.View style={profile_styles_1.styles.modalOverlay}>
          <react_native_1.View style={profile_styles_1.styles.timePickerModalContent}>
            <react_native_1.View style={profile_styles_1.styles.modalHeader}>
              <react_native_1.Text style={profile_styles_1.styles.modalTitle}>اختاري الوقت</react_native_1.Text>
              <react_native_1.TouchableOpacity onPress={() => setShowTimePickerModal(false)}>
                <vector_icons_1.Ionicons name="close" size={24} color="#666"/>
              </react_native_1.TouchableOpacity>
            </react_native_1.View>
            
            <react_native_1.View style={profile_styles_1.styles.timePickerModalBody}>
              <react_native_1.View style={profile_styles_1.styles.timePickerRow}>
                <react_native_1.View style={profile_styles_1.styles.timePickerColumn}>
                  <react_native_1.Text style={profile_styles_1.styles.timePickerLabel}>الساعة</react_native_1.Text>
                  <react_native_1.View style={profile_styles_1.styles.largePickerContainer}>
                    <picker_1.Picker selectedValue={tempHour} onValueChange={setTempHour} style={profile_styles_1.styles.largeTimePicker} itemStyle={profile_styles_1.styles.largePickerItem}>
                      {hours.map((h) => (<picker_1.Picker.Item key={h} label={h.toString().padStart(2, "0")} value={h}/>))}
                    </picker_1.Picker>
                  </react_native_1.View>
                </react_native_1.View>
                
                <react_native_1.Text style={profile_styles_1.styles.largeTimeSeparator}>:</react_native_1.Text>
                
                <react_native_1.View style={profile_styles_1.styles.timePickerColumn}>
                  <react_native_1.Text style={profile_styles_1.styles.timePickerLabel}>الدقيقة</react_native_1.Text>
                  <react_native_1.View style={profile_styles_1.styles.largePickerContainer}>
                    <picker_1.Picker selectedValue={tempMinute} onValueChange={setTempMinute} style={profile_styles_1.styles.largeTimePicker} itemStyle={profile_styles_1.styles.largePickerItem}>
                      {minutes.map((m) => (<picker_1.Picker.Item key={m} label={m.toString().padStart(2, "0")} value={m}/>))}
                    </picker_1.Picker>
                  </react_native_1.View>
                </react_native_1.View>
              </react_native_1.View>
              
              <react_native_1.View style={profile_styles_1.styles.timePickerPreview}>
                <react_native_1.Text style={profile_styles_1.styles.timePickerPreviewText}>
                  {formatTime(tempHour, tempMinute)}
                </react_native_1.Text>
              </react_native_1.View>
              
              <react_native_1.View style={profile_styles_1.styles.modalActions}>
                <react_native_1.TouchableOpacity style={profile_styles_1.styles.cancelBtn} onPress={() => setShowTimePickerModal(false)}>
                  <react_native_1.Text style={profile_styles_1.styles.cancelBtnText}>إلغاء</react_native_1.Text>
                </react_native_1.TouchableOpacity>
                <react_native_1.TouchableOpacity style={profile_styles_1.styles.saveBtn} onPress={() => {
            if (editingTime) {
                updateSchedule(editingTime.day, editingTime.field, tempHour, tempMinute);
            }
            setShowTimePickerModal(false);
            setEditingTime(null);
        }}>
                  <react_native_1.Text style={profile_styles_1.styles.saveBtnText}>تأكيد</react_native_1.Text>
                </react_native_1.TouchableOpacity>
              </react_native_1.View>
            </react_native_1.View>
          </react_native_1.View>
        </react_native_1.View>
      </react_native_1.Modal>
    </react_native_1.Modal>);
}
