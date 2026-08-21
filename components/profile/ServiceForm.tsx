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
import { SAR_IN_PARENS } from "../../lib/currency/sar";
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


// Service Form Component
export function ServiceForm({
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
        Alert.alert("نجح", "تم تحديث الخدمة بنجاح");
        onSave({
          id: updated.id,
          name: updated.name,
          durationMinutes: updated.duration,
        });
      } else {
        const createdService = await createService(serviceData);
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
        <CustomTextInput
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
        <CustomTextInput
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
        <CustomTextInput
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
            <Text style={styles.label}>السعر {SAR_IN_PARENS} *</Text>
            <CustomTextInput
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
            <CustomTextInput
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
              <Text style={styles.label}>السعر الأدنى {SAR_IN_PARENS} *</Text>
              <CustomTextInput
                value={minPrice}
                onChangeText={setMinPrice}
                style={styles.input}
                placeholder="50"
                keyboardType="numeric"
                textAlign="left"
              />
            </View>
            <View style={[styles.field, { flex: 1, marginRight: 12 }]}>
              <Text style={styles.label}>السعر الأعلى {SAR_IN_PARENS} *</Text>
              <CustomTextInput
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
            <CustomTextInput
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
        <Text style={styles.hint}>يمكنكِ إضافة خصم على الخدمة</Text>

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
                  ? formatGregorianDate(discountStartDate)
                  : 'اختاري التاريخ'}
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
                  ? formatGregorianDate(discountEndDate)
                  : 'اختاري التاريخ'}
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
            <CustomTextInput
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
                <Text style={styles.label}>النطاق بعد الخصم {SAR_IN_PARENS}</Text>
                <View style={[styles.input, styles.rangeDiscountPreviewBox]}>
                  <Text style={styles.rangeDiscountPreviewText} numberOfLines={1}>
                    {rangeDiscountPreview || "—"}
                  </Text>
                </View>
              </>
            ) : (
              <>
                <Text style={styles.label}>السعر بعد الخصم {SAR_IN_PARENS}</Text>
                <CustomTextInput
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

