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
import { useAuth } from "../../../context/AuthContext";
import { usePermissions } from "../../../hooks/usePermissions";
import { stylistFirebaseService } from "../../../lib/stylist/firebase-service";
import type { StylistTeamMember } from "../../../lib/stylist/types";
// Use Firestore API instead of mock
import { providerFirebaseApi as providerApi } from "../../../lib/provider/firebase-provider-api";
import { httpsCallable } from "firebase/functions";
import { functions } from "../../../lib/firebase";
import type { ProviderProfile, ServiceWithDuration } from "../../../lib/provider/types";
import { normalizeArabicDigits as normArDigits } from "../../../lib/arabicDigits";
import { AppHeader } from "../../../components/ui";
import { SafeAreaView } from "react-native-safe-area-context";
import { DesignSystem } from "../../../utils/designSystem";
import { pickImage, uploadImage, validateImageSize, formatFileSize } from "../../../lib/storage/image-upload";
import LocationPicker from "../../../components/LocationPicker";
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
} from '../../../lib/services/firebase-service';
import type { ServiceDocument } from '../../../lib/services/types';

const ACCENT = DesignSystem.colors.primary;

export default function ProfilePage() {
  const [fontsLoaded] = useFonts({
    NotoNaskhArabic_400Regular,
    NotoNaskhArabic_500Medium,
    NotoNaskhArabic_600SemiBold,
    NotoNaskhArabic_700Bold,
  });

  const params = useLocalSearchParams();
  const isEmployeeMode = params.employee === 'true';
  const { user } = useAuth();
  const { isEmployee } = usePermissions();

  const [profile, setProfile] = useState<ProviderProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  
  // Employee-specific state
  const [employeeData, setEmployeeData] = useState<StylistTeamMember | null>(null);

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [city, setCity] = useState("");
  const [area, setArea] = useState("");
  const [serviceType, setServiceType] = useState<"both" | "location" | "home">("both");
  const [serviceTypeOpen, setServiceTypeOpen] = useState(false);
  const [deliveryFee, setDeliveryFee] = useState("");
  const [address, setAddress] = useState("");
  const [bio, setBio] = useState("");
  const [servicesWithDuration, setServicesWithDuration] = useState<ServiceWithDuration[]>([]);
  const [showServiceModal, setShowServiceModal] = useState(false);
  const [serviceSaveIntent, setServiceSaveIntent] = useState<"create" | "update">("create");
  /** Firestore document ID for the row being edited — set only when save intent is "update" */
  const [firestoreServiceDocId, setFirestoreServiceDocId] = useState<string | null>(null);
  const [editingService, setEditingService] = useState<ServiceWithDuration | null>(null);
  const [editingServiceFull, setEditingServiceFull] = useState<ServiceDocument | null>(null);
  const [bufferTimeMinutes, setBufferTimeMinutes] = useState("");
  const [editingBufferTime, setEditingBufferTime] = useState(false);
  const [priceMin, setPriceMin] = useState("");
  const [priceMax, setPriceMax] = useState("");
  const [prepaymentOnly, setPrepaymentOnly] = useState(false);
  const [depositPercent, setDepositPercent] = useState("");
  const [savedDepositPercent, setSavedDepositPercent] = useState("");
  const [depositMode, setDepositMode] = useState<"percent" | "fixed_order" | "per_service">("percent");
  const [savedDepositMode, setSavedDepositMode] = useState<"percent" | "fixed_order" | "per_service">("percent");
  const [depositFixedAmount, setDepositFixedAmount] = useState("");
  const [savedDepositFixedAmount, setSavedDepositFixedAmount] = useState("");
  const [depositPerServiceAmount, setDepositPerServiceAmount] = useState("");
  const [savedDepositPerServiceAmount, setSavedDepositPerServiceAmount] = useState("");
  const [paymentType, setPaymentType] = useState<"prepayment" | "deposit" | "payLater">("payLater");
  const [paymentTypeOpen, setPaymentTypeOpen] = useState(false);
  const [instagram, setInstagram] = useState("");
  const [tiktok, setTiktok] = useState("");
  const [snapchat, setSnapchat] = useState("");
  const [instagramUrl, setInstagramUrl] = useState("");
  const [whatsappNumber, setWhatsappNumber] = useState("");
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [locationPickerVisible, setLocationPickerVisible] = useState(false);
  const [coords, setCoords] = useState<{ latitude: number; longitude: number } | null>(null);
  const [teamMembers, setTeamMembers] = useState<Array<{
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
  }>>([]);
  const [showTeamMemberModal, setShowTeamMemberModal] = useState(false);
  const [isAddingSelf, setIsAddingSelf] = useState(false);
  const [editingTeamMember, setEditingTeamMember] = useState<{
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
  } | null>(null);
  const [availableServiceGroups, setAvailableServiceGroups] = useState<string[]>([]);
  const [uploadingTeamPhoto, setUploadingTeamPhoto] = useState<string | null>(null); // Track which team member is uploading

  const normalizeArabicDigits = normArDigits;

  useEffect(() => {
    loadProfile();
  }, [isEmployeeMode, isEmployee, user]);

  const loadProfile = async () => {
    try {
      setLoading(true);
      
      // If employee mode, load employee data instead
      if ((isEmployeeMode || isEmployee) && user?.stylistId && user?.teamMemberId) {
        const employee = await stylistFirebaseService.getEmployeeTeamMemberData(
          user.stylistId,
          user.teamMemberId
        );
        if (employee) {
          setEmployeeData(employee);
          setName(employee.name || "");
          setImageUrl(employee.photo || null);
          // Load schedule and off periods for employee
          if (employee.scheduleTemplate) {
            // Employee schedule is already loaded in employeeData
          }
          if (employee.offPeriods) {
            // Employee off periods are already loaded in employeeData
          }
        }
        setLoading(false);
        return;
      }
      
      // Admin mode: load full profile
      const data = await providerApi.getProfile();
      setProfile(data);
      setName(data.name || "");
      setPhone(data.phone || "");
      setEmail(data.email || "");
      setCity(data.city || "");
      setArea(data.area || data.district || "");
      setServiceType((data.serviceType as any) || "both");
      setDeliveryFee(data.deliveryFee?.toString() || "");
      setAddress(data.address || "");
      setBio(data.bio || "");
      
      // Load services from Firestore subcollection
      try {
        const services = await getAllServices();
        // Convert ServiceDocument to ServiceWithDuration format
        const servicesWithDuration: ServiceWithDuration[] = services.map(service => ({
          id: service.id,
          name: service.name,
          durationMinutes: service.duration,
        }));
        setServicesWithDuration(servicesWithDuration);
        console.log('✅ Loaded', servicesWithDuration.length, 'services from subcollection');
        
        // Extract unique service groups for service tags
        const uniqueGroups = Array.from(new Set(
          services
            .map(s => s.group)
            .filter(g => g && g.trim() && g.length > 0)
        ));
        setAvailableServiceGroups(uniqueGroups);
        console.log('✅ Available service groups:', uniqueGroups);
      } catch (serviceError) {
        console.error('Error loading services:', serviceError);
        // Fallback to services from profile if subcollection fails
        setServicesWithDuration(data.servicesWithDuration || []);
        setAvailableServiceGroups([]);
      }
      setPriceMin(data.priceRange?.min?.toString() || "");
      setPriceMax(data.priceRange?.max?.toString() || "");
      setPrepaymentOnly(data.prepaymentOnly === true);
      const depositValue = data.depositPercent?.toString() || "";
      setDepositPercent(depositValue);
      setSavedDepositPercent(depositValue);
      const fixedStr = data.depositFixedAmount != null ? String(data.depositFixedAmount) : "";
      const perStr = data.depositPerServiceAmount != null ? String(data.depositPerServiceAmount) : "";
      setDepositFixedAmount(fixedStr);
      setSavedDepositFixedAmount(fixedStr);
      setDepositPerServiceAmount(perStr);
      setSavedDepositPerServiceAmount(perStr);
      let dm: "percent" | "fixed_order" | "per_service" = "percent";
      if (data.depositMode === "fixed_order" || (data.depositFixedAmount != null && data.depositFixedAmount > 0)) {
        dm = "fixed_order";
      } else if (data.depositMode === "per_service" || (data.depositPerServiceAmount != null && data.depositPerServiceAmount > 0)) {
        dm = "per_service";
      } else if (data.depositMode === "percent") {
        dm = "percent";
      } else if (data.depositPercent != null && data.depositPercent > 0) {
        dm = "percent";
      }
      setDepositMode(dm);
      setSavedDepositMode(dm);
      if (data.prepaymentOnly === true) {
        setPaymentType("prepayment");
      } else if (
        (data.depositPercent != null && data.depositPercent > 0) ||
        (data.depositFixedAmount != null && data.depositFixedAmount > 0) ||
        (data.depositPerServiceAmount != null && data.depositPerServiceAmount > 0)
      ) {
        setPaymentType("deposit");
      } else {
        setPaymentType("payLater");
      }
      setInstagram(data.socialMedia?.instagram || "");
      setTiktok(data.socialMedia?.tiktok || "");
      setSnapchat(data.socialMedia?.snapchat || "");
      setInstagramUrl(data.contact?.instagramUrl || "");
      setWhatsappNumber(data.contact?.whatsappNumber || "");
      setLogoUrl(data.logo || data.profileImage || null); // Load logo
      setImageUrl(data.image || data.profileImage || null); // Load image
      setCoords(data.coords || null); // Load coordinates
      const loadedTeam = data.team || [];
      setTeamMembers(loadedTeam); // Load team members
      
      // Auto-set first employee as admin if there's only one member
      if (loadedTeam.length === 1 && !loadedTeam[0].employeeRole) {
        setTeamMembers([{ ...loadedTeam[0], employeeRole: "admin" }]);
      }
    } catch (error) {
      Alert.alert("خطأ", "تعذّر تحميل الملف الشخصي");
    } finally {
      setLoading(false);
    }
  };

  // Auto-set first employee as admin when team has only one member
  useEffect(() => {
    if (teamMembers.length === 1 && !teamMembers[0].employeeRole) {
      setTeamMembers([{ ...teamMembers[0], employeeRole: "admin" }]);
    }
  }, [teamMembers.length]);

  const handleSave = async () => {
    if (!profile) return;
    if (!name.trim() || !phone.trim()) {
      Alert.alert("تنبيه", "الاسم والجوال مطلوبان");
      return;
    }
    
    // Validation: Freelancer must have at least 1 team member
    const isFreelancer = profile.isFreelancer === true;
    if (isFreelancer && teamMembers.length === 0) {
      Alert.alert("تنبيه", "يجب إضافة عضو فريق واحد على الأقل (نفسك)");
      return;
    }

    if (paymentType === "deposit") {
      if (depositMode === "percent") {
        const p = parseFloat(normalizeArabicDigits(depositPercent));
        if (!depositPercent.trim() || isNaN(p) || p <= 0 || p > 100) {
          Alert.alert("تنبيه", "أدخلي نسبة عربون صحيحة بين 1 و 100");
          return;
        }
      } else if (depositMode === "fixed_order") {
        const v = parseFloat(normalizeArabicDigits(depositFixedAmount));
        if (!depositFixedAmount.trim() || isNaN(v) || v <= 0) {
          Alert.alert("تنبيه", "أدخلي مبلغ عربون أكبر من صفر للطلب كاملاً");
          return;
        }
      } else {
        const v = parseFloat(normalizeArabicDigits(depositPerServiceAmount));
        if (!depositPerServiceAmount.trim() || isNaN(v) || v <= 0) {
          Alert.alert("تنبيه", "أدخلي مبلغ عربون أكبر من صفر لكل خدمة");
          return;
        }
      }
    }

    try {
      setSaving(true);
      const updated = await providerApi.updateProfile({
        name: name.trim(),
        phone: phone.trim(),
        email: email.trim() || null,
        city: city.trim() || null,
        area: area.trim() || null,
        serviceType,
        deliveryFee: (serviceType === "home" || serviceType === "both") && deliveryFee.trim() 
          ? (() => {
              const parsed = parseFloat(normalizeArabicDigits(deliveryFee));
              return isNaN(parsed) ? null : parsed;
            })()
          : null,
        coords: coords || null,
        address: address.trim() || null,
        bio: bio.trim() || null,
        servicesWithDuration: servicesWithDuration,
        bufferTimeMinutes: bufferTimeMinutes.trim() 
          ? (() => {
              const parsed = parseInt(normalizeArabicDigits(bufferTimeMinutes), 10);
              return isNaN(parsed) ? null : Math.max(0, parsed); // Ensure non-negative
            })()
          : null,
        priceRange: (priceMin || priceMax) ? {
          min: priceMin ? parseInt(normalizeArabicDigits(priceMin), 10) : null,
          max: priceMax ? parseInt(normalizeArabicDigits(priceMax), 10) : null,
        } : undefined,
        prepaymentOnly: paymentType === "prepayment",
        ...(() => {
          if (paymentType !== "deposit") {
            return {
              depositMode: null,
              depositPercent: null,
              depositFixedAmount: null,
              depositPerServiceAmount: null,
            };
          }
          if (depositMode === "percent") {
            const parsed = depositPercent.trim()
              ? parseFloat(normalizeArabicDigits(depositPercent))
              : NaN;
            return {
              depositMode: "percent" as const,
              depositPercent: !isNaN(parsed) ? Math.max(0, Math.min(100, parsed)) : null,
              depositFixedAmount: null,
              depositPerServiceAmount: null,
            };
          }
          if (depositMode === "fixed_order") {
            const parsed = depositFixedAmount.trim()
              ? parseFloat(normalizeArabicDigits(depositFixedAmount))
              : NaN;
            return {
              depositMode: "fixed_order" as const,
              depositPercent: null,
              depositFixedAmount: !isNaN(parsed) && parsed > 0 ? parsed : null,
              depositPerServiceAmount: null,
            };
          }
          const parsed = depositPerServiceAmount.trim()
            ? parseFloat(normalizeArabicDigits(depositPerServiceAmount))
            : NaN;
          return {
            depositMode: "per_service" as const,
            depositPercent: null,
            depositFixedAmount: null,
            depositPerServiceAmount: !isNaN(parsed) && parsed > 0 ? parsed : null,
          };
        })(),
        socialMedia: (instagram || tiktok || snapchat) ? {
          instagram: instagram.trim() || null,
          tiktok: tiktok.trim() || null,
          snapchat: snapchat.trim() || null,
        } : undefined,
        contact: (instagramUrl || whatsappNumber) ? {
          instagramUrl: instagramUrl.trim() || null,
          whatsappNumber: whatsappNumber.trim() || null,
        } : undefined,
        team: teamMembers.length > 0 ? teamMembers : undefined,
      });
      console.log("Saving to Firebase - Team members with offPeriods:", JSON.stringify(teamMembers, null, 2));
      setProfile(updated);
      Alert.alert("نجح", "تم حفظ التغييرات بنجاح");
    } catch (error) {
      Alert.alert("خطأ", "تعذّر حفظ التغييرات");
    } finally {
      setSaving(false);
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

  // Show employee account management UI if in employee mode
  if ((isEmployeeMode || isEmployee) && employeeData) {
    // Return employee account management UI
    // This will be implemented - for now, show a message
    return (
      <SafeAreaView style={styles.container}>
        <AppHeader />
        <ScrollView contentContainerStyle={styles.content}>
          <View style={styles.header}>
            <TouchableOpacity onPress={() => router.back()}>
              <Ionicons name="arrow-back" size={24} color="#333" />
            </TouchableOpacity>
            <Text style={styles.headerTitle}>إدارة الحساب</Text>
          </View>
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>الملف الشخصي</Text>
            <Text style={styles.loadingText}>جاري تطوير واجهة إدارة الحساب للموظفين...</Text>
            <Text style={styles.loadingText}>الاسم: {employeeData.name}</Text>
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  if (!profile && !isEmployeeMode && !isEmployee) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loading}>
          <Text style={styles.loadingText}>لا يوجد ملف شخصي</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
      <SafeAreaView style={styles.container} edges={['left', 'right']}>
      <AppHeader />
      <View style={styles.header}>
        <View style={{ flex: 1 }} />
        <Text style={styles.headerTitle}>إدارة الحساب</Text>
        <Pressable onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-forward" size={22} color="#333" />
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {/* Basic Info */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>المعلومات الأساسية</Text>

          <View style={styles.field}>
            <Text style={styles.label}>الاسم *</Text>
            <TextInput
              value={name}
              onChangeText={setName}
              style={styles.input}
              placeholder="اسمك الكامل"
              textAlign="right"
            />
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>الجوال *</Text>
            <TextInput
              value={phone}
              onChangeText={(v) => setPhone(normalizeArabicDigits(v))}
              style={styles.input}
              placeholder="مثال: 9665XXXXXXXX"
              keyboardType="phone-pad"
              textAlign="right"
            />
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>البريد الإلكتروني</Text>
            <TextInput
              value={email}
              onChangeText={setEmail}
              style={styles.input}
              placeholder="example@email.com"
              keyboardType="email-address"
              textAlign="right"
            />
          </View>

          <View style={styles.row}>
            <View style={[styles.field, { flex: 1 }]}>
              <Text style={styles.label}>المدينة</Text>
              <TextInput
                value={city}
                onChangeText={setCity}
                style={styles.input}
                placeholder="مثال: الرياض"
                textAlign="right"
              />
            </View>
            <View style={[styles.field, { flex: 1 }]}>
              <Text style={styles.label}>المنطقة / الحي (area)</Text>
              <TextInput
                value={area}
                onChangeText={setArea}
                style={styles.input}
                placeholder="مثال: الصحافة"
                textAlign="right"
              />
            </View>
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>نوع الخدمة (serviceType)</Text>
            <TouchableOpacity
              style={styles.dropdownButton}
              onPress={() => setServiceTypeOpen((open) => !open)}
              activeOpacity={0.8}
            >
              <Text style={styles.dropdownValue}>
                {serviceType === "both"
                  ? "كلاهما (both)"
                  : serviceType === "location"
                    ? "في الصالون (location)"
                    : "منزلي (home)"}
              </Text>
              <Ionicons name="chevron-down" size={18} color="#666" />
            </TouchableOpacity>
            {serviceTypeOpen && (
              <View style={styles.inlineDropdown}>
                {[
                  { value: "both" as const, label: "كلاهما (both)" },
                  { value: "location" as const, label: "في الصالون (location)" },
                  { value: "home" as const, label: "منزلي (home)" },
                ].map((opt, index) => {
                  const isSelected = serviceType === opt.value;
                  return (
                    <View key={opt.value}>
                      <TouchableOpacity
                        style={styles.dropdownOption}
                        onPress={() => {
                          setServiceType(opt.value);
                          if (opt.value === "location") {
                            setDeliveryFee("");
                          }
                          setServiceTypeOpen(false);
                        }}
                      >
                        <View
                          style={[
                            styles.radioCircle,
                            isSelected && styles.radioCircleSelected,
                          ]}
                        >
                          {isSelected && (
                            <Ionicons name="checkmark" size={14} color="#fff" />
                          )}
                        </View>
                        <Text
                          style={[
                            styles.dropdownOptionText,
                            isSelected && styles.dropdownOptionTextSelected,
                          ]}
                        >
                          {opt.label}
                        </Text>
                      </TouchableOpacity>
                      {index < 2 && <View style={styles.dropdownDivider} />}
                    </View>
                  );
                })}
              </View>
            )}
          </View>

          {/* Delivery Fee - Only show when serviceType is "home" or "both" */}
          {(serviceType === "home" || serviceType === "both") && (
            <View style={styles.field}>
              <Text style={styles.label}>رسوم التوصيل لكل كيلومتر (ratePerKm)</Text>
              <TextInput
                value={deliveryFee}
                onChangeText={setDeliveryFee}
                placeholder="0.00"
                keyboardType="decimal-pad"
                style={styles.input}
                textAlign="right"
              />
              <Text style={styles.hint}>أدخلي المبلغ بالريال السعودي لكل كيلومتر</Text>
            </View>
          )}

          <View style={styles.field}>
            <Text style={styles.label}>العنوان</Text>
            <TextInput
              value={address}
              onChangeText={setAddress}
              style={styles.input}
              placeholder="العنوان الكامل"
              textAlign="right"
            />
          </View>

          {/* Location Picker */}
          <View style={styles.field}>
            <Text style={styles.label}>الموقع على الخريطة</Text>
            <TouchableOpacity
              style={styles.locationButton}
              onPress={() => setLocationPickerVisible(true)}
            >
              <Ionicons name="map" size={20} color={ACCENT} />
              <Text style={styles.locationButtonText}>
                {coords ? "تحديث الموقع" : "اختر الموقع على الخريطة"}
              </Text>
              {coords && (
                <View style={styles.locationInfo}>
                  <Text style={styles.locationCoordsText}>
                    {coords.latitude.toFixed(6)}, {coords.longitude.toFixed(6)}
                  </Text>
                </View>
              )}
            </TouchableOpacity>
            {coords && (
              <Text style={styles.hint}>
                تم تحديد الموقع: خط العرض {coords.latitude.toFixed(6)}, خط الطول {coords.longitude.toFixed(6)}
              </Text>
            )}
            {!coords && (
              <Text style={styles.hint}>
                اضغطي لتحديد موقعك على الخريطة باستخدام خرائط Google
              </Text>
            )}
          </View>

          
        </View>

        {/* Image Uploads */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>الصور</Text>

          {/* Logo Upload */}
          <View style={styles.field}>
            <Text style={styles.label}>الشعار (Logo)</Text>
            <View style={styles.imageUploadContainer}>
              {logoUrl ? (
                <View style={styles.modernImagePreview}>
                  <Image source={{ uri: logoUrl }} style={styles.modernImagePreviewImage} />
                  <TouchableOpacity
                    style={styles.modernImageRemoveBtn}
                    onPress={() => setLogoUrl(null)}
                  >
                    <Ionicons name="close" size={18} color="#fff" />
                  </TouchableOpacity>
                </View>
              ) : (
                <TouchableOpacity
                  style={styles.modernImagePlaceholder}
                  onPress={async () => {
                    if (uploadingLogo) return;
                    setUploadingLogo(true);
                    try {
                      const uri = await pickImage(true, [1, 1]);
                      if (!uri) {
                        setUploadingLogo(false);
                        return;
                      }
                      const validation = await validateImageSize(uri);
                      if (!validation.valid) {
                        setUploadingLogo(false);
                        Alert.alert(
                          "حجم الصورة كبير جداً",
                          `حجم الصورة ${formatFileSize(validation.size)} يتجاوز الحد الأقصى ${formatFileSize(validation.maxSize)}`
                        );
                        return;
                      }
                      const uploadedUrl = await uploadImage(uri, "stylists/logo");
                      setLogoUrl(uploadedUrl);
                      await providerApi.updateProfile({ logo: uploadedUrl });
                      Alert.alert("نجح", "تم رفع الشعار بنجاح");
                    } catch (error: any) {
                      Alert.alert("خطأ", error.message || "تعذّر رفع الصورة");
                    } finally {
                      setUploadingLogo(false);
                    }
                  }}
                  disabled={uploadingLogo}
                >
                  {uploadingLogo ? (
                    <ActivityIndicator size="large" color={ACCENT} />
                  ) : (
                    <View style={styles.modernPlaceholderContent}>
                      <Ionicons name="add-circle-outline" size={48} color={ACCENT} />
                      <Text style={styles.modernPlaceholderText}>إضافة شعار</Text>
                      <Text style={styles.modernPlaceholderHint}>اضغطي للرفع</Text>
                    </View>
                  )}
                </TouchableOpacity>
              )}
              {logoUrl && (
                <TouchableOpacity
                  style={styles.modernImageChangeBtn}
                  onPress={async () => {
                    if (uploadingLogo) return;
                    setUploadingLogo(true);
                    try {
                      const uri = await pickImage(true, [1, 1]);
                      if (!uri) {
                        setUploadingLogo(false);
                        return;
                      }
                      const validation = await validateImageSize(uri);
                      if (!validation.valid) {
                        setUploadingLogo(false);
                        Alert.alert(
                          "حجم الصورة كبير جداً",
                          `حجم الصورة ${formatFileSize(validation.size)} يتجاوز الحد الأقصى ${formatFileSize(validation.maxSize)}`
                        );
                        return;
                      }
                      const uploadedUrl = await uploadImage(uri, "stylists/logo");
                      setLogoUrl(uploadedUrl);
                      await providerApi.updateProfile({ logo: uploadedUrl });
                      Alert.alert("نجح", "تم رفع الشعار بنجاح");
                    } catch (error: any) {
                      Alert.alert("خطأ", error.message || "تعذّر رفع الصورة");
                    } finally {
                      setUploadingLogo(false);
                    }
                  }}
                  disabled={uploadingLogo}
                >
                  {uploadingLogo ? (
                    <ActivityIndicator size="small" color={ACCENT} />
                  ) : (
                    <>
                      <Ionicons name="camera-outline" size={18} color={ACCENT} />
                      <Text style={styles.modernImageChangeBtnText}>تغيير الشعار</Text>
                    </>
                  )}
                </TouchableOpacity>
              )}
            </View>
          </View>

          {/* Image Upload */}
          <View style={styles.field}>
            <Text style={styles.label}>الصورة الشخصية (Image)</Text>
            <View style={styles.imageUploadContainer}>
              {imageUrl ? (
                <View style={styles.modernImagePreview}>
                  <Image source={{ uri: imageUrl }} style={styles.modernImagePreviewImage} />
                  <TouchableOpacity
                    style={styles.modernImageRemoveBtn}
                    onPress={() => setImageUrl(null)}
                  >
                    <Ionicons name="close" size={18} color="#fff" />
                  </TouchableOpacity>
                </View>
              ) : (
                <TouchableOpacity
                  style={styles.modernImagePlaceholder}
                  onPress={async () => {
                    if (uploadingImage) return;
                    setUploadingImage(true);
                    try {
                      const uri = await pickImage(true, [1, 1]);
                      if (!uri) {
                        setUploadingImage(false);
                        return;
                      }
                      const validation = await validateImageSize(uri);
                      if (!validation.valid) {
                        setUploadingImage(false);
                        Alert.alert(
                          "حجم الصورة كبير جداً",
                          `حجم الصورة ${formatFileSize(validation.size)} يتجاوز الحد الأقصى ${formatFileSize(validation.maxSize)}`
                        );
                        return;
                      }
                      const uploadedUrl = await uploadImage(uri, "stylists/image");
                      setImageUrl(uploadedUrl);
                      await providerApi.updateProfile({ image: uploadedUrl });
                      Alert.alert("نجح", "تم رفع الصورة بنجاح");
                    } catch (error: any) {
                      Alert.alert("خطأ", error.message || "تعذّر رفع الصورة");
                    } finally {
                      setUploadingImage(false);
                    }
                  }}
                  disabled={uploadingImage}
                >
                  {uploadingImage ? (
                    <ActivityIndicator size="large" color={ACCENT} />
                  ) : (
                    <View style={styles.modernPlaceholderContent}>
                      <Ionicons name="add-circle-outline" size={48} color={ACCENT} />
                      <Text style={styles.modernPlaceholderText}>إضافة صورة</Text>
                      <Text style={styles.modernPlaceholderHint}>اضغطي للرفع</Text>
                    </View>
                  )}
                </TouchableOpacity>
              )}
              {imageUrl && (
                <TouchableOpacity
                  style={styles.modernImageChangeBtn}
                  onPress={async () => {
                    if (uploadingImage) return;
                    setUploadingImage(true);
                    try {
                      const uri = await pickImage(true, [1, 1]);
                      if (!uri) {
                        setUploadingImage(false);
                        return;
                      }
                      const validation = await validateImageSize(uri);
                      if (!validation.valid) {
                        setUploadingImage(false);
                        Alert.alert(
                          "حجم الصورة كبير جداً",
                          `حجم الصورة ${formatFileSize(validation.size)} يتجاوز الحد الأقصى ${formatFileSize(validation.maxSize)}`
                        );
                        return;
                      }
                      const uploadedUrl = await uploadImage(uri, "stylists/image");
                      setImageUrl(uploadedUrl);
                      await providerApi.updateProfile({ image: uploadedUrl });
                      Alert.alert("نجح", "تم رفع الصورة بنجاح");
                    } catch (error: any) {
                      Alert.alert("خطأ", error.message || "تعذّر رفع الصورة");
                    } finally {
                      setUploadingImage(false);
                    }
                  }}
                  disabled={uploadingImage}
                >
                  {uploadingImage ? (
                    <ActivityIndicator size="small" color={ACCENT} />
                  ) : (
                    <>
                      <Ionicons name="camera-outline" size={18} color={ACCENT} />
                      <Text style={styles.modernImageChangeBtnText}>تغيير الصورة</Text>
                    </>
                  )}
                </TouchableOpacity>
              )}
            </View>
          </View>
        </View>

        {/* Services Management */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>الخدمات والمدة</Text>
            <TouchableOpacity
              style={styles.addServiceBtn}
              onPress={() => {
                setServiceSaveIntent("create");
                setFirestoreServiceDocId(null);
                setEditingService(null);
                setEditingServiceFull(null);
                setShowServiceModal(true);
              }}
            >
              <Ionicons name="add-circle" size={20} color={ACCENT} />
              <Text style={styles.addServiceBtnText}>إضافة خدمة</Text>
            </TouchableOpacity>
          </View>

          {servicesWithDuration.length === 0 ? (
            <View style={styles.emptyServices}>
              <Ionicons name="briefcase-outline" size={40} color="#ccc" />
              <Text style={styles.emptyServicesText}>لم يتم إضافة خدمات بعد</Text>
              <Text style={styles.emptyServicesHint}>أضيفي الخدمات التي تقدمينها ومدة كل خدمة</Text>
            </View>
          ) : (
            <View style={styles.servicesList}>
              {servicesWithDuration.map((service, index) => (
                <View key={service.id || index} style={styles.serviceCard}>
                  <View style={styles.serviceCardMainRow}>
                    <View style={styles.serviceProfileContainer}>
                      <View style={styles.serviceTextContainer}>
                        <Text style={styles.serviceName}>{service.name}</Text>
                        <Text style={styles.serviceDuration}>{service.durationMinutes} دقيقة</Text>
                      </View>
                      <View style={styles.serviceIconPlaceholder}>
                        <Ionicons name="briefcase-outline" size={28} color="#bbb" />
                      </View>
                    </View>
                    <View style={styles.serviceActionsInline}>
                      <TouchableOpacity
                        style={styles.serviceIconButton}
                        onPress={async () => {
                          const docId = service.id?.trim();
                          if (!docId) {
                            Alert.alert(
                              "لا يمكن التعديل",
                              "هذه الخدمة لا تحتوي على معرف في قاعدة البيانات. استخدمي «إدارة الخدمات» من القائمة لإضافة الخدمات أو إصلاحها."
                            );
                            return;
                          }
                          setEditingService(service);
                          setServiceSaveIntent("update");
                          setFirestoreServiceDocId(docId);
                          try {
                            const fullService = await getServiceById(docId);
                            if (!fullService) {
                              Alert.alert(
                                "تعذر التحميل",
                                "لم يُعثر على هذه الخدمة في Firestore. قد تكون محذوفة."
                              );
                              setServiceSaveIntent("create");
                              setFirestoreServiceDocId(null);
                              setEditingService(null);
                              return;
                            }
                            setEditingServiceFull(fullService);
                            setShowServiceModal(true);
                          } catch (error) {
                            console.error("Error loading service for edit:", error);
                            Alert.alert("خطأ", "تعذّر تحميل بيانات الخدمة للتعديل.");
                            setServiceSaveIntent("create");
                            setFirestoreServiceDocId(null);
                            setEditingService(null);
                          }
                        }}
                      >
                        <Ionicons name="create-outline" size={18} color={ACCENT} />
                      </TouchableOpacity>
                    </View>
                  </View>
                </View>
              ))}
            </View>
          )}
          
          {/* Buffer Time Between Appointments */}
          <View style={styles.field}>
            <Text style={styles.label}>المدة الفاصلة بين الحجوزات (بالدقائق)</Text>
            <Text style={styles.hintText}>المدة المطلوبة للتنقل بين المواقع</Text>
            {editingBufferTime || !bufferTimeMinutes ? (
              <View style={styles.bufferTimeInputContainer}>
                <TextInput
                  value={bufferTimeMinutes}
                  onChangeText={(v) => setBufferTimeMinutes(normalizeArabicDigits(v))}
                  style={styles.input}
                  placeholder="0"
                  keyboardType="numeric"
                  textAlign="right"
                  autoFocus={editingBufferTime}
                  onBlur={() => {
                    if (bufferTimeMinutes.trim()) {
                      setEditingBufferTime(false);
                    }
                  }}
                />
                {bufferTimeMinutes && (
                  <TouchableOpacity
                    style={styles.bufferTimeSaveBtn}
                    onPress={() => setEditingBufferTime(false)}
                  >
                    <Ionicons name="checkmark" size={18} color="#fff" />
                  </TouchableOpacity>
                )}
              </View>
            ) : (
              <TouchableOpacity
                style={styles.bufferTimeDisplay}
                onPress={() => setEditingBufferTime(true)}
                activeOpacity={0.7}
              >
                <Text style={styles.bufferTimeDisplayText}>
                  {bufferTimeMinutes} دقيقة
                </Text>
                <Ionicons name="create-outline" size={18} color={ACCENT} />
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* Price Range */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>نطاق الأسعار</Text>
          <View style={styles.row}>
            <View style={[styles.field, { flex: 1 }]}>
              <Text style={styles.label}>الحد الأدنى (ريال)</Text>
              <TextInput
                value={priceMin}
                onChangeText={(v) => setPriceMin(normalizeArabicDigits(v))}
                style={styles.input}
                placeholder="200"
                keyboardType="numeric"
                textAlign="right"
              />
            </View>
            <View style={[styles.field, { flex: 1 }]}>
              <Text style={styles.label}>الحد الأقصى (ريال)</Text>
              <TextInput
                value={priceMax}
                onChangeText={(v) => setPriceMax(normalizeArabicDigits(v))}
                style={styles.input}
                placeholder="500"
                keyboardType="numeric"
                textAlign="right"
              />
            </View>
          </View>
        </View>

        {/* Finance Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>الإعدادات المالية</Text>
          
          {/* Payment Type Dropdown */}
          <View style={styles.field}>
            <Text style={styles.label}>نوع الدفع</Text>
            <TouchableOpacity
              style={styles.dropdownButton}
              onPress={() => setPaymentTypeOpen((open) => !open)}
              activeOpacity={0.8}
            >
              <Text style={styles.dropdownValue}>
                {paymentType === "prepayment"
                  ? "دفع مسبق كامل"
                  : paymentType === "deposit"
                    ? "عربون"
                    : "دفع لاحق"}
              </Text>
              <Ionicons name="chevron-down" size={18} color="#666" />
            </TouchableOpacity>
            {paymentTypeOpen && (
              <View style={styles.inlineDropdown}>
                {[
                  { value: "prepayment" as const, label: "دفع مسبق كامل" },
                  { value: "deposit" as const, label: "عربون" },
                  { value: "payLater" as const, label: "دفع لاحق" },
                ].map((opt, index) => {
                  const isSelected = paymentType === opt.value;
                  return (
                    <View key={opt.value}>
                      <TouchableOpacity
                        style={styles.dropdownOption}
                        onPress={() => {
                          setPaymentType(opt.value);
                          if (opt.value === "prepayment") {
                            setPrepaymentOnly(true);
                            setSavedDepositPercent(depositPercent);
                            setSavedDepositMode(depositMode);
                            setSavedDepositFixedAmount(depositFixedAmount);
                            setSavedDepositPerServiceAmount(depositPerServiceAmount);
                            setDepositPercent("");
                            setDepositFixedAmount("");
                            setDepositPerServiceAmount("");
                          } else if (opt.value === "deposit") {
                            setPrepaymentOnly(false);
                            setDepositPercent(savedDepositPercent || "");
                            setDepositMode(savedDepositMode);
                            setDepositFixedAmount(savedDepositFixedAmount || "");
                            setDepositPerServiceAmount(savedDepositPerServiceAmount || "");
                          } else {
                            setPrepaymentOnly(false);
                            setSavedDepositPercent(depositPercent);
                            setSavedDepositMode(depositMode);
                            setSavedDepositFixedAmount(depositFixedAmount);
                            setSavedDepositPerServiceAmount(depositPerServiceAmount);
                            setDepositPercent("");
                            setDepositFixedAmount("");
                            setDepositPerServiceAmount("");
                          }
                          setPaymentTypeOpen(false);
                        }}
                      >
                        <Text
                          style={[
                            styles.dropdownOptionText,
                            isSelected && styles.dropdownOptionTextSelected,
                          ]}
                        >
                          {opt.label}
                        </Text>
                        <View
                          style={[
                            styles.radioCircle,
                            isSelected && styles.radioCircleSelected,
                          ]}
                        >
                          {isSelected && (
                            <Ionicons name="checkmark" size={14} color="#fff" />
                          )}
                        </View>
                      </TouchableOpacity>
                      {index < 2 && <View style={styles.dropdownDivider} />}
                    </View>
                  );
                })}
              </View>
            )}
            <Text style={styles.hint}>
              {paymentType === "prepayment"
                ? "يتطلب دفع كامل مسبق قبل الحجز"
                : paymentType === "deposit"
                  ? "اختر طريقة حساب العربون: نسبة، مبلغ ثابت للطلب، أو مبلغ لكل خدمة"
                  : "الدفع يتم بعد تقديم الخدمة"}
            </Text>
          </View>

          {paymentType === "deposit" && (
            <>
              <View style={styles.field}>
                <Text style={styles.label}>طريقة العربون</Text>
                <View style={styles.depositModeRow}>
                  {(
                    [
                      { key: "percent" as const, label: "نسبة من الإجمالي" },
                      { key: "fixed_order" as const, label: "مبلغ ثابت للطلب" },
                      { key: "per_service" as const, label: "مبلغ لكل خدمة" },
                    ] as const
                  ).map((opt) => {
                    const selected = depositMode === opt.key;
                    return (
                      <TouchableOpacity
                        key={opt.key}
                        style={[styles.depositModeChip, selected && styles.depositModeChipSelected]}
                        onPress={() => setDepositMode(opt.key)}
                        activeOpacity={0.8}
                      >
                        <Text
                          style={[styles.depositModeChipText, selected && styles.depositModeChipTextSelected]}
                          numberOfLines={2}
                        >
                          {opt.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>

              {depositMode === "percent" && (
                <View style={styles.field}>
                  <Text style={styles.label}>نسبة العربون (%)</Text>
                  <TextInput
                    value={depositPercent}
                    onChangeText={(v) => setDepositPercent(normalizeArabicDigits(v))}
                    placeholder="0"
                    keyboardType="decimal-pad"
                    style={styles.input}
                    textAlign="right"
                  />
                  <Text style={styles.hint}>من 0 إلى 100 (مثال: 30 = 30% من إجمالي الطلب)</Text>
                </View>
              )}

              {depositMode === "fixed_order" && (
                <View style={styles.field}>
                  <Text style={styles.label}>مبلغ العربون للطلب كاملاً (ر.س)</Text>
                  <TextInput
                    value={depositFixedAmount}
                    onChangeText={(v) => setDepositFixedAmount(normalizeArabicDigits(v))}
                    placeholder="50"
                    keyboardType="decimal-pad"
                    style={styles.input}
                    textAlign="right"
                  />
                  <Text style={styles.hint}>نفس المبلغ مهما كان عدد الخدمات في الطلب</Text>
                </View>
              )}

              {depositMode === "per_service" && (
                <View style={styles.field}>
                  <Text style={styles.label}>مبلغ العربون لكل خدمة (ر.س)</Text>
                  <TextInput
                    value={depositPerServiceAmount}
                    onChangeText={(v) => setDepositPerServiceAmount(normalizeArabicDigits(v))}
                    placeholder="25"
                    keyboardType="decimal-pad"
                    style={styles.input}
                    textAlign="right"
                  />
                  <Text style={styles.hint}>يُضرب بعدد بنود الخدمات في الطلب</Text>
                </View>
              )}
            </>
          )}
        </View>

    
        

        {/* Contact Information */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>معلومات الاتصال</Text>
          <View style={styles.field}>
            <Text style={styles.label}>رابط الإنستغرام</Text>
            <TextInput
              value={instagramUrl}
              onChangeText={setInstagramUrl}
              style={styles.input}
              placeholder="https://instagram.com/username"
              placeholderTextColor="#999"
              keyboardType="url"
              autoCapitalize="none"
              autoCorrect={false}
              textAlign="right"
            />
          </View>
          <View style={styles.field}>
            <Text style={styles.label}>رقم الواتساب</Text>
            <TextInput
              value={whatsappNumber}
              onChangeText={setWhatsappNumber}
              style={styles.input}
              placeholder="966501234567"
              placeholderTextColor="#999"
              keyboardType="phone-pad"
              textAlign="right"
            />
          </View>
        </View>

        {/* Team Members */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>أعضاء الفريق</Text>
            <View style={styles.addMemberButtons}>
              {!teamMembers.some(m => m.employeeRole === "admin") && (
                <TouchableOpacity
                  style={[styles.addServiceBtn, styles.addSelfBtn]}
                  onPress={() => {
                    setEditingTeamMember(null);
                    setShowTeamMemberModal(true);
                    setIsAddingSelf(true);
                  }}
                >
                  <Ionicons name="person-add" size={20} color={ACCENT} />
                  <Text style={styles.addServiceBtnText}>إضافة نفسي</Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity
                style={styles.addServiceBtn}
                onPress={() => {
                  setEditingTeamMember(null);
                  setShowTeamMemberModal(true);
                  setIsAddingSelf(false);
                }}
              >
                <Ionicons name="add-circle" size={20} color={ACCENT} />
                <Text style={styles.addServiceBtnText}>إضافة عضو</Text>
              </TouchableOpacity>
            </View>
          </View>
          
          {teamMembers.length === 0 ? (
            <View style={styles.emptyServices}>
              <Ionicons name="people-outline" size={40} color="#ccc" />
              <Text style={styles.emptyServicesText}>لم يتم إضافة أعضاء فريق بعد</Text>
              <Text style={styles.emptyServicesHint}>
                {profile?.isFreelancer === true 
                  ? "يجب إضافة عضو فريق واحد على الأقل (نفسك)" 
                  : "يمكنك إضافة أعضاء الفريق"}
              </Text>
            </View>
          ) : (
            <View style={styles.servicesList}>
              {teamMembers.map((member, index) => (
                <View key={member.id || index} style={styles.teamCard}>
                  <View style={styles.teamCardMainRow}>
                    <View style={styles.teamProfileContainer}>
                      <View style={styles.teamTextContainer}>
                        <Text style={styles.teamName}>{member.name}</Text>
                        <Text style={styles.teamRole}>{member.role}</Text>
                      </View>
                      {member.photo ? (
                        <Image source={{ uri: member.photo }} style={styles.teamMemberPhoto} />
                      ) : (
                        <View style={styles.teamMemberPhotoPlaceholder}>
                          <Ionicons name="person" size={28} color="#bbb" />
                        </View>
                      )}
                    </View>
                    <View style={styles.teamActionsInline}>
                      <TouchableOpacity
                        style={styles.teamIconButton}
                        onPress={() => {
                          setEditingTeamMember(member);
                          setShowTeamMemberModal(true);
                        }}
                      >
                        <Ionicons name="create-outline" size={18} color={ACCENT} />
                      </TouchableOpacity>
                    </View>
                  </View>
                </View>
              ))}
            </View>
          )}
        </View>

        {/* Save Button */}
        <TouchableOpacity
          style={[styles.saveBtn, saving && styles.saveBtnDisabled]}
          onPress={handleSave}
          disabled={saving}
        >
          <Text style={styles.saveBtnText}>{saving ? "جاري الحفظ..." : "حفظ التغييرات"}</Text>
        </TouchableOpacity>
      </ScrollView>

      {/* Service Modal */}
      <Modal
        visible={showServiceModal}
        animationType="slide"
        transparent={true}
        onRequestClose={() => {
          setShowServiceModal(false);
          setServiceSaveIntent("create");
          setFirestoreServiceDocId(null);
          setEditingService(null);
          setEditingServiceFull(null);
        }}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {editingService ? "تعديل الخدمة" : "إضافة خدمة"}
              </Text>
              <TouchableOpacity
                onPress={() => {
                  setShowServiceModal(false);
                  setServiceSaveIntent("create");
                  setFirestoreServiceDocId(null);
                  setEditingService(null);
                  setEditingServiceFull(null);
                }}
              >
                <Ionicons name="close" size={24} color="#666" />
              </TouchableOpacity>
            </View>

            <ServiceForm
              key={`svc-${serviceSaveIntent}-${firestoreServiceDocId ?? "new"}`}
              saveIntent={serviceSaveIntent}
              firestoreDocumentId={firestoreServiceDocId}
              service={editingService}
              serviceFull={editingServiceFull}
              existingServices={servicesWithDuration}
              onSave={(service) => {
                if (editingService) {
                  setServicesWithDuration(
                    servicesWithDuration.map((s) => (s.id === editingService.id ? service : s))
                  );
                } else {
                  setServicesWithDuration([...servicesWithDuration, service]);
                }
                setShowServiceModal(false);
                setServiceSaveIntent("create");
                setFirestoreServiceDocId(null);
                setEditingService(null);
                setEditingServiceFull(null);
              }}
              onCancel={() => {
                setShowServiceModal(false);
                setServiceSaveIntent("create");
                setFirestoreServiceDocId(null);
                setEditingService(null);
                setEditingServiceFull(null);
              }}
              onDelete={(serviceId, serviceName) => {
                const docId = (firestoreServiceDocId ?? serviceId)?.trim();
                if (!docId) {
                  Alert.alert("خطأ", "لا يمكن الحذف: معرف الخدمة غير موجود في Firestore.");
                  return;
                }
                Alert.alert(
                  "تأكيد الحذف",
                  `هل أنت متأكدة من حذف خدمة "${serviceName}"؟ هذا الإجراء دائم ولا يمكن التراجع عنه.`,
                  [
                    { text: "إلغاء", style: "cancel" },
                    {
                      text: "حذف",
                      style: "destructive",
                      onPress: async () => {
                        try {
                          await deleteService(docId);
                          setServicesWithDuration(
                            servicesWithDuration.filter((s) => s.id !== docId)
                          );
                          setShowServiceModal(false);
                          setServiceSaveIntent("create");
                          setFirestoreServiceDocId(null);
                          setEditingService(null);
                          setEditingServiceFull(null);
                        } catch (err: any) {
                          console.error("deleteService:", err);
                          Alert.alert(
                            "خطأ",
                            err?.message || "تعذّر حذف الخدمة. تحققي من الاتصال وصلاحيات Firestore."
                          );
                        }
                      },
                    },
                  ]
                );
              }}
            />
          </View>
        </View>
      </Modal>

      {/* Location Picker Modal */}
      <LocationPicker
        visible={locationPickerVisible}
        initialCoords={coords}
        onSelect={(selectedCoords) => {
          setCoords(selectedCoords);
          // Optionally save immediately
          // providerApi.updateProfile({ coords: selectedCoords });
        }}
        onClose={() => setLocationPickerVisible(false)}
      />

      {/* Team Member Modal */}
      <TeamMemberModal
        visible={showTeamMemberModal}
        member={editingTeamMember}
        isAddingSelf={isAddingSelf}
        stylistId={profile?.id || ""}
        availableServiceGroups={availableServiceGroups}
        onDelete={(memberId, memberName) => {
          const isFreelancer = profile?.isFreelancer === true;
          if (isFreelancer && teamMembers.length === 1) {
            Alert.alert("تنبيه", "يجب أن يكون لديك عضو فريق واحد على الأقل (نفسك)");
            return;
          }
          Alert.alert(
            "تأكيد الحذف",
            `هل أنت متأكدة من حذف ${memberName}؟ هذا الإجراء سيحذف العضو بشكل نهائي.`,
            [
              { text: "إلغاء", style: "cancel" },
              {
                text: "حذف",
                style: "destructive",
                onPress: () => {
                  setTeamMembers(teamMembers.filter((m) => m.id !== memberId));
                  setShowTeamMemberModal(false);
                  setEditingTeamMember(null);
                },
              },
            ]
          );
        }}
        onSave={async (member) => {
          try {
            // Update local state first
            const updatedTeamMembers = editingTeamMember
              ? teamMembers.map((m) => (m.id === editingTeamMember.id ? member : m))
              : [...teamMembers, member];
            
            setTeamMembers(updatedTeamMembers);
            
            // Save to Firebase immediately
            if (profile) {
              await providerApi.updateProfile({
                team: updatedTeamMembers,
              });
              // Update local profile state
              setProfile({ ...profile, team: updatedTeamMembers });
            }
            
            setShowTeamMemberModal(false);
            setEditingTeamMember(null);
            Alert.alert("نجح", editingTeamMember ? "تم تحديث العضو بنجاح" : "تم إضافة العضو بنجاح");
          } catch (error: any) {
            console.error("Error saving team member:", error);
            Alert.alert("خطأ", "تعذّر حفظ العضو. الرجاء المحاولة مرة أخرى.");
            // Revert local state on error
            setTeamMembers(teamMembers);
          }
        }}
        onCancel={() => {
          setShowTeamMemberModal(false);
          setEditingTeamMember(null);
        }}
        onUploadPhoto={async (memberId, imageUri) => {
          try {
            setUploadingTeamPhoto(memberId);
            const uploadedUrl = await uploadImage(imageUri, "stylists/team");
            // Update the team member's photo
            setTeamMembers(teamMembers.map((m) => 
              m.id === memberId ? { ...m, photo: uploadedUrl } : m
            ));
            return uploadedUrl;
          } catch (error: any) {
            Alert.alert("خطأ", error.message || "تعذّر رفع الصورة");
            throw error;
          } finally {
            setUploadingTeamPhoto(null);
          }
        }}
        uploadingPhoto={uploadingTeamPhoto}
      />
    </SafeAreaView>
  );
}


// Service Form Component
function ServiceForm({
  saveIntent,
  firestoreDocumentId,
  service,
  serviceFull,
  existingServices,
  onSave,
  onCancel,
  onDelete,
}: {
  saveIntent: "create" | "update";
  firestoreDocumentId: string | null;
  service: ServiceWithDuration | null;
  serviceFull?: ServiceDocument | null;
  existingServices: ServiceWithDuration[];
  onSave: (service: ServiceWithDuration) => void;
  onCancel: () => void;
  onDelete?: (serviceId: string, serviceName: string) => void;
}) {
  const [serviceName, setServiceName] = useState(service?.name || "");
  const [duration, setDuration] = useState(service?.durationMinutes.toString() || "60");
  const [priceType, setPriceType] = useState<'fixed' | 'range'>(serviceFull?.priceType || 'fixed');
  const [priceTypeOpen, setPriceTypeOpen] = useState(false);
  const [price, setPrice] = useState(serviceFull?.price?.toString() || "");
  const [minPrice, setMinPrice] = useState(serviceFull?.minPrice?.toString() || "");
  const [maxPrice, setMaxPrice] = useState(serviceFull?.maxPrice?.toString() || "");
  const [group, setGroup] = useState(serviceFull?.group || "");
  const [description, setDescription] = useState(serviceFull?.description || "");
  const [imageUrl, setImageUrl] = useState<string | null>(serviceFull?.image || null);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [discountStartDate, setDiscountStartDate] = useState<Date | null>(
    serviceFull?.discountStartDate ? new Date(serviceFull.discountStartDate) : null
  );
  const [discountEndDate, setDiscountEndDate] = useState<Date | null>(
    serviceFull?.discountEndDate ? new Date(serviceFull.discountEndDate) : null
  );
  const [showStartDatePicker, setShowStartDatePicker] = useState(false);
  const [showEndDatePicker, setShowEndDatePicker] = useState(false);
  const [discountPercentage, setDiscountPercentage] = useState(serviceFull?.discountPercentage?.toString() || "");
  const [discountedPrice, setDiscountedPrice] = useState(
    serviceFull?.priceType === "range" ? "" : serviceFull?.discountedPrice?.toString() || ""
  );
  const [isCalculatingFromPrice, setIsCalculatingFromPrice] = useState(false);
  const [isCalculatingFromPercentage, setIsCalculatingFromPercentage] = useState(false);
  const [rangeDiscountPreview, setRangeDiscountPreview] = useState("");

  const normalizeArabicDigits = normArDigits;

  useEffect(() => {
    if (priceType !== "range") {
      setRangeDiscountPreview("");
      return;
    }
    const min = parseFloat(normalizeArabicDigits(minPrice));
    const max = parseFloat(normalizeArabicDigits(maxPrice));
    const pct = parseFloat(discountPercentage);
    if (
      !Number.isFinite(min) ||
      !Number.isFinite(max) ||
      min <= 0 ||
      max <= 0 ||
      min >= max ||
      !Number.isFinite(pct) ||
      pct < 0 ||
      pct > 100
    ) {
      setRangeDiscountPreview("");
      return;
    }
    const { discountedMin, discountedMax } = applyDiscountToRangeBounds(min, max, pct);
    setRangeDiscountPreview(`${discountedMin} – ${discountedMax}`);
  }, [priceType, minPrice, maxPrice, discountPercentage]);

  const selfId = saveIntent === "update" ? firestoreDocumentId ?? service?.id : undefined;
  const isNameAlreadyUsed = existingServices.some(
    (s) =>
      s.name.toLowerCase().trim() === serviceName.toLowerCase().trim() &&
      s.id !== selfId
  );

  // Image upload handler
  const handleImageUpload = async () => {
    if (uploadingImage) return;
    setUploadingImage(true);
    try {
      const uri = await pickImage(true, [1, 1]);
      if (!uri) {
        setUploadingImage(false);
        return;
      }

      const validation = await validateImageSize(uri);
      if (!validation.valid) {
        setUploadingImage(false);
        Alert.alert(
          "حجم الصورة كبير جداً",
          `حجم الصورة ${formatFileSize(validation.size)} يتجاوز الحد الأقصى ${formatFileSize(validation.maxSize)}`
        );
        return;
      }

      const downloadURL = await uploadImage(uri, 'stylists/service-image');
      setImageUrl(downloadURL);
    } catch (error: any) {
      Alert.alert("خطأ", "فشل رفع الصورة. الرجاء المحاولة مرة أخرى.");
      console.error("Image upload error:", error);
    } finally {
      setUploadingImage(false);
    }
  };

  const handleDiscountedPriceChange = (value: string) => {
    if (priceType === "range") return;
    setDiscountedPrice(value);
    const basePrice = parseFloat(normalizeArabicDigits(price));
    const discountedValue = parseFloat(value);

    if (!isCalculatingFromPercentage && basePrice && discountedValue && discountedValue <= basePrice) {
      setIsCalculatingFromPrice(true);
      const calculatedPercentage = calculateDiscountPercentage(basePrice, discountedValue);
      setDiscountPercentage(calculatedPercentage.toFixed(2));
      setTimeout(() => setIsCalculatingFromPrice(false), 100);
    } else if (!basePrice || !discountedValue || discountedValue > basePrice) {
      setDiscountPercentage("");
    }
  };

  const handleDiscountPercentageChange = (value: string) => {
    setDiscountPercentage(value);
    if (priceType === "range") {
      setDiscountedPrice("");
      return;
    }
    const basePrice = parseFloat(normalizeArabicDigits(price));
    const percentageValue = parseFloat(value);

    if (!isCalculatingFromPrice && basePrice && percentageValue >= 0 && percentageValue <= 100) {
      setIsCalculatingFromPercentage(true);
      const calculatedPrice = calculateDiscountedPrice(basePrice, percentageValue);
      setDiscountedPrice(calculatedPrice.toFixed(2));
      setTimeout(() => setIsCalculatingFromPercentage(false), 100);
    } else if (!basePrice || !percentageValue || percentageValue < 0 || percentageValue > 100) {
      setDiscountedPrice("");
    }
  };

  const handleSave = async () => {
    // Validate required fields
    if (!serviceName.trim() || !group.trim() || !duration.trim()) {
      Alert.alert("تنبيه", "يرجى ملء جميع الحقول المطلوبة");
      return;
    }

    // Validate price based on priceType
    if (priceType === 'fixed') {
      if (!price.trim()) {
        Alert.alert("تنبيه", "يرجى إدخال السعر");
        return;
      }
      const normalizedPrice = normalizeArabicDigits(price.trim());
      const priceValue = parseInt(normalizedPrice, 10);
      if (isNaN(priceValue) || priceValue <= 0) {
        Alert.alert("تنبيه", "السعر يجب أن يكون رقماً صحيحاً أكبر من صفر");
        return;
      }
    } else if (priceType === 'range') {
      if (!minPrice.trim() || !maxPrice.trim()) {
        Alert.alert("تنبيه", "يرجى إدخال السعر الأدنى والأعلى");
        return;
      }
      const normalizedMinPrice = normalizeArabicDigits(minPrice.trim());
      const normalizedMaxPrice = normalizeArabicDigits(maxPrice.trim());
      const minPriceValue = parseInt(normalizedMinPrice, 10);
      const maxPriceValue = parseInt(normalizedMaxPrice, 10);
      if (isNaN(minPriceValue) || minPriceValue <= 0) {
        Alert.alert("تنبيه", "السعر الأدنى يجب أن يكون رقماً صحيحاً أكبر من صفر");
        return;
      }
      if (isNaN(maxPriceValue) || maxPriceValue <= 0) {
        Alert.alert("تنبيه", "السعر الأعلى يجب أن يكون رقماً صحيحاً أكبر من صفر");
        return;
      }
      if (minPriceValue >= maxPriceValue) {
        Alert.alert("تنبيه", "السعر الأدنى يجب أن يكون أقل من السعر الأعلى");
        return;
      }
    }

    const durationNum = parseInt(normalizeArabicDigits(duration), 10);
    if (isNaN(durationNum) || durationNum <= 0) {
      Alert.alert("تنبيه", "المدة يجب أن تكون رقماً صحيحاً أكبر من صفر");
      return;
    }

    // Validate discount dates if provided
    if (discountStartDate && discountEndDate && discountStartDate >= discountEndDate) {
      Alert.alert("تنبيه", "تاريخ بداية الخصم يجب أن يكون قبل تاريخ نهاية الخصم");
      return;
    }

    try {
      const serviceData: any = {
        name: serviceName.trim(),
        priceType: priceType,
        group: group.trim(),
        duration: durationNum,
        image: imageUrl || null,
        description: description.trim() || null,
      };

      // Add price fields based on priceType
      if (priceType === 'fixed') {
        const normalizedPrice = normalizeArabicDigits(price.trim());
        serviceData.price = parseInt(normalizedPrice, 10);
      } else if (priceType === 'range') {
        const normalizedMinPrice = normalizeArabicDigits(minPrice.trim());
        const normalizedMaxPrice = normalizeArabicDigits(maxPrice.trim());
        serviceData.minPrice = parseInt(normalizedMinPrice, 10);
        serviceData.maxPrice = parseInt(normalizedMaxPrice, 10);
      }

      // Add discount fields if provided
      if (discountStartDate) {
        serviceData.discountStartDate = discountStartDate.toISOString();
      }
      if (discountEndDate) {
        serviceData.discountEndDate = discountEndDate.toISOString();
      }
      if (discountPercentage.trim()) {
        const percentageValue = parseFloat(discountPercentage);
        if (!isNaN(percentageValue) && percentageValue >= 0 && percentageValue <= 100) {
          serviceData.discountPercentage = percentageValue;
          if (priceType === "range") {
            const normalizedMinPrice = normalizeArabicDigits(minPrice.trim());
            const normalizedMaxPrice = normalizeArabicDigits(maxPrice.trim());
            const minV = parseInt(normalizedMinPrice, 10);
            const maxV = parseInt(normalizedMaxPrice, 10);
            const { discountedMin, discountedMax } = applyDiscountToRangeBounds(
              minV,
              maxV,
              percentageValue
            );
            serviceData.discountedMinPrice = discountedMin;
            serviceData.discountedMaxPrice = discountedMax;
            serviceData.discountedPrice = null;
          } else {
            serviceData.discountedMinPrice = null;
            serviceData.discountedMaxPrice = null;
            if (discountedPrice.trim()) {
              const discountedValue = parseFloat(discountedPrice);
              if (!isNaN(discountedValue) && discountedValue > 0) {
                serviceData.discountedPrice = discountedValue;
              }
            }
          }
        }
      } else {
        serviceData.discountPercentage = null;
        serviceData.discountedPrice = null;
        serviceData.discountedMinPrice = null;
        serviceData.discountedMaxPrice = null;
      }

      if (saveIntent === "update") {
        const docId = (firestoreDocumentId ?? serviceFull?.id ?? "").trim();
        if (!docId) {
          Alert.alert(
            "خطأ",
            "لا يمكن التحديث: معرف المستند غير محدد. أغلقي النافذة وافتحي التعديل مرة أخرى."
          );
          return;
        }
        const updated = await updateService(docId, serviceData);
        console.log("✅ Service updated:", updated.id);
        Alert.alert("نجح", "تم تحديث الخدمة بنجاح");
        onSave({
          id: updated.id,
          name: updated.name,
          durationMinutes: updated.duration,
        });
      } else {
        console.log("🔵 Creating service with data:", serviceData);
        const createdService = await createService(serviceData);
        console.log("✅ Service created successfully:", createdService.id);
        Alert.alert("نجح", "تم إضافة الخدمة بنجاح");
        onSave({
          id: createdService.id,
          name: serviceName.trim(),
          durationMinutes: durationNum,
        });
      }

      onCancel();
    } catch (error: any) {
      console.error('Error saving service:', error);
      Alert.alert('خطأ', `فشل حفظ الخدمة: ${error.message || 'خطأ غير معروف'}`);
    }
  };

  return (
    <ScrollView 
      contentContainerStyle={{ 
        paddingBottom: 40,
        paddingHorizontal: 20,
        maxWidth: 500,
        alignSelf: 'center',
        width: '100%',
      }}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
    >
      {/* Image Upload */}
      <View style={styles.field}>
        <Text style={styles.label}>صورة الخدمة (اختياري)</Text>
        <View style={styles.imageUploadContainer}>
          {imageUrl ? (
            <View style={styles.imagePreview}>
              <Image source={{ uri: imageUrl }} style={styles.imagePreviewImage} />
              <TouchableOpacity
                style={styles.imageRemoveBtn}
                onPress={() => setImageUrl(null)}
              >
                <Ionicons name="close-circle" size={24} color="#e74c3c" />
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.imagePlaceholder}>
              <Ionicons name="image-outline" size={40} color="#ccc" />
              <Text style={styles.imagePlaceholderText}>لا توجد صورة</Text>
            </View>
          )}
          <TouchableOpacity
            style={[styles.imageUploadBtn, uploadingImage && styles.imageUploadBtnDisabled]}
            onPress={handleImageUpload}
            disabled={uploadingImage}
          >
            {uploadingImage ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <>
                <Ionicons name="cloud-upload-outline" size={20} color="#fff" />
                <Text style={styles.imageUploadBtnText}>
                  {imageUrl ? 'تغيير الصورة' : 'رفع صورة'}
                </Text>
              </>
            )}
          </TouchableOpacity>
        </View>
      </View>

      {/* Name */}
      <View style={styles.field}>
        <Text style={styles.label}>اسم الخدمة *</Text>
        <TextInput
          value={serviceName}
          onChangeText={setServiceName}
          style={styles.input}
          placeholder="مثال: مكياج العروس"
          textAlign="left"
          autoFocus={!service}
        />
        {isNameAlreadyUsed && (
          <Text style={styles.errorHint}>هذه الخدمة موجودة بالفعل</Text>
        )}
      </View>

      {/* Group */}
      <View style={styles.field}>
        <Text style={styles.label}>المجموعة *</Text>
        <TextInput
          value={group}
          onChangeText={setGroup}
          style={styles.input}
          placeholder="مثال: مكياج، شعر، أظافر"
          textAlign="left"
        />
      </View>

      {/* Description */}
      <View style={styles.field}>
        <Text style={styles.label}>الوصف (اختياري)</Text>
        <TextInput
          value={description}
          onChangeText={setDescription}
          style={[styles.input, styles.textArea]}
          placeholder="وصف تفصيلي للخدمة..."
          textAlign="right"
          multiline
          numberOfLines={4}
        />
      </View>

      {/* Price Type Selector */}
      <View style={styles.field}>
        <Text style={styles.label}>نوع السعر *</Text>
        <TouchableOpacity
          style={styles.dropdownButton}
          onPress={() => setPriceTypeOpen((open) => !open)}
          activeOpacity={0.8}
        >
          <Text style={styles.dropdownValue}>
            {priceType === 'fixed' ? 'ثابت' : 'نطاق'}
          </Text>
          <Ionicons name="chevron-down" size={18} color="#666" />
        </TouchableOpacity>
        {priceTypeOpen && (
          <View style={styles.inlineDropdown}>
            {[
              { value: 'fixed' as const, label: 'ثابت' },
              { value: 'range' as const, label: 'نطاق' },
            ].map((opt, index) => {
              const isSelected = priceType === opt.value;
              return (
                <View key={opt.value}>
                  <TouchableOpacity
                    style={styles.dropdownOption}
                    onPress={() => {
                      setPriceType(opt.value);
                      // Clear opposite fields when switching
                      if (opt.value === 'fixed') {
                        setMinPrice('');
                        setMaxPrice('');
                      } else {
                        setPrice('');
                      }
                      setPriceTypeOpen(false);
                    }}
                  >
                    <View
                      style={[
                        styles.radioCircle,
                        isSelected && styles.radioCircleSelected,
                      ]}
                    >
                      {isSelected && (
                        <Ionicons name="checkmark" size={14} color="#fff" />
                      )}
                    </View>
                    <Text
                      style={[
                        styles.dropdownOptionText,
                        isSelected && styles.dropdownOptionTextSelected,
                      ]}
                    >
                      {opt.label}
                    </Text>
                  </TouchableOpacity>
                  {index < 1 && <View style={styles.dropdownDivider} />}
                </View>
              );
            })}
          </View>
        )}
      </View>

      {/* Price Fields - Fixed or Range */}
      {priceType === 'fixed' ? (
        <View style={styles.row}>
          <View style={[styles.field, { flex: 1 }]}>
            <Text style={styles.label}>السعر (ر.س) *</Text>
            <TextInput
              value={price}
              onChangeText={setPrice}
              style={styles.input}
              placeholder="200"
              keyboardType="numeric"
              textAlign="left"
            />
          </View>
          <View style={[styles.field, { flex: 1, marginRight: 12 }]}>
            <Text style={styles.label}>المدة (دقيقة) *</Text>
            <TextInput
              value={duration}
              onChangeText={(v) => setDuration(normalizeArabicDigits(v))}
              style={styles.input}
              placeholder="60"
              keyboardType="numeric"
              textAlign="left"
            />
          </View>
        </View>
      ) : (
        <>
          <View style={styles.row}>
            <View style={[styles.field, { flex: 1 }]}>
              <Text style={styles.label}>السعر الأدنى (ر.س) *</Text>
              <TextInput
                value={minPrice}
                onChangeText={setMinPrice}
                style={styles.input}
                placeholder="50"
                keyboardType="numeric"
                textAlign="left"
              />
            </View>
            <View style={[styles.field, { flex: 1, marginRight: 12 }]}>
              <Text style={styles.label}>السعر الأعلى (ر.س) *</Text>
              <TextInput
                value={maxPrice}
                onChangeText={setMaxPrice}
                style={styles.input}
                placeholder="150"
                keyboardType="numeric"
                textAlign="left"
              />
            </View>
          </View>
          <View style={styles.field}>
            <Text style={styles.label}>المدة (دقيقة) *</Text>
            <TextInput
              value={duration}
              onChangeText={(v) => setDuration(normalizeArabicDigits(v))}
              style={styles.input}
              placeholder="60"
              keyboardType="numeric"
              textAlign="left"
            />
          </View>
        </>
      )}

      {/* Discount Section */}
      <View style={[styles.field, { marginTop: 24 }]}>
        <Text style={styles.label}>الخصم (اختياري)</Text>
        <Text style={styles.hint}>يمكنك إضافة خصم على الخدمة</Text>

        {/* Discount Dates */}
        <View style={styles.row}>
          <View style={[styles.field, { flex: 1 }]}>
            <Text style={styles.label}>تاريخ البداية</Text>
            <TouchableOpacity
              style={styles.dateButton}
              onPress={() => setShowStartDatePicker(true)}
            >
              <Ionicons name="calendar-outline" size={20} color={ACCENT} />
              <Text style={styles.dateButtonText}>
                {discountStartDate
                  ? discountStartDate.toLocaleDateString('ar-SA')
                  : 'اختر التاريخ'}
              </Text>
            </TouchableOpacity>
            {showStartDatePicker && (
              <DateTimePicker
                value={discountStartDate || new Date()}
                mode="date"
                display="default"
                onChange={(event, selectedDate) => {
                  setShowStartDatePicker(false);
                  if (selectedDate) {
                    setDiscountStartDate(selectedDate);
                  }
                }}
              />
            )}
          </View>

          <View style={[styles.field, { flex: 1, marginRight: 12 }]}>
            <Text style={styles.label}>تاريخ النهاية</Text>
            <TouchableOpacity
              style={styles.dateButton}
              onPress={() => setShowEndDatePicker(true)}
            >
              <Ionicons name="calendar-outline" size={20} color={ACCENT} />
              <Text style={styles.dateButtonText}>
                {discountEndDate
                  ? discountEndDate.toLocaleDateString('ar-SA')
                  : 'اختر التاريخ'}
              </Text>
            </TouchableOpacity>
            {showEndDatePicker && (
              <DateTimePicker
                value={discountEndDate || new Date()}
                mode="date"
                display="default"
                onChange={(event, selectedDate) => {
                  setShowEndDatePicker(false);
                  if (selectedDate) {
                    setDiscountEndDate(selectedDate);
                  }
                }}
              />
            )}
          </View>
        </View>

        <View style={styles.row}>
          <View style={[styles.field, { flex: 1 }]}>
            <Text style={styles.label}>نسبة الخصم (%)</Text>
            <TextInput
              value={discountPercentage}
              onChangeText={handleDiscountPercentageChange}
              style={styles.input}
              placeholder="10"
              keyboardType="decimal-pad"
              textAlign="right"
              editable={priceType === "fixed" ? !isCalculatingFromPrice : true}
            />
            {priceType === "fixed" && isCalculatingFromPrice && (
              <Text style={styles.hint}>جاري الحساب التلقائي...</Text>
            )}
          </View>

          <View style={[styles.field, { flex: 1, marginRight: 12 }]}>
            {priceType === "range" ? (
              <>
                <Text style={styles.label}>النطاق بعد الخصم (ر.س)</Text>
                <View style={[styles.input, styles.rangeDiscountPreviewBox]}>
                  <Text style={styles.rangeDiscountPreviewText} numberOfLines={1}>
                    {rangeDiscountPreview || "—"}
                  </Text>
                </View>
              </>
            ) : (
              <>
                <Text style={styles.label}>السعر بعد الخصم (ر.س)</Text>
                <TextInput
                  value={discountedPrice}
                  onChangeText={handleDiscountedPriceChange}
                  style={styles.input}
                  placeholder="180"
                  keyboardType="decimal-pad"
                  textAlign="right"
                  editable={!isCalculatingFromPercentage}
                />
                {isCalculatingFromPercentage && (
                  <Text style={styles.hint}>جاري الحساب التلقائي...</Text>
                )}
              </>
            )}
          </View>
        </View>
        <Text style={styles.hint}>
          {priceType === "range"
            ? "لخدمات النطاق السعري: أدخلي نسبة الخصم فقط — يُطبَّق على الحدّين (مثل 50–150 → 45–135)."
            : "أدخلي نسبة الخصم أو السعر بعد الخصم، وسيتم حساب الآخر تلقائياً"}
        </Text>
      </View>

      <View style={styles.modalActions}>
        <TouchableOpacity style={styles.modalCancelBtn} onPress={onCancel}>
          <Text style={styles.modalCancelBtnText}>إلغاء</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.modalSaveBtn} onPress={handleSave}>
          <Text style={styles.modalSaveBtnText}>حفظ</Text>
        </TouchableOpacity>
      </View>

      {service && onDelete ? (
        <TouchableOpacity
          style={styles.dangerTextButton}
          onPress={() => {
            if (onDelete && service) {
              onDelete(service.id, service.name);
            }
          }}
        >
          <Text style={styles.dangerTextButtonLabel}>حذف هذه الخدمة نهائياً</Text>
        </TouchableOpacity>
      ) : null}
    </ScrollView>
  );
}

// Team Member Modal Component
function TeamMemberModal({
  visible,
  member,
  isAddingSelf = false,
  stylistId,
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
    } else {
      setName("");
      setRole("");
      setEmployeeRole(isAddingSelf ? "admin" : "employee");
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
  }, [member, visible]);
  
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
        errorMessage = "ليس لديك صلاحية لإنشاء موظفين";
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

    const memberId = member?.id || `team_${Date.now()}`;
    const memberData = {
      id: memberId,
      name: name.trim(),
      role: role.trim(),
      employeeRole: isAddingSelf ? "admin" : employeeRole, // Force admin when adding self
      photo: photo || null,
      scheduleTemplate: Object.keys(scheduleTemplate).length > 0 ? scheduleTemplate : undefined,
      serviceTags: serviceTags.length > 0 ? serviceTags : undefined,
      offPeriods: offPeriods.length > 0 ? offPeriods : undefined,
      inviteCredentials: isAddingSelf ? undefined : (inviteCredentials || undefined), // No invite credentials when adding self
    };
    console.log("Saving team member with offPeriods:", JSON.stringify(memberData, null, 2));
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
      "هل أنت متأكدة من حذف هذه الإجازة؟",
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
                ? (member ? "تعديل بياناتي" : "إضافة نفسي")
                : (member ? "تعديل عضو الفريق" : "إضافة عضو فريق")}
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
            <TextInput
              value={name}
              onChangeText={setName}
              style={styles.input}
              placeholder="اسم العضو"
              textAlign="right"
            />
          </View>

          {/* Employee Role (Admin/Employee) - Disabled when adding self */}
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
                  {employeeRole === "admin" ? "مدير (Admin)" : "موظف (Employee)"}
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
          )}

          {/* Role */}
          <View style={styles.field}>
            <Text style={styles.label}>الدور الوظيفي *</Text>
            <TextInput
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
              يمكنك إنشاء رابط دعوة مع اسم مستخدم وكلمة مرور للموظف للدخول إلى حسابه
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

          {/* Schedule Template */}
          <View style={[styles.field, { marginTop: 24 }]}>
            <Text style={styles.label}>ساعات العمل (اختياري)</Text>
            <Text style={[styles.hint, { marginBottom: 16 }]}>حددي أيام العمل وساعات العمل لكل يوم</Text>
            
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
                      const firstStart = parseTime(scheduleTemplate[firstEnabledDay]?.start || "09:00");
                      const firstEnd = parseTime(scheduleTemplate[firstEnabledDay]?.end || "18:00");
                      setApplyToAllStartTime(firstStart);
                      setApplyToAllEndTime(firstEnd);
                      
                      // Apply to ALL 7 days of the week, not just enabled ones
                      const newSchedule = { ...scheduleTemplate };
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
                      setScheduleTemplate(newSchedule);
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
              const startTime = parseTime(scheduleTemplate[day.key]?.start || "09:00");
              const endTime = parseTime(scheduleTemplate[day.key]?.end || "18:00");
              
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
          <View style={[styles.field, { marginTop: 24 }]}>
            <View style={styles.offPeriodsHeader}>
              <Text style={styles.label}>إجازاتي</Text>
              <TouchableOpacity
                style={styles.addOffPeriodIconBtn}
                onPress={openAddOffPeriodModal}
              >
                <Ionicons name="add-circle" size={24} color={ACCENT} />
              </TouchableOpacity>
            </View>
            
            {offPeriods.length === 0 ? (
              <View style={styles.emptyOffPeriods}>
                <Ionicons name="calendar-outline" size={40} color="#ccc" />
                <Text style={styles.emptyOffPeriodsText}>لا توجد إجازات محددة</Text>
                <Text style={styles.emptyOffPeriodsHint}>اضغطي على + لإضافة إجازة</Text>
              </View>
            ) : (
              <View style={styles.offPeriodsList}>
                {offPeriods.map((period, index) => (
                  <TouchableOpacity 
                    key={index} 
                    style={styles.offPeriodItem}
                    onPress={() => openEditOffPeriodModal(index)}
                    activeOpacity={0.7}
                  >
                    <View style={styles.offPeriodItemRight}>
                      <Ionicons name="calendar-outline" size={18} color={ACCENT} />
                      <Text style={styles.offPeriodItemText}>
                        {"date" in period ? (
                          new Date(period.date + "T00:00:00").toLocaleDateString('en-US')
                        ) : (
                          `${new Date(period.startDate + "T00:00:00").toLocaleDateString('en-US')} - ${new Date(period.endDate + "T00:00:00").toLocaleDateString('en-US')}`
                        )}
                      </Text>
                    </View>
                    <View style={styles.offPeriodItemActions}>
                      <TouchableOpacity
                        style={styles.offPeriodEditBtn}
                        onPress={() => openEditOffPeriodModal(index)}
                      >
                        <Ionicons name="create-outline" size={18} color={ACCENT} />
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={styles.offPeriodRemoveBtn}
                        onPress={() => removeOffPeriod(index)}
                      >
                        <Ionicons name="trash-outline" size={18} color="#e74c3c" />
                      </TouchableOpacity>
                    </View>
                  </TouchableOpacity>
                ))}
              </View>
            )}
          </View>

          {/* Off Period Modal */}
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
              <Text style={styles.modalTitle}>اختر الوقت</Text>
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

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#fff",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: "#f0f0f0",
  },
  backBtn: {
    padding: 4,
    marginRight: 8,
  },
  headerTitle: {
    fontFamily: "NotoNaskhArabic_700Bold",
    fontSize: 20,
    color: "#241b49",
  },
  content: {
    padding: 16,
    paddingBottom: 32,
    backgroundColor: "#ffffff",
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
  section: {
    marginBottom: 24,
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 16,
    ...DesignSystem.shadows.sm,
  },
  sectionTitle: {
    fontFamily: "NotoNaskhArabic_600SemiBold",
    fontSize: 18,
    color: "#241b49",
    marginBottom: 16,
  },
  field: {
    marginBottom: 16,
  },
  row: {
    flexDirection:'row',
    gap: 12,
  },
  label: {
    fontFamily: "NotoNaskhArabic_600SemiBold",
    fontSize: 13,
    color: "#6b5a84",
    marginBottom: 6,
  },
  input: {
    borderWidth: 1,
    borderColor: "#e0e0e0",
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontFamily: "NotoNaskhArabic_500Medium",
    fontSize: 14,
    backgroundColor: "#fff",
    color: "#333",
  },
  rangeDiscountPreviewBox: {
    justifyContent: "center",
    minHeight: 48,
  },
  rangeDiscountPreviewText: {
    fontFamily: "NotoNaskhArabic_600SemiBold",
    fontSize: 14,
    color: "#241b49",
    textAlign: "right",
  },
  pickerContainer: {
    borderWidth: 1,
    borderColor: "#e6e6e6",
    borderRadius: 12,
    backgroundColor: "#fff",
    overflow: "hidden",
  },
  picker: {
    height: 48,
    width: "100%",
  },
  dropdownButton: {
    height: 48,
    borderWidth: 1,
    borderColor: "#e6e6e6",
    borderRadius: 12,
    backgroundColor: "#fff",
    paddingHorizontal: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  dropdownValue: {
    fontFamily: "NotoNaskhArabic_500Medium",
    fontSize: 14,
    color: "#333",
    flex: 1,
    marginRight: 12,
  },
  dropdownButtonDisabled: {
    backgroundColor: "#f5f5f5",
    borderColor: "#e0e0e0",
    opacity: 0.7,
  },
  dropdownValueDisabled: {
    color: "#999",
  },
  inlineDropdown: {
    marginTop: 8,
    backgroundColor: "#fff",
    borderRadius: 12,
    overflow: "hidden",
  },
  dropdownTitle: {
    fontFamily: "NotoNaskhArabic_700Bold",
    fontSize: 16,
    color: "#241b49",
    marginBottom: 10,
  },
  dropdownOption: {
    height: 48,
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#fff",
  },
  dropdownDivider: {
    height: 1,
    backgroundColor: "#e8e8e8",
    marginHorizontal: 16,
  },
  dropdownOptionText: {
    fontFamily: "NotoNaskhArabic_500Medium",
    fontSize: 14,
    color: "#333",
  },
  dropdownOptionTextSelected: {
    color: "#241b49",
    fontFamily: "NotoNaskhArabic_600SemiBold",
  },
  radioCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: "#d0d0d0",
    backgroundColor: "transparent",
    alignItems: "center",
    justifyContent: "center",
  },
  radioCircleSelected: {
    backgroundColor: ACCENT,
    borderColor: ACCENT,
  },
  depositModeRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 4,
  },
  depositModeChip: {
    flex: 1,
    minWidth: "30%",
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#e0e0e0",
    backgroundColor: "#ffffff",
    alignItems: "center",
    justifyContent: "center",
  },
  depositModeChipSelected: {
    borderColor: ACCENT,
    backgroundColor: "rgba(152, 132, 180, 0.12)",
  },
  depositModeChipText: {
    fontFamily: "NotoNaskhArabic_500Medium",
    fontSize: 12,
    color: "#555",
    textAlign: "center",
  },
  depositModeChipTextSelected: {
    color: "#241b49",
    fontFamily: "NotoNaskhArabic_600SemiBold",
  },
  textArea: {
    height: 100,
    textAlignVertical: "top",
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
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
  },
  addServiceBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: ACCENT,
  },
  addServiceBtnText: {
    fontFamily: "NotoNaskhArabic_600SemiBold",
    fontSize: 14,
    color: ACCENT,
  },
  addMemberButtons: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  addSelfBtn: {
    // Same style as addServiceBtn, no additional styling needed
  },
  emptyServices: {
    alignItems: "center",
    paddingVertical: 40,
    paddingHorizontal: 20,
    backgroundColor: "#ffffff",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#e9ecef",
    borderStyle: "dashed",
  },
  emptyServicesText: {
    fontFamily: "NotoNaskhArabic_600SemiBold",
    fontSize: 16,
    color: "#666",
    marginTop: 12,
    textAlign: "center",
  },
  emptyServicesHint: {
    fontFamily: "NotoNaskhArabic_400Regular",
    fontSize: 12,
    color: "#999",
    marginTop: 6,
    textAlign: "center",
  },
  hintText: {
    fontFamily: "NotoNaskhArabic_400Regular",
    fontSize: 12,
    color: "#999",
    marginTop: 4,
    marginBottom: 8,
    textAlign: "right",
  },
  bufferTimeInputContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  bufferTimeSaveBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: ACCENT,
    alignItems: "center",
    justifyContent: "center",
  },
  bufferTimeDisplay: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 12,
    paddingHorizontal: 16,
    backgroundColor: "#ffffff",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#e8e8e8",
  },
  bufferTimeDisplayText: {
    fontFamily: "NotoNaskhArabic_500Medium",
    fontSize: 16,
    color: "#333",
  },
  servicesList: {
    gap: 12,
  },
  serviceCard: {
    flexDirection: "column",
    paddingVertical: 14,
    paddingHorizontal: 16,
    backgroundColor: "#fff",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#f0f0f5",
    ...DesignSystem.shadows.sm,
  },
  serviceCardMainRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  serviceProfileContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  serviceTextContainer: {
  },
  serviceName: {
    fontFamily: "NotoNaskhArabic_600SemiBold",
    fontSize: 16,
    color: "#222",
    textAlign: "left",
  },
  serviceDuration: {
    fontFamily: "NotoNaskhArabic_400Regular",
    fontSize: 13,
    color: "#888",
    marginTop: 2,
    textAlign: "left",
  },
  serviceIconPlaceholder: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: "#f6f5fb",
    alignItems: "center",
    justifyContent: "center",
  },
  serviceActionsInline: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  serviceIconButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#eee",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#ffffff",
  },

  // Modern team member card
  teamCard: {
    flexDirection: "column",
    paddingVertical: 14,
    paddingHorizontal: 16,
    backgroundColor: "#fff",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#f0f0f5",
    ...DesignSystem.shadows.sm,
  },
  teamCardMainRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  teamProfileContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  teamTextContainer: {
  },
  teamName: {
    fontFamily: "NotoNaskhArabic_600SemiBold",
    fontSize: 16,
    color: "#222",
    textAlign: "left",
  },
  teamRole: {
    fontFamily: "NotoNaskhArabic_400Regular",
    fontSize: 13,
    color: "#888",
    marginTop: 2,
    textAlign: "left",
  },
  teamActionsInline: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  teamIconButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#eee",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#ffffff",
  },
  dangerTextButton: {
    marginTop: 12,
    alignSelf: "center",
    paddingVertical: 4,
  },
  dangerTextButtonLabel: {
    fontFamily: "NotoNaskhArabic_500Medium",
    fontSize: 13,
    color: "#e74c3c",
    textDecorationLine: "underline",
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
  },
  modalContent: {
    backgroundColor: "#fff",
    flex: 1,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingTop: 20,
  },
  offPeriodModalContent: {
    backgroundColor: "#fff",
    maxHeight: "60%",
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingTop: 20,
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 40,
    marginBottom: 24,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#f0f0f0",
  },
  modalTitle: {
    fontFamily: "NotoNaskhArabic_700Bold",
    fontSize: 20,
    color: "#241b49",
    textAlign:"left",
  },
  serviceTypeGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 60,
  },
  serviceTypeBtn: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#e0e0e0",
    backgroundColor: "#fff",
  },
  serviceTypeBtnSelected: {
    backgroundColor: ACCENT,
    borderColor: ACCENT,
  },
  serviceTypeBtnDisabled: {
    backgroundColor: "#f5f5f5",
    borderColor: "#ddd",
    opacity: 0.6,
  },
  serviceTypeBtnText: {
    fontFamily: "NotoNaskhArabic_500Medium",
    fontSize: 14,
    color: "#333",
    textAlign: "left",
  },
  serviceTypeBtnTextSelected: {
    color: "#fff",
  },
  serviceTypeBtnTextDisabled: {
    color: "#999",
  },
  hint: {
    fontFamily: "NotoNaskhArabic_400Regular",
    fontSize: 12,
    color: "#999",
    marginTop: 6,
    textAlign: "left",
  },
  errorHint: {
    fontFamily: "NotoNaskhArabic_400Regular",
    fontSize: 12,
    color: "#e74c3c",
    marginTop: 6,
    textAlign: "left",
  },
  toggleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  toggle: {
    width: 50,
    height: 28,
    borderRadius: 14,
    backgroundColor: "#ddd",
    justifyContent: "center",
    paddingHorizontal: 2,
    borderWidth: 1,
    borderColor: "#ccc",
  },
  toggleActive: {
    backgroundColor: ACCENT,
    borderColor: ACCENT,
  },
  toggleCircle: {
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
  toggleCircleActive: {
    alignSelf: "flex-end",
  },
  locationButton: {
    flexDirection: "row",
    alignItems: "center",
    padding: 14,
    backgroundColor: "#f5f5f5",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#e0e0e0",
    gap: 12,
  },
  locationButtonText: {
    flex: 1,
    fontFamily: "NotoNaskhArabic_500Medium",
    fontSize: 16,
    color: "#333",
    textAlign: "left",
  },
  locationInfo: {
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: "#e0e0e0",
  },
  locationCoordsText: {
    fontFamily: "NotoNaskhArabic_400Regular",
    fontSize: 12,
    color: "#666",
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
  modalActions: {
    flexDirection: "row",
    gap: 12,
    marginTop: 20,
  },
  modalCancelBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#ddd",
    alignItems: "center",
  },
  modalCancelBtnText: {
    fontFamily: "NotoNaskhArabic_600SemiBold",
    fontSize: 16,
    color: "#666",
  },
  modalSaveBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 8,
    backgroundColor: ACCENT,
    alignItems: "center",
  },
  modalSaveBtnText: {
    fontFamily: "NotoNaskhArabic_600SemiBold",
    fontSize: 16,
    color: "#fff",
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
  modernImagePreview: {
    position: "relative",
    width: "100%",
    height: 220,
    borderRadius: 16,
    overflow: "hidden",
    backgroundColor: "#ffffff",
    ...DesignSystem.shadows.sm,
  },
  modernImagePreviewImage: {
    width: "100%",
    height: "100%",
    resizeMode: "cover",
  },
  modernImageRemoveBtn: {
    position: "absolute",
    top: 12,
    right: 12,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "rgba(0, 0, 0, 0.6)",
    alignItems: "center",
    justifyContent: "center",
  },
  modernImagePlaceholder: {
    width: "100%",
    height: 220,
    borderRadius: 16,
    backgroundColor: "#ffffff",
    borderWidth: 2,
    borderColor: "#e8e8e8",
    borderStyle: "dashed",
    justifyContent: "center",
    alignItems: "center",
  },
  modernPlaceholderContent: {
    alignItems: "center",
    gap: 8,
  },
  modernPlaceholderText: {
    fontFamily: "NotoNaskhArabic_600SemiBold",
    fontSize: 16,
    color: "#241b49",
    textAlign: "center",
  },
  modernPlaceholderHint: {
    fontFamily: "NotoNaskhArabic_400Regular",
    fontSize: 12,
    color: "#999",
    textAlign: "center",
  },
  modernImageChangeBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 12,
    backgroundColor: "#f6f5fb",
    borderWidth: 1,
    borderColor: ACCENT,
  },
  modernImageChangeBtnText: {
    fontFamily: "NotoNaskhArabic_600SemiBold",
    fontSize: 14,
    color: ACCENT,
  },
  socialInputRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: "#e0e0e0",
    borderRadius: 12,
    backgroundColor: "#fff",
  },
  teamMemberPhoto: {
    width: 50,
    height: 50,
    borderRadius: 25,
    marginRight: 12,
  },
  teamMemberPhotoPlaceholder: {
    width: 50,
    height: 50,
    borderRadius: 25,
    marginRight: 12,
    backgroundColor: "#f5f5f5",
    justifyContent: "center",
    alignItems: "center",
  },
  scheduleDayRow: {
    flexDirection: "column",
    marginBottom: 20,
    paddingBottom: 20,
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#f0f0f0",
    width: "100%",
  },
  scheduleDayHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
    width: "100%",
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
    marginLeft:100,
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
  scheduleTimeInputs: {
    flexDirection: "row",
    gap: 12,
    marginTop: 8,
    width: "100%",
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
  inviteButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: "#f6f5fb",
    borderRadius: 12,
    paddingVertical: 14,
    borderWidth: 1,
    borderColor: ACCENT,
  },
  inviteButtonDisabled: {
    opacity: 0.6,
  },
  inviteButtonText: {
    fontFamily: "NotoNaskhArabic_600SemiBold",
    fontSize: 15,
    color: ACCENT,
  },
  inviteCredentialsContainer: {
    backgroundColor: "#ffffff",
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: "#e0e0e0",
    gap: 12,
  },
  inviteCredentialRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  inviteLabel: {
    fontFamily: "NotoNaskhArabic_500Medium",
    fontSize: 14,
    color: "#666",
    minWidth: 100,
  },
  inviteValue: {
    fontFamily: "NotoNaskhArabic_400Regular",
    fontSize: 14,
    color: "#333",
    flex: 1,
    textAlign: "right",
  },
  regenerateButton: {
    marginTop: 8,
    paddingVertical: 10,
    alignItems: "center",
  },
  regenerateButtonText: {
    fontFamily: "NotoNaskhArabic_500Medium",
    fontSize: 14,
    color: ACCENT,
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
  timePickerModalContent: {
    backgroundColor: "#fff",
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 24,
    width: "100%",
    maxHeight: "70%",
  },
  timePickerModalBody: {
    paddingVertical: 20,
  },
  timePickerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 20,
    marginBottom: 30,
  },
  timePickerColumn: {
    flex: 1,
    alignItems: "center",
  },
  timePickerLabel: {
    fontFamily: "NotoNaskhArabic_600SemiBold",
    fontSize: 14,
    color: "#666",
    marginBottom: 12,
  },
  largePickerContainer: {
    backgroundColor: "#f5f5f5",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#e0e0e0",
    overflow: "hidden",
    width: "100%",
    height: 200,
  },
  largeTimePicker: {
    height: 200,
    width: "100%",
  },
  largePickerItem: {
    fontSize: 24,
    fontFamily: "NotoNaskhArabic_400Regular",
    height: 50,
    color: "#333",
  },
  largeTimeSeparator: {
    fontSize: 32,
    fontFamily: "NotoNaskhArabic_700Bold",
    color: "#333",
    marginTop: 40,
  },
  timePickerPreview: {
    backgroundColor: ACCENT,
    borderRadius: 12,
    padding: 20,
    alignItems: "center",
    marginBottom: 20,
  },
  timePickerPreviewText: {
    fontFamily: "NotoNaskhArabic_700Bold",
    fontSize: 32,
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
  offPeriodTypeSelector: {
    flexDirection: "row",
    backgroundColor: "#f0f0f0",
    borderRadius: 10,
    padding: 4,
    marginBottom: 12,
    gap: 0,
  },
  offPeriodTypeButton: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 8,
    backgroundColor: "transparent",
    alignItems: "center",
    justifyContent: "center",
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
    fontFamily: "NotoNaskhArabic_600SemiBold",
    fontSize: 14,
    color: "#666",
  },
  offPeriodTypeButtonTextActive: {
    color: "#241b49",
  },
  paymentTypeSelector: {
    flexDirection: "row",
    gap: 12,
    marginTop: 8,
  },
  paymentTypeButton: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 12,
    backgroundColor: "#f6f5fb",
    borderWidth: 1,
    borderColor: "#e0e0e0",
    alignItems: "center",
  },
  paymentTypeButtonActive: {
    backgroundColor: ACCENT,
    borderColor: ACCENT,
  },
  paymentTypeButtonText: {
    fontFamily: "NotoNaskhArabic_600SemiBold",
    fontSize: 14,
    color: "#666",
  },
  paymentTypeButtonTextActive: {
    color: "#fff",
  },
  offPeriodInputRow: {
    flexDirection: "row",
    gap: 12,
    alignItems: "center",
    marginBottom: 12,
  },
  addOffPeriodBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: ACCENT,
  },
  addOffPeriodBtnDisabled: {
    opacity: 0.5,
  },
  addOffPeriodBtnText: {
    fontFamily: "NotoNaskhArabic_600SemiBold",
    fontSize: 14,
    color: "#fff",
  },
  offPeriodsList: {
    marginTop: 16,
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
    flex: 1,
    gap: 8,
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
    gap: 8,
  },
  offPeriodRemoveBtn: {
    padding: 8,
    marginRight: 8,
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
    paddingVertical: 40,
    paddingHorizontal: 20,
    backgroundColor: "#ffffff",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#e9ecef",
    borderStyle: "dashed",
  },
  emptyOffPeriodsText: {
    fontFamily: "NotoNaskhArabic_600SemiBold",
    fontSize: 16,
    color: "#666",
    marginTop: 12,
    textAlign: "center",
  },
  emptyOffPeriodsHint: {
    fontFamily: "NotoNaskhArabic_400Regular",
    fontSize: 12,
    color: "#999",
    marginTop: 6,
    textAlign: "center",
  },
  offPeriodEditBtn: {
    padding: 8,
    marginRight: 8,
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
});


