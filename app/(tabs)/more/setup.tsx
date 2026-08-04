import React, { useState, useEffect } from "react";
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
} from "react-native";
import Svg, { Circle } from "react-native-svg";
import { useFonts, NotoNaskhArabic_400Regular, NotoNaskhArabic_500Medium, NotoNaskhArabic_600SemiBold, NotoNaskhArabic_700Bold } from "@expo-google-fonts/noto-naskh-arabic";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { providerFirebaseApi as providerApi } from "../../../lib/provider/firebase-provider-api";
import type { ProviderProfile, ServiceWithDuration } from "../../../lib/provider/types";
import { normalizeArabicDigits as normArDigits } from "../../../lib/arabicDigits";
import { AppHeader, BackButton, SnapchatIcon } from "../../../components/ui";
import { SafeAreaView } from "react-native-safe-area-context";
import { DesignSystem } from "../../../utils/designSystem";
import { useTabScreenBottomPadding } from "../../../hooks/useTabScreenBottomPadding";
import {
  buildSocialMediaPayload,
  extractSocialUsername,
} from "../../../lib/socialMediaLinks";
import { SAR_IN_PARENS } from "../../../lib/currency/sar";

const ACCENT = DesignSystem.colors.primary;

type Step = 1 | 2 | 3 | 4 | 5;

const SPECIALTY_OPTIONS = [
  { id: "bridal", name: "مكياج العرائس", icon: "heart" },
  { id: "evening", name: "مكياج المساء", icon: "moon" },
  { id: "party", name: "مكياج الحفلات", icon: "musical-notes" },
  { id: "editorial", name: "مكياج إعلاني", icon: "camera" },
  { id: "natural", name: "مكياج طبيعي", icon: "leaf" },
  { id: "glam", name: "مكياج جلام", icon: "sparkles" },
];

const DAYS = [
  { key: "sunday", name: "الأحد", short: "أحد" },
  { key: "monday", name: "الإثنين", short: "إثنين" },
  { key: "tuesday", name: "الثلاثاء", short: "ثلاثاء" },
  { key: "wednesday", name: "الأربعاء", short: "أربعاء" },
  { key: "thursday", name: "الخميس", short: "خميس" },
  { key: "friday", name: "الجمعة", short: "جمعة" },
  { key: "saturday", name: "السبت", short: "سبت" },
];

export default function SetupWizardScreen() {
  const tabBottomPadding = useTabScreenBottomPadding();
  const [fontsLoaded] = useFonts({
    NotoNaskhArabic_400Regular,
    NotoNaskhArabic_500Medium,
    NotoNaskhArabic_600SemiBold,
    NotoNaskhArabic_700Bold,
  });

  const [currentStep, setCurrentStep] = useState<Step>(1);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  // Step 1: Basic Info
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [city, setCity] = useState("");
  const [district, setDistrict] = useState("");
  const [address, setAddress] = useState("");
  const [bio, setBio] = useState("");

  // Step 2: Services
  const [servicesWithDuration, setServicesWithDuration] = useState<ServiceWithDuration[]>([]);
  const [showServiceModal, setShowServiceModal] = useState(false);
  const [editingService, setEditingService] = useState<ServiceWithDuration | null>(null);

  // Step 3: Specialties & Experience
  const [specialties, setSpecialties] = useState<string[]>([]);
  const [experienceYears, setExperienceYears] = useState("");
  const [certifications, setCertifications] = useState<string[]>([]);
  const [certificationInput, setCertificationInput] = useState("");

  // Step 4: Working Hours
  const [workingHours, setWorkingHours] = useState<ProviderProfile["workingHours"]>({});

  // Step 5: Price Range & Social Media
  const [priceMin, setPriceMin] = useState("");
  const [priceMax, setPriceMax] = useState("");
  const [instagram, setInstagram] = useState("");
  const [tiktok, setTiktok] = useState("");
  const [snapchat, setSnapchat] = useState("");

  const normalizeArabicDigits = normArDigits;

  useEffect(() => {
    loadExistingProfile();
  }, []);

  const loadExistingProfile = async () => {
    try {
      setLoading(true);
      const profile = await providerApi.getProfile();
      setName(profile.name || "");
      setPhone(profile.phone || "");
      setEmail(profile.email || "");
      setCity(profile.city || "");
      setDistrict(profile.district || "");
      setAddress(profile.address || "");
      setBio(profile.bio || "");
      setServicesWithDuration(profile.servicesWithDuration || []);
      setSpecialties(profile.specialties || []);
      setExperienceYears(profile.experienceYears?.toString() || "");
      setCertifications(profile.certifications || []);
      setWorkingHours(profile.workingHours || {});
      setPriceMin(profile.priceRange?.min?.toString() || "");
      setPriceMax(profile.priceRange?.max?.toString() || "");
      setInstagram(
        extractSocialUsername(
          'instagram',
          profile.socialMedia?.instagram || profile.contact?.instagramUrl
        )
      );
      setTiktok(
        extractSocialUsername('tiktok', profile.socialMedia?.tiktok || profile.contact?.tiktokUrl)
      );
      setSnapchat(
        extractSocialUsername(
          'snapchat',
          profile.socialMedia?.snapchat || profile.contact?.snapchatUrl
        )
      );
    } catch (error) {
      console.error("Error loading profile:", error);
    } finally {
      setLoading(false);
    }
  };

  const validateStep = (step: Step): boolean => {
    switch (step) {
      case 1:
        if (!name.trim() || !phone.trim()) {
          Alert.alert("تنبيه", "الاسم والجوال مطلوبان");
          return false;
        }
        return true;
      case 2:
        if (servicesWithDuration.length === 0) {
          Alert.alert("تنبيه", "الرجاء إضافة خدمة واحدة على الأقل");
          return false;
        }
        return true;
      case 3:
        return true; // Optional step
      case 4:
        return true; // Optional step
      case 5:
        return true; // Optional step
      default:
        return true;
    }
  };

  const handleNext = () => {
    if (!validateStep(currentStep)) return;
    if (currentStep < 5) {
      setCurrentStep((prev) => (prev + 1) as Step);
    } else {
      handleFinish();
    }
  };

  const handleBack = () => {
    if (currentStep > 1) {
      setCurrentStep((prev) => (prev - 1) as Step);
    }
  };

  const handleFinish = async () => {
    try {
      setSaving(true);
      const socialPayload = buildSocialMediaPayload({
        instagram,
        tiktok,
        snapchat,
      });
      const updates: Partial<ProviderProfile> = {
        name: name.trim(),
        phone: phone.trim(),
        email: email.trim() || null,
        city: city.trim() || null,
        district: district.trim() || null,
        address: address.trim() || null,
        bio: bio.trim() || null,
        servicesWithDuration: servicesWithDuration,
        specialties: specialties.length > 0 ? specialties : undefined,
        experienceYears: experienceYears ? parseInt(normalizeArabicDigits(experienceYears), 10) : null,
        certifications: certifications.length > 0 ? certifications : undefined,
        workingHours: Object.keys(workingHours || {}).length > 0 ? workingHours : undefined,
        priceRange: (priceMin || priceMax) ? {
          min: priceMin ? parseInt(normalizeArabicDigits(priceMin), 10) : null,
          max: priceMax ? parseInt(normalizeArabicDigits(priceMax), 10) : null,
        } : undefined,
        socialMedia: socialPayload.socialMedia,
        contact: socialPayload.contact,
      };

      await providerApi.updateProfile(updates);
      Alert.alert("نجح", "تم حفظ الملف الشخصي بنجاح!", [
        { text: "حسناً", onPress: () => router.back() },
      ]);
    } catch (error) {
      Alert.alert("خطأ", "تعذّر حفظ الملف الشخصي");
    } finally {
      setSaving(false);
    }
  };

  const toggleSpecialty = (specialtyId: string) => {
    setSpecialties((prev) =>
      prev.includes(specialtyId)
        ? prev.filter((id) => id !== specialtyId)
        : [...prev, specialtyId]
    );
  };

  const addCertification = () => {
    if (certificationInput.trim() && !certifications.includes(certificationInput.trim())) {
      setCertifications([...certifications, certificationInput.trim()]);
      setCertificationInput("");
    }
  };

  const removeCertification = (cert: string) => {
    setCertifications(certifications.filter((c) => c !== cert));
  };

  const toggleDayAvailability = (dayKey: string) => {
    setWorkingHours((prev) => {
      const current = prev?.[dayKey];
      return {
        ...prev,
        [dayKey]: {
          available: !current?.available,
          start: current?.start || "09:00",
          end: current?.end || "18:00",
        },
      };
    });
  };

  const updateDayHours = (dayKey: string, field: "start" | "end", value: string) => {
    setWorkingHours((prev) => ({
      ...prev,
      [dayKey]: {
        ...(prev?.[dayKey] || { available: true, start: "09:00", end: "18:00" }),
        [field]: value,
      },
    }));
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

  const stepTitles = [
    "المعلومات الأساسية",
    "الخدمات",
    "التخصصات والخبرة",
    "ساعات العمل",
    "الأسعار ووسائل التواصل",
  ];

  return (
    <SafeAreaView style={styles.container} edges={['left', 'right']}>
      <AppHeader />
      <View style={styles.header}>
        <BackButton onPress={() => router.back()} />
        <Text style={styles.headerTitle}>إعداد الملف الشخصي</Text>
        <View style={{ flex: 1 }} />
      </View>

      {/* Progress Bar */}
      <View style={styles.progressContainer}>
        <View style={styles.progressBar}>
          <View style={[styles.progressFill, { width: `${(currentStep / 5) * 100}%` }]} />
        </View>
        <Text style={styles.progressText}>
          الخطوة {currentStep} من 5
        </Text>
      </View>

      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: tabBottomPadding }]}>
        <Text style={styles.stepTitle}>{stepTitles[currentStep - 1]}</Text>

        {/* Step 1: Basic Info */}
        {currentStep === 1 && (
          <View>
            <View style={styles.field}>
              <Text style={styles.label}>الاسم الكامل *</Text>
              <TextInput
                value={name}
                onChangeText={setName}
                style={styles.input}
                placeholder="اسمك الكامل"
                textAlign="right"
              />
            </View>

            <View style={styles.field}>
              <Text style={styles.label}>رقم الجوال *</Text>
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
                <Text style={styles.label}>الحي</Text>
                <TextInput
                  value={district}
                  onChangeText={setDistrict}
                  style={styles.input}
                  placeholder="مثال: الصحافة"
                  textAlign="right"
                />
              </View>
            </View>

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

            <View style={styles.field}>
              <Text style={styles.label}>نبذة عنك</Text>
              <TextInput
                value={bio}
                onChangeText={setBio}
                style={[styles.input, styles.textArea]}
                placeholder="اكتبي نبذة مختصرة عنك وخبراتك..."
                multiline
                numberOfLines={4}
                textAlign="right"
              />
            </View>
          </View>
        )}

        {/* Step 2: Services */}
        {currentStep === 2 && (
          <View>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionDescription}>
                أضيفي الخدمات التي تقدمينها ومدة كل خدمة
              </Text>
              <TouchableOpacity
                style={styles.addServiceBtn}
                onPress={() => {
                  setEditingService(null);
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
              </View>
            ) : (
              <View style={styles.servicesList}>
                {servicesWithDuration.map((service, index) => (
                  <View key={service.id || index} style={styles.serviceItem}>
                    <View style={styles.serviceInfo}>
                      <Text style={styles.serviceName}>{service.name}</Text>
                      <Text style={styles.serviceDuration}>{service.durationMinutes} دقيقة</Text>
                    </View>
                    <View style={styles.serviceActions}>
                      <TouchableOpacity
                        style={styles.serviceEditBtn}
                        onPress={() => {
                          setEditingService(service);
                          setShowServiceModal(true);
                        }}
                      >
                        <Ionicons name="create-outline" size={18} color={ACCENT} />
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={styles.serviceDeleteBtn}
                        onPress={() => {
                          setServicesWithDuration(servicesWithDuration.filter((s) => s.id !== service.id));
                        }}
                      >
                        <Ionicons name="trash-outline" size={18} color="#e74c3c" />
                      </TouchableOpacity>
                    </View>
                  </View>
                ))}
              </View>
            )}
          </View>
        )}

        {/* Step 3: Specialties & Experience */}
        {currentStep === 3 && (
          <View>
            <View style={styles.field}>
              <Text style={styles.label}>التخصصات</Text>
              <Text style={styles.hint}>اختياري - يمكنكِ اختيار أكثر من تخصص</Text>
              <View style={styles.specialtyGrid}>
                {SPECIALTY_OPTIONS.map((specialty) => (
                  <TouchableOpacity
                    key={specialty.id}
                    style={[
                      styles.specialtyBtn,
                      specialties.includes(specialty.id) && styles.specialtyBtnSelected,
                    ]}
                    onPress={() => toggleSpecialty(specialty.id)}
                  >
                    <Ionicons
                      name={specialty.icon as any}
                      size={20}
                      color={specialties.includes(specialty.id) ? "#fff" : ACCENT}
                    />
                    <Text
                      style={[
                        styles.specialtyBtnText,
                        specialties.includes(specialty.id) && styles.specialtyBtnTextSelected,
                      ]}
                    >
                      {specialty.name}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            <View style={styles.field}>
              <Text style={styles.label}>سنوات الخبرة</Text>
              <TextInput
                value={experienceYears}
                onChangeText={(v) => setExperienceYears(normalizeArabicDigits(v))}
                style={styles.input}
                placeholder="مثال: 5"
                keyboardType="numeric"
                textAlign="right"
              />
            </View>

            <View style={styles.field}>
              <Text style={styles.label}>الشهادات</Text>
              <View style={styles.certificationInputRow}>
                <TextInput
                  value={certificationInput}
                  onChangeText={setCertificationInput}
                  style={[styles.input, { flex: 1 }]}
                  placeholder="أضيفي شهادة"
                  textAlign="right"
                />
                <TouchableOpacity style={styles.addCertBtn} onPress={addCertification}>
                  <Ionicons name="add" size={20} color="#fff" />
                </TouchableOpacity>
              </View>
              {certifications.length > 0 && (
                <View style={styles.certificationsList}>
                  {certifications.map((cert, index) => (
                    <View key={index} style={styles.certificationItem}>
                      <Text style={styles.certificationText}>{cert}</Text>
                      <TouchableOpacity onPress={() => removeCertification(cert)}>
                        <Ionicons name="close-circle" size={20} color="#e74c3c" />
                      </TouchableOpacity>
                    </View>
                  ))}
                </View>
              )}
            </View>
          </View>
        )}

        {/* Step 4: Working Hours */}
        {currentStep === 4 && (
          <View>
            <Text style={[styles.hint, { marginBottom: 20 }]}>حددي ساعات العمل المتاحة لكل يوم</Text>
            {DAYS.map((day, index) => {
              const dayHours = workingHours?.[day.key];
              const isAvailable = dayHours?.available || false;
              // تباين خفيف للصفوف المتناوبة
              const isEven = index % 2 === 0;

              return (
                <View key={day.key} style={[
                  styles.dayRow,
                  isEven ? styles.dayRowEven : styles.dayRowOdd
                ]}>
                  <TouchableOpacity
                    style={styles.dayToggle}
                    onPress={() => toggleDayAvailability(day.key)}
                  >
                    <View style={[styles.toggleSwitch, isAvailable && styles.toggleSwitchActive]}>
                      <View style={[styles.toggleCircle, isAvailable && styles.toggleCircleActive]} />
                    </View>
                    <Text style={styles.dayName}>{day.name}</Text>
                  </TouchableOpacity>

                  {isAvailable && (
                    <View style={styles.timeInputs}>
                      <View style={styles.timeInput}>
                        <Text style={styles.timeLabel}>من</Text>
                        <TextInput
                          value={dayHours?.start || "09:00"}
                          onChangeText={(v) => updateDayHours(day.key, "start", v)}
                          style={styles.timeInputField}
                          placeholder="09:00"
                          textAlign="center"
                        />
                      </View>
                      <View style={styles.timeInput}>
                        <Text style={styles.timeLabel}>إلى</Text>
                        <TextInput
                          value={dayHours?.end || "18:00"}
                          onChangeText={(v) => updateDayHours(day.key, "end", v)}
                          style={styles.timeInputField}
                          placeholder="18:00"
                          textAlign="center"
                        />
                      </View>
                    </View>
                  )}
                </View>
              );
            })}
          </View>
        )}

        {/* Step 5: Price Range & Social Media */}
        {currentStep === 5 && (
          <View>
            <View style={styles.field}>
              <Text style={styles.label}>نطاق الأسعار {SAR_IN_PARENS}</Text>
              <View style={styles.row}>
                <View style={[styles.field, { flex: 1 }]}>
                  <Text style={styles.label}>الحد الأدنى</Text>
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
                  <Text style={styles.label}>الحد الأقصى</Text>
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

            <View style={styles.field}>
              <Text style={styles.label}>وسائل التواصل الاجتماعي</Text>
              <View style={styles.socialInputRow}>
                <Ionicons name="logo-instagram" size={20} color="#E4405F" />
                <TextInput
                  value={instagram}
                  onChangeText={setInstagram}
                  style={styles.input}
                  placeholder="username"
                  textAlign="right"
                />
              </View>
              <View style={styles.socialInputRow}>
                <Ionicons name="logo-tiktok" size={20} color="#000" />
                <TextInput
                  value={tiktok}
                  onChangeText={setTiktok}
                  style={styles.input}
                  placeholder="username"
                  textAlign="right"
                />
              </View>
              <View style={styles.socialInputRow}>
                <SnapchatIcon size={22} />
                <TextInput
                  value={snapchat}
                  onChangeText={setSnapchat}
                  style={styles.input}
                  placeholder="username"
                  textAlign="right"
                />
              </View>
            </View>
          </View>
        )}
      </ScrollView>

      {/* Navigation Buttons */}
      <View style={styles.navigation}>
        {currentStep > 1 && (
          <TouchableOpacity style={styles.backButton} onPress={handleBack}>
            <Ionicons name="arrow-back" size={20} color={ACCENT} />
            <Text style={styles.backButtonText}>السابق</Text>
          </TouchableOpacity>
        )}
        <TouchableOpacity
          style={[styles.nextButton, { flex: currentStep === 1 ? 1 : 0, marginLeft: currentStep > 1 ? 12 : 0 }]}
          onPress={handleNext}
          disabled={saving}
        >
          <Text style={styles.nextButtonText}>
            {saving ? "جاري الحفظ..." : currentStep === 5 ? "إنهاء" : "التالي"}
          </Text>
          {currentStep < 5 && !saving && (
            <Ionicons name="arrow-back" size={20} color="#fff" />
          )}
        </TouchableOpacity>
      </View>

      {/* Service Modal */}
      <Modal
        visible={showServiceModal}
        animationType="slide"
        transparent={true}
        onRequestClose={() => {
          setShowServiceModal(false);
          setEditingService(null);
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
                  setEditingService(null);
                }}
              >
                <Ionicons name="close" size={24} color="#666" />
              </TouchableOpacity>
            </View>

            <ServiceForm
              service={editingService}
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
                setEditingService(null);
              }}
              onCancel={() => {
                setShowServiceModal(false);
                setEditingService(null);
              }}
            />
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

// Service Form Component
function ServiceForm({
  service,
  existingServices,
  onSave,
  onCancel,
}: {
  service: ServiceWithDuration | null;
  existingServices: ServiceWithDuration[];
  onSave: (service: ServiceWithDuration) => void;
  onCancel: () => void;
}) {
  const [serviceName, setServiceName] = useState(service?.name || "");
  const [duration, setDuration] = useState(service?.durationMinutes.toString() || "60");
  const normalizeArabicDigits = normArDigits;

  const isNameAlreadyUsed = existingServices.some(
    (s) => s.name.toLowerCase().trim() === serviceName.toLowerCase().trim() && s.id !== service?.id
  );

  const handleSave = () => {
    if (!serviceName.trim()) {
      Alert.alert("تنبيه", "الرجاء إدخال اسم الخدمة");
      return;
    }
    if (isNameAlreadyUsed) {
      Alert.alert("تنبيه", "هذه الخدمة موجودة بالفعل");
      return;
    }
    const durationNum = parseInt(normalizeArabicDigits(duration), 10);
    if (isNaN(durationNum) || durationNum <= 0) {
      Alert.alert("تنبيه", "الرجاء إدخال مدة صحيحة");
      return;
    }

    const serviceId = service?.id || `service_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;

    onSave({
      id: serviceId,
      name: serviceName.trim(),
      durationMinutes: durationNum,
    });
  };

  return (
    <View>
      <View style={styles.field}>
        <Text style={styles.label}>اسم الخدمة *</Text>
        <TextInput
          value={serviceName}
          onChangeText={setServiceName}
          style={styles.input}
          placeholder="مثال: مكياج العروس، تصفيف الشعر"
          textAlign="right"
          autoFocus={!service}
        />
        {isNameAlreadyUsed && (
          <Text style={styles.errorHint}>هذه الخدمة موجودة بالفعل</Text>
        )}
      </View>

      <View style={styles.field}>
        <Text style={styles.label}>المدة (بالدقائق) *</Text>
        <TextInput
          value={duration}
          onChangeText={(v) => setDuration(normalizeArabicDigits(v))}
          style={styles.input}
          placeholder="مثال: 60"
          keyboardType="numeric"
          textAlign="right"
        />
        <Text style={styles.hint}>مثال: 60 دقيقة = ساعة واحدة</Text>
      </View>

      <View style={styles.modalActions}>
        <TouchableOpacity style={styles.modalCancelBtn} onPress={onCancel}>
          <Text style={styles.modalCancelBtnText}>إلغاء</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.modalSaveBtn} onPress={handleSave}>
          <Text style={styles.modalSaveBtnText}>حفظ</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f2f2f7",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: "#f0f0f0",
    backgroundColor: "#fff",
  },
  backBtn: {
    padding: 4,
    marginLeft: 8,
  },
  headerTitle: {
    fontFamily: "NotoNaskhArabic_700Bold",
    fontSize: 20,
    color: "#333333",
    textAlign: "right",
    flex: 1,
  },
  progressContainer: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: "#fff",
    borderBottomWidth: 1,
    borderBottomColor: "#f0f0f0",
  },
  progressBar: {
    height: 6,
    backgroundColor: "#e0e0e0",
    borderRadius: 3,
    overflow: "hidden",
    marginBottom: 8,
  },
  progressFill: {
    height: "100%",
    backgroundColor: ACCENT,
    borderRadius: 3,
  },
  progressText: {
    fontFamily: "NotoNaskhArabic_500Medium",
    fontSize: 12,
    color: "#666",
    textAlign: "right",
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
  stepTitle: {
    fontFamily: "NotoNaskhArabic_700Bold",
    fontSize: 24,
    color: "#333333",
    marginBottom: 24,
    textAlign: "right",
  },
  field: {
    marginBottom: 20,
  },
  row: {
    flexDirection: "row",
    gap: 12,
  },
  label: {
    fontFamily: "NotoNaskhArabic_600SemiBold",
    fontSize: 14,
    color: "#6b5a84",
    marginBottom: 8,
    textAlign: "right",
  },
  input: {
    borderWidth: 1,
    borderColor: "#e0e0e0",
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontFamily: "NotoNaskhArabic_500Medium",
    fontSize: 15,
    backgroundColor: "#fff",
    color: "#333",
  },
  textArea: {
    height: 100,
    textAlignVertical: "top",
  },
  hint: {
    fontFamily: "NotoNaskhArabic_400Regular",
    fontSize: 12,
    color: "#999",
    marginTop: 6,
    textAlign: "right",
  },
  errorHint: {
    fontFamily: "NotoNaskhArabic_400Regular",
    fontSize: 12,
    color: "#e74c3c",
    marginTop: 6,
    textAlign: "right",
  },
  sectionHeader: {
    marginBottom: 16,
  },
  sectionDescription: {
    fontFamily: "NotoNaskhArabic_400Regular",
    fontSize: 14,
    color: "#666",
    marginBottom: 12,
    textAlign: "right",
  },
  addServiceBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: "#fff",
    borderWidth: 1.5,
    borderColor: ACCENT,
    alignSelf: "flex-start",
  },
  addServiceBtnText: {
    fontFamily: "NotoNaskhArabic_600SemiBold",
    fontSize: 14,
    color: ACCENT,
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
    fontFamily: "NotoNaskhArabic_500Medium",
    fontSize: 14,
    color: "#999",
    marginTop: 12,
    textAlign: "center",
  },
  servicesList: {
    gap: 12,
  },
  serviceItem: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 16,
    backgroundColor: "#fff",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#e0e0e0",
  },
  serviceInfo: {
    flex: 1,
  },
  serviceName: {
    fontFamily: "NotoNaskhArabic_600SemiBold",
    fontSize: 16,
    color: "#333",
    marginBottom: 4,
    textAlign: "right",
  },
  serviceDuration: {
    fontFamily: "NotoNaskhArabic_400Regular",
    fontSize: 14,
    color: "#666",
    textAlign: "right",
  },
  serviceActions: {
    flexDirection: "row",
    gap: 12,
  },
  serviceEditBtn: {
    padding: 8,
  },
  serviceDeleteBtn: {
    padding: 8,
  },
  specialtyGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    marginTop: 12,
  },
  specialtyBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: ACCENT,
    backgroundColor: "#fff",
  },
  specialtyBtnSelected: {
    backgroundColor: ACCENT,
    borderColor: ACCENT,
  },
  specialtyBtnText: {
    fontFamily: "NotoNaskhArabic_500Medium",
    fontSize: 14,
    color: ACCENT,
  },
  specialtyBtnTextSelected: {
    color: "#fff",
  },
  certificationInputRow: {
    flexDirection: "row",
    gap: 8,
    alignItems: "center",
  },
  addCertBtn: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: ACCENT,
    justifyContent: "center",
    alignItems: "center",
  },
  certificationsList: {
    marginTop: 12,
    gap: 8,
  },
  certificationItem: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 12,
    backgroundColor: "#fff",
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#e0e0e0",
  },
  certificationText: {
    fontFamily: "NotoNaskhArabic_500Medium",
    fontSize: 14,
    color: "#333",
    flex: 1,
    textAlign: "right",
  },
  dayRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 16,
    borderRadius: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: DesignSystem.colors.borderLight,
    ...DesignSystem.shadows.sm,
  },
  dayRowEven: {
    backgroundColor: "#ffffff",
  },
  dayRowOdd: {
    backgroundColor: DesignSystem.colors.surface,
  },
  dayToggle: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    flex: 1,
  },
  toggleSwitch: {
    width: 48,
    height: 28,
    borderRadius: 14,
    backgroundColor: "#e8e8e8",
    justifyContent: "center",
    paddingHorizontal: 2,
    borderWidth: 1,
    borderColor: DesignSystem.colors.borderMedium,
  },
  toggleSwitchActive: {
    backgroundColor: ACCENT,
    borderColor: ACCENT,
  },
  toggleCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: "#fff",
    alignSelf: "flex-end",
    borderWidth: 1,
    borderColor: DesignSystem.colors.borderLight,
  },
  toggleCircleActive: {
    alignSelf: "flex-start",
  },
  dayName: {
    fontFamily: "NotoNaskhArabic_600SemiBold",
    fontSize: 15,
    color: "#333",
  },
  timeInputs: {
    flexDirection: "row",
    gap: 14,
  },
  timeInput: {
    alignItems: "center",
  },
  timeLabel: {
    fontFamily: "NotoNaskhArabic_500Medium",
    fontSize: 12,
    color: "#666",
    marginBottom: 6,
  },
  timeInputField: {
    width: 85,
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 8,
    fontFamily: "NotoNaskhArabic_500Medium",
    fontSize: 14,
    backgroundColor: DesignSystem.colors.surface,
    color: "#333",
    textAlign: "center",
    borderWidth: 1,
    borderColor: DesignSystem.colors.borderMedium,
  },
  socialInputRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 12,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: "#e0e0e0",
    borderRadius: 12,
    backgroundColor: "#fff",
  },
  navigation: {
    flexDirection: "row",
    padding: 16,
    backgroundColor: "#f2f2f7",
  },
  backButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: ACCENT,
    backgroundColor: "#fff",
  },
  backButtonText: {
    fontFamily: "NotoNaskhArabic_600SemiBold",
    fontSize: 16,
    color: ACCENT,
  },
  nextButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: ACCENT,
    flex: 1,
  },
  nextButtonText: {
    fontFamily: "NotoNaskhArabic_600SemiBold",
    fontSize: 16,
    color: "#fff",
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "center",
    alignItems: "center",
  },
  modalContent: {
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 20,
    width: "90%",
    maxWidth: 400,
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 20,
  },
  modalTitle: {
    fontFamily: "NotoNaskhArabic_700Bold",
    fontSize: 20,
    color: "#333333",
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
});
