import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  SafeAreaView,
  Alert,
  Modal,
  Image,
  ActivityIndicator,
} from 'react-native';
import { useFonts, NotoNaskhArabic_400Regular, NotoNaskhArabic_500Medium, NotoNaskhArabic_600SemiBold, NotoNaskhArabic_700Bold } from '@expo-google-fonts/noto-naskh-arabic';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import DateTimePicker from '@react-native-community/datetimepicker';
import { AppHeader, BackButton, SarAmount, SarAmountRange } from '../../components/ui';
import { DesignSystem } from '../../utils/designSystem';
import { pickImage, uploadImage, validateImageSize, formatFileSize } from '../../lib/storage/image-upload';
import {
  getAllServices,
  createService,
  updateService,
  deleteService,
  calculateDiscountPercentage,
  calculateDiscountedPrice,
  applyDiscountToRangeBounds,
} from '../../lib/services/firebase-service';
import type { ServiceDocument } from '../../lib/services/types';
import { formatSar, formatSarRange, SAR_IN_PARENS } from '../../lib/currency/sar';
import { formatGregorianDate } from '../../lib/utils';

const ACCENT = DesignSystem.colors.primary;

export default function ServicesPage() {
  const [fontsLoaded] = useFonts({
    NotoNaskhArabic_400Regular,
    NotoNaskhArabic_500Medium,
    NotoNaskhArabic_600SemiBold,
    NotoNaskhArabic_700Bold,
  });

  const [services, setServices] = useState<ServiceDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [showServiceModal, setShowServiceModal] = useState(false);
  const [serviceSaveMode, setServiceSaveMode] = useState<'create' | 'update'>('create');
  const [editingService, setEditingService] = useState<ServiceDocument | null>(null);
  const [uploadingImage, setUploadingImage] = useState(false);

  // Service form state
  const [name, setName] = useState('');
  const [priceType, setPriceType] = useState<'fixed' | 'range'>('fixed');
  const [priceTypeOpen, setPriceTypeOpen] = useState(false);
  const [price, setPrice] = useState('');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [group, setGroup] = useState('');
  const [duration, setDuration] = useState('');
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  
  // Discount state
  const [discountStartDate, setDiscountStartDate] = useState<Date | null>(null);
  const [discountEndDate, setDiscountEndDate] = useState<Date | null>(null);
  const [showStartDatePicker, setShowStartDatePicker] = useState(false);
  const [showEndDatePicker, setShowEndDatePicker] = useState(false);
  const [discountPercentage, setDiscountPercentage] = useState('');
  const [discountedPrice, setDiscountedPrice] = useState('');
  const [isCalculatingFromPrice, setIsCalculatingFromPrice] = useState(false);
  const [isCalculatingFromPercentage, setIsCalculatingFromPercentage] = useState(false);
  /** Range services: "45 – 135" preview from min/max + % (no single "price after discount"). */
  const [rangeDiscountPreview, setRangeDiscountPreview] = useState('');

  useEffect(() => {
    loadServices();
  }, []);

  useEffect(() => {
    if (priceType !== 'range') {
      setRangeDiscountPreview('');
      return;
    }
    const min = parseFloat(minPrice);
    const max = parseFloat(maxPrice);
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
      setRangeDiscountPreview('');
      return;
    }
    const { discountedMin, discountedMax } = applyDiscountToRangeBounds(min, max, pct);
    setRangeDiscountPreview(`${discountedMin} – ${discountedMax}`);
  }, [priceType, minPrice, maxPrice, discountPercentage]);

  const loadServices = async () => {
    try {
      setLoading(true);
      const data = await getAllServices();
      setServices(data);
    } catch (error: any) {
      Alert.alert('خطأ', 'تعذّر تحميل الخدمات');
      console.error('Error loading services:', error);
    } finally {
      setLoading(false);
    }
  };

  const resetForm = () => {
    setName('');
    setPriceType('fixed');
    setPriceTypeOpen(false);
    setPrice('');
    setMinPrice('');
    setMaxPrice('');
    setGroup('');
    setDuration('');
    setImageUrl(null);
    setDiscountStartDate(null);
    setDiscountEndDate(null);
    setDiscountPercentage('');
    setDiscountedPrice('');
    setEditingService(null);
  };

  const openEditModal = (service: ServiceDocument) => {
    setServiceSaveMode('update');
    setEditingService(service);
    setName(service.name);
    setPriceType(service.priceType || 'fixed');
    if (service.priceType === 'range') {
      setMinPrice(service.minPrice?.toString() || '');
      setMaxPrice(service.maxPrice?.toString() || '');
      setPrice('');
    } else {
      setPrice(service.price?.toString() || '');
      setMinPrice('');
      setMaxPrice('');
    }
    setGroup(service.group);
    setDuration(service.duration.toString());
    setImageUrl(service.image || null);
    
    if (service.discountStartDate) {
      setDiscountStartDate(new Date(service.discountStartDate));
    } else {
      setDiscountStartDate(null);
    }
    
    if (service.discountEndDate) {
      setDiscountEndDate(new Date(service.discountEndDate));
    } else {
      setDiscountEndDate(null);
    }
    
    setDiscountPercentage(service.discountPercentage?.toString() || '');
    if (service.priceType === 'range') {
      setDiscountedPrice('');
    } else {
      setDiscountedPrice(service.discountedPrice?.toString() || '');
    }
    
    setShowServiceModal(true);
  };

  const handleImageUpload = async () => {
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

      setUploadingImage(true);
      const uploadedUrl = await uploadImage(uri, 'services');
      setImageUrl(uploadedUrl);
    } catch (error: any) {
      Alert.alert('خطأ', error.message || 'تعذّر رفع الصورة');
    } finally {
      setUploadingImage(false);
    }
  };

  // Auto-calculate discount percentage when discounted price changes
  const handleDiscountedPriceChange = (value: string) => {
    if (priceType === 'range') {
      return;
    }
    setDiscountedPrice(value);
    
    const basePrice = parseFloat(price);
    const discountedValue = parseFloat(value);
    
    if (!isCalculatingFromPercentage && basePrice && discountedValue && discountedValue <= basePrice) {
      setIsCalculatingFromPrice(true);
      const calculatedPercentage = calculateDiscountPercentage(basePrice, discountedValue);
      setDiscountPercentage(calculatedPercentage.toString());
      setTimeout(() => setIsCalculatingFromPrice(false), 100);
    } else if (!basePrice || !discountedValue || discountedValue > basePrice) {
      setDiscountPercentage('');
    }
  };

  // Auto-calculate discounted price when discount percentage changes
  const handleDiscountPercentageChange = (value: string) => {
    setDiscountPercentage(value);
    if (priceType === 'range') {
      setDiscountedPrice('');
      return;
    }
    const basePrice = parseFloat(price);
    const percentageValue = parseFloat(value);
    
    if (!isCalculatingFromPrice && basePrice && percentageValue >= 0 && percentageValue <= 100) {
      setIsCalculatingFromPercentage(true);
      const calculatedPrice = calculateDiscountedPrice(basePrice, percentageValue);
      setDiscountedPrice(calculatedPrice.toString());
      setTimeout(() => setIsCalculatingFromPercentage(false), 100);
    } else if (!basePrice || !percentageValue || percentageValue < 0 || percentageValue > 100) {
      setDiscountedPrice('');
    }
  };

  const handleSave = async () => {
    // Validate required fields
    if (!name.trim() || !group.trim() || !duration.trim()) {
      Alert.alert('تنبيه', 'يرجى ملء جميع الحقول المطلوبة');
      return;
    }

    // Validate price based on priceType
    if (priceType === 'fixed') {
      if (!price.trim()) {
        Alert.alert('تنبيه', 'يرجى إدخال السعر');
        return;
      }
      const priceValue = parseFloat(price);
      if (isNaN(priceValue) || priceValue <= 0) {
        Alert.alert('تنبيه', 'السعر يجب أن يكون رقماً صحيحاً أكبر من صفر');
        return;
      }
    } else if (priceType === 'range') {
      if (!minPrice.trim() || !maxPrice.trim()) {
        Alert.alert('تنبيه', 'يرجى إدخال السعر الأدنى والأعلى');
        return;
      }
      const minPriceValue = parseFloat(minPrice);
      const maxPriceValue = parseFloat(maxPrice);
      if (isNaN(minPriceValue) || minPriceValue <= 0) {
        Alert.alert('تنبيه', 'السعر الأدنى يجب أن يكون رقماً صحيحاً أكبر من صفر');
        return;
      }
      if (isNaN(maxPriceValue) || maxPriceValue <= 0) {
        Alert.alert('تنبيه', 'السعر الأعلى يجب أن يكون رقماً صحيحاً أكبر من صفر');
        return;
      }
      if (minPriceValue >= maxPriceValue) {
        Alert.alert('تنبيه', 'السعر الأدنى يجب أن يكون أقل من السعر الأعلى');
        return;
      }
    }

    const durationValue = parseFloat(duration);
    if (isNaN(durationValue) || durationValue <= 0) {
      Alert.alert('تنبيه', 'المدة يجب أن تكون رقماً صحيحاً أكبر من صفر');
      return;
    }

    // Validate discount dates if provided
    if (discountStartDate && discountEndDate && discountStartDate >= discountEndDate) {
      Alert.alert('تنبيه', 'تاريخ بداية الخصم يجب أن يكون قبل تاريخ نهاية الخصم');
      return;
    }

    try {
      const serviceData: any = {
        name: name.trim(),
        priceType: priceType,
        group: group.trim(),
        duration: durationValue,
        image: imageUrl || null,
      };

      // Add price fields based on priceType
      if (priceType === 'fixed') {
        serviceData.price = parseFloat(price);
      } else if (priceType === 'range') {
        serviceData.minPrice = parseFloat(minPrice);
        serviceData.maxPrice = parseFloat(maxPrice);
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
          if (priceType === 'range') {
            const minV = parseFloat(minPrice);
            const maxV = parseFloat(maxPrice);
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

      if (serviceSaveMode === 'update') {
        const docId = editingService?.id?.trim();
        if (!docId) {
          Alert.alert(
            'خطأ',
            'معرف الخدمة مفقود. أغلقي النافذة وأعدي فتح التعديل من القائمة.'
          );
          return;
        }
        await updateService(docId, serviceData);
        Alert.alert('نجح', 'تم تحديث الخدمة بنجاح');
      } else {
        await createService(serviceData);
        Alert.alert('نجح', 'تم إضافة الخدمة بنجاح');
      }

      setServiceSaveMode('create');
      resetForm();
      setShowServiceModal(false);
      loadServices();
    } catch (error: any) {
      Alert.alert('خطأ', error.message || 'تعذّر حفظ الخدمة');
      console.error('Error saving service:', error);
    }
  };

  const handleDelete = async (serviceId: string, serviceName: string) => {
    Alert.alert(
      'تأكيد الحذف',
      `هل أنتِ متأكدة من حذف الخدمة "${serviceName}"؟`,
      [
        { text: 'إلغاء', style: 'cancel' },
        {
          text: 'حذف',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteService(serviceId);
              Alert.alert('نجح', 'تم حذف الخدمة بنجاح');
              loadServices();
            } catch (error: any) {
              Alert.alert('خطأ', error.message || 'تعذّر حذف الخدمة');
            }
          },
        },
      ]
    );
  };

  if (!fontsLoaded) {
    return null;
  }

  return (
    <SafeAreaView style={styles.container}>
      <AppHeader />
      <View style={styles.header}>
        <BackButton onPress={() => router.back()} iconColor="#333333" />
        <Text style={styles.headerTitle}>إدارة الخدمات</Text>
        <TouchableOpacity
          style={styles.addBtn}
          onPress={() => {
            setServiceSaveMode('create');
            resetForm();
            setShowServiceModal(true);
          }}
        >
          <Ionicons name="add-circle" size={28} color={ACCENT} />
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={ACCENT} />
          <Text style={styles.loadingText}>جاري التحميل...</Text>
        </View>
      ) : services.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Ionicons name="construct-outline" size={64} color="#ccc" />
          <Text style={styles.emptyText}>لا توجد خدمات بعد</Text>
          <Text style={styles.emptyHint}>اضغطي على الزر أعلاه لإضافة خدمة جديدة</Text>
        </View>
      ) : (
        <ScrollView style={styles.content}>
          {services.map((service) => (
            <View key={service.id} style={styles.serviceCard}>
              {service.image && (
                <Image source={{ uri: service.image }} style={styles.serviceImage} />
              )}
              <View style={styles.serviceInfo}>
                <Text style={styles.serviceName}>{service.name}</Text>
                <Text style={styles.serviceGroup}>{service.group}</Text>
                <View style={styles.serviceDetails}>
                  <View style={styles.serviceDetailPriceRow}>
                    <Ionicons name="cash-outline" size={14} color="#666" />
                    {service.priceType === 'range' ? (
                      <SarAmountRange
                        min={service.minPrice || 0}
                        max={service.maxPrice || 0}
                        style={styles.serviceDetail}
                        inline
                      />
                    ) : (
                      <SarAmount amount={service.price || 0} style={styles.serviceDetail} inline />
                    )}
                  </View>
                  <Text style={styles.serviceDetail}>
                    <Ionicons name="time-outline" size={14} color="#666" /> {service.duration} دقيقة
                  </Text>
                </View>
                {service.priceType === 'range' &&
                service.discountPercentage != null &&
                service.discountedMinPrice != null &&
                service.discountedMaxPrice != null ? (
                  <View style={styles.discountBadge}>
                    <Text style={styles.discountText}>
                      خصم {service.discountPercentage}% — النطاق بعد الخصم: {formatSarRange(
                        service.discountedMinPrice!,
                        service.discountedMaxPrice!
                      )}
                    </Text>
                  </View>
                ) : service.discountedPrice != null && service.discountPercentage != null ? (
                  <View style={styles.discountBadge}>
                    <Text style={styles.discountText}>
                      خصم {service.discountPercentage}% — السعر بعد الخصم: {formatSar(service.discountedPrice!)}
                    </Text>
                  </View>
                ) : null}
              </View>
              <View style={styles.serviceActions}>
                <TouchableOpacity
                  style={styles.editBtn}
                  onPress={() => openEditModal(service)}
                >
                  <Ionicons name="create-outline" size={20} color={ACCENT} />
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.deleteBtn}
                  onPress={() => handleDelete(service.id, service.name)}
                >
                  <Ionicons name="trash-outline" size={20} color="#e74c3c" />
                </TouchableOpacity>
              </View>
            </View>
          ))}
        </ScrollView>
      )}

      {/* Service Modal */}
      <ServiceModal
        visible={showServiceModal}
        editingService={editingService}
        name={name}
        setName={setName}
        priceType={priceType}
        setPriceType={setPriceType}
        priceTypeOpen={priceTypeOpen}
        setPriceTypeOpen={setPriceTypeOpen}
        price={price}
        setPrice={setPrice}
        minPrice={minPrice}
        setMinPrice={setMinPrice}
        maxPrice={maxPrice}
        setMaxPrice={setMaxPrice}
        group={group}
        setGroup={setGroup}
        duration={duration}
        setDuration={setDuration}
        imageUrl={imageUrl}
        onImageUpload={handleImageUpload}
        uploadingImage={uploadingImage}
        discountStartDate={discountStartDate}
        setDiscountStartDate={setDiscountStartDate}
        discountEndDate={discountEndDate}
        setDiscountEndDate={setDiscountEndDate}
        showStartDatePicker={showStartDatePicker}
        setShowStartDatePicker={setShowStartDatePicker}
        showEndDatePicker={showEndDatePicker}
        setShowEndDatePicker={setShowEndDatePicker}
        discountPercentage={discountPercentage}
        onDiscountPercentageChange={handleDiscountPercentageChange}
        discountedPrice={discountedPrice}
        onDiscountedPriceChange={handleDiscountedPriceChange}
        rangeDiscountPreview={rangeDiscountPreview}
        isCalculatingFromPrice={isCalculatingFromPrice}
        isCalculatingFromPercentage={isCalculatingFromPercentage}
        onSave={handleSave}
        onCancel={() => {
          setServiceSaveMode('create');
          resetForm();
          setShowServiceModal(false);
        }}
      />
    </SafeAreaView>
  );
}

// Service Modal Component
function ServiceModal({
  visible,
  editingService,
  name,
  setName,
  priceType,
  setPriceType,
  priceTypeOpen,
  setPriceTypeOpen,
  price,
  setPrice,
  minPrice,
  setMinPrice,
  maxPrice,
  setMaxPrice,
  group,
  setGroup,
  duration,
  setDuration,
  imageUrl,
  onImageUpload,
  uploadingImage,
  discountStartDate,
  setDiscountStartDate,
  discountEndDate,
  setDiscountEndDate,
  showStartDatePicker,
  setShowStartDatePicker,
  showEndDatePicker,
  setShowEndDatePicker,
  discountPercentage,
  onDiscountPercentageChange,
  discountedPrice,
  onDiscountedPriceChange,
  rangeDiscountPreview,
  isCalculatingFromPrice,
  isCalculatingFromPercentage,
  onSave,
  onCancel,
}: {
  visible: boolean;
  editingService: ServiceDocument | null;
  name: string;
  setName: (value: string) => void;
  priceType: 'fixed' | 'range';
  setPriceType: (value: 'fixed' | 'range') => void;
  priceTypeOpen: boolean;
  setPriceTypeOpen: (open: boolean) => void;
  price: string;
  setPrice: (value: string) => void;
  minPrice: string;
  setMinPrice: (value: string) => void;
  maxPrice: string;
  setMaxPrice: (value: string) => void;
  group: string;
  setGroup: (value: string) => void;
  duration: string;
  setDuration: (value: string) => void;
  imageUrl: string | null;
  onImageUpload: () => void;
  uploadingImage: boolean;
  discountStartDate: Date | null;
  setDiscountStartDate: (date: Date | null) => void;
  discountEndDate: Date | null;
  setDiscountEndDate: (date: Date | null) => void;
  showStartDatePicker: boolean;
  setShowStartDatePicker: (show: boolean) => void;
  showEndDatePicker: boolean;
  setShowEndDatePicker: (show: boolean) => void;
  discountPercentage: string;
  onDiscountPercentageChange: (value: string) => void;
  discountedPrice: string;
  onDiscountedPriceChange: (value: string) => void;
  /** Range services: preview "min – max" after discount % */
  rangeDiscountPreview: string;
  isCalculatingFromPrice: boolean;
  isCalculatingFromPercentage: boolean;
  onSave: () => void;
  onCancel: () => void;
}) {
  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={true}
      onRequestClose={onCancel}
    >
      <SafeAreaView style={styles.modalOverlay}>
        <View style={styles.modalContent}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>
              {editingService ? 'تعديل الخدمة' : 'إضافة خدمة جديدة'}
            </Text>
            <TouchableOpacity onPress={onCancel}>
              <Ionicons name="close" size={24} color="#666" />
            </TouchableOpacity>
          </View>
          <ScrollView style={styles.modalBody}>
            {/* Image Upload */}
          <View style={styles.field}>
            <Text style={styles.label}>صورة الخدمة (اختياري)</Text>
            <View style={styles.imageUploadContainer}>
              {imageUrl ? (
                <View style={styles.imagePreview}>
                  <Image source={{ uri: imageUrl }} style={styles.imagePreviewImage} />
                  <TouchableOpacity
                    style={styles.imageRemoveBtn}
                    onPress={() => onImageUpload()}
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
                onPress={onImageUpload}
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
              value={name}
              onChangeText={setName}
              style={styles.input}
              placeholder="مثال: مكياج العروس"
              textAlign="left"
            />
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

          {/* Price Type Selector */}
          <View style={styles.field}>
            <Text style={styles.label}>نوع السعر *</Text>
            <TouchableOpacity
              style={styles.dropdownButton}
              onPress={() => setPriceTypeOpen(!priceTypeOpen)}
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
                <TextInput
                  value={price}
                  onChangeText={setPrice}
                  style={styles.input}
                  placeholder="200"
                  keyboardType="decimal-pad"
                  textAlign="left"
                />
              </View>
              <View style={[styles.field, { flex: 1, marginRight: 12 }]}>
                <Text style={styles.label}>المدة (دقيقة) *</Text>
                <TextInput
                  value={duration}
                  onChangeText={setDuration}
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
                  <TextInput
                    value={minPrice}
                    onChangeText={setMinPrice}
                    style={styles.input}
                    placeholder="50"
                    keyboardType="decimal-pad"
                    textAlign="left"
                  />
                </View>
                <View style={[styles.field, { flex: 1, marginRight: 12 }]}>
                  <Text style={styles.label}>السعر الأعلى {SAR_IN_PARENS} *</Text>
                  <TextInput
                    value={maxPrice}
                    onChangeText={setMaxPrice}
                    style={styles.input}
                    placeholder="150"
                    keyboardType="decimal-pad"
                    textAlign="left"
                  />
                </View>
              </View>
              <View style={styles.field}>
                <Text style={styles.label}>المدة (دقيقة) *</Text>
                <TextInput
                  value={duration}
                  onChangeText={setDuration}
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

            {/* Discount: fixed = % ↔ single price; range = % only → discounted min–max */}
            <View style={styles.row}>
              <View style={[styles.field, { flex: 1 }]}>
                <Text style={styles.label}>نسبة الخصم (%)</Text>
                <TextInput
                  value={discountPercentage}
                  onChangeText={onDiscountPercentageChange}
                  style={styles.input}
                  placeholder="10"
                  keyboardType="decimal-pad"
                  textAlign="left"
                  editable={priceType === 'fixed' ? !isCalculatingFromPrice : true}
                />
                {priceType === 'fixed' && isCalculatingFromPrice && (
                  <Text style={styles.hint}>جاري الحساب التلقائي...</Text>
                )}
              </View>

              <View style={[styles.field, { flex: 1, marginRight: 12 }]}>
                {priceType === 'range' ? (
                  <>
                    <Text style={styles.label}>النطاق بعد الخصم {SAR_IN_PARENS}</Text>
                    <View style={[styles.input, styles.rangeDiscountPreviewBox]}>
                      <Text
                        style={styles.rangeDiscountPreviewText}
                        numberOfLines={1}
                      >
                        {rangeDiscountPreview || '—'}
                      </Text>
                    </View>
                  </>
                ) : (
                  <>
                    <Text style={styles.label}>السعر بعد الخصم {SAR_IN_PARENS}</Text>
                    <TextInput
                      value={discountedPrice}
                      onChangeText={onDiscountedPriceChange}
                      style={styles.input}
                      placeholder="180"
                      keyboardType="decimal-pad"
                      textAlign="left"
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
              {priceType === 'range'
                ? 'لخدمات النطاق السعري: أدخلي نسبة الخصم فقط — يُطبَّق على الحدّين (مثل 50–150 → 45–135). عند تثبيت السعر النهائي لاحقاً يُحسب الخصم من السعر النهائي في الطلب.'
                : 'أدخلي نسبة الخصم أو السعر بعد الخصم، وسيتم حساب الآخر تلقائياً'}
            </Text>
          </View>

          {/* Actions */}
          <View style={styles.modalActions}>
            <TouchableOpacity style={styles.cancelBtn} onPress={onCancel}>
              <Text style={styles.cancelBtnText}>إلغاء</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.saveBtn} onPress={onSave}>
              <Text style={styles.saveBtnText}>حفظ</Text>
            </TouchableOpacity>
          </View>
          </ScrollView>
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f2f2f7',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  backBtn: {
    padding: 4,
    marginLeft: 8,
  },
  headerTitle: {
    fontFamily: 'NotoNaskhArabic_700Bold',
    fontSize: 20,
    color: '#333333',
    flex: 1,
    textAlign: 'right',
  },
  addBtn: {
    padding: 4,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 16,
  },
  loadingText: {
    fontFamily: 'NotoNaskhArabic_400Regular',
    fontSize: 16,
    color: '#666',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
    gap: 16,
  },
  emptyText: {
    fontFamily: 'NotoNaskhArabic_600SemiBold',
    fontSize: 18,
    color: '#333',
  },
  emptyHint: {
    fontFamily: 'NotoNaskhArabic_400Regular',
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
  },
  content: {
    padding: 16,
  },
  serviceCard: {
    flexDirection: 'row',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e0e0e0',
    padding: 16,
    marginBottom: 12,
    shadowColor: "#000000", shadowOffset: { width: 0, height: 0 }, shadowOpacity: 0.08, shadowRadius: 6, elevation: 2,
  },
  serviceImage: {
    width: 80,
    height: 80,
    borderRadius: 8,
    marginLeft: 12,
  },
  serviceInfo: {
    flex: 1,
  },
  serviceName: {
    fontFamily: 'NotoNaskhArabic_600SemiBold',
    fontSize: 16,
    color: '#333333',
    marginBottom: 4,
  },
  serviceGroup: {
    fontFamily: 'NotoNaskhArabic_400Regular',
    fontSize: 14,
    color: '#666',
    marginBottom: 8,
  },
  serviceDetails: {
    flexDirection: 'row',
    gap: 16,
  },
  serviceDetailPriceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  serviceDetail: {
    fontFamily: 'NotoNaskhArabic_400Regular',
    fontSize: 14,
    color: '#666',
  },
  discountBadge: {
    backgroundColor: '#e8f5e9',
    borderRadius: 6,
    padding: 6,
    marginTop: 8,
  },
  discountText: {
    fontFamily: 'NotoNaskhArabic_500Medium',
    fontSize: 12,
    color: '#2e7d32',
  },
  serviceActions: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'flex-start',
  },
  editBtn: {
    padding: 8,
  },
  deleteBtn: {
    padding: 8,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  modalContent: {
    flex: 1,
    backgroundColor: '#fff',
    width: '100%',
    height: '100%',
  },
  modalBody: {
    padding: 20,
    paddingBottom: 100, // Extra space at bottom for scrolling
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  modalTitle: {
    fontFamily: 'NotoNaskhArabic_700Bold',
    fontSize: 20,
    color: '#333333',
  },
  field: {
    marginBottom: 16,
  },
  row: {
    flexDirection: 'row',
    gap: 12,
  },
  label: {
    fontFamily: 'NotoNaskhArabic_600SemiBold',
    fontSize: 14,
    color: '#333',
    marginBottom: 8,
    textAlign: 'right',
  },
  input: {
    borderWidth: 1,
    borderColor: '#e0e0e0',
    borderRadius: 12,
    padding: 14,
    fontSize: 16,
    fontFamily: 'NotoNaskhArabic_400Regular',
    backgroundColor: '#f9f9f9',
    textAlign: 'left',
  },
  rangeDiscountPreviewBox: {
    justifyContent: 'center',
    minHeight: 50,
  },
  rangeDiscountPreviewText: {
    fontFamily: 'NotoNaskhArabic_600SemiBold',
    fontSize: 16,
    color: '#333333',
    textAlign: 'left',
  },
  hint: {
    fontFamily: 'NotoNaskhArabic_400Regular',
    fontSize: 12,
    color: '#999',
    marginTop: 4,
    textAlign: 'right',
  },
  imageUploadContainer: {
    gap: 12,
  },
  imagePreview: {
    position: 'relative',
    width: '100%',
    height: 200,
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  imagePreviewImage: {
    width: '100%',
    height: '100%',
  },
  imageRemoveBtn: {
    position: 'absolute',
    top: 8,
    left: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    borderRadius: 20,
  },
  imagePlaceholder: {
    width: '100%',
    height: 200,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#e0e0e0',
    borderStyle: 'dashed',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f9f9f9',
  },
  imagePlaceholderText: {
    fontFamily: 'NotoNaskhArabic_400Regular',
    fontSize: 14,
    color: '#999',
    marginTop: 8,
  },
  imageUploadBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: ACCENT,
    borderRadius: 12,
    padding: 14,
    gap: 8,
  },
  imageUploadBtnDisabled: {
    opacity: 0.6,
  },
  imageUploadBtnText: {
    fontFamily: 'NotoNaskhArabic_600SemiBold',
    fontSize: 14,
    color: '#fff',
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
    gap: 8,
  },
  dateButtonText: {
    fontFamily: 'NotoNaskhArabic_400Regular',
    fontSize: 14,
    color: '#333',
    flex: 1,
    textAlign: 'right',
  },
  modalActions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 20,
  },
  cancelBtn: {
    flex: 1,
    backgroundColor: '#f5f5f5',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
  },
  cancelBtnText: {
    fontFamily: 'NotoNaskhArabic_600SemiBold',
    fontSize: 16,
    color: '#666',
  },
  saveBtn: {
    flex: 1,
    backgroundColor: ACCENT,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
  },
  saveBtnText: {
    fontFamily: 'NotoNaskhArabic_600SemiBold',
    fontSize: 16,
    color: '#fff',
  },
  dropdownButton: {
    height: 48,
    borderWidth: 1,
    borderColor: '#e6e6e6',
    borderRadius: 12,
    backgroundColor: '#fff',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
  },
  dropdownValue: {
    fontFamily: 'NotoNaskhArabic_500Medium',
    fontSize: 14,
    color: '#333',
    textAlign: 'right',
  },
  inlineDropdown: {
    marginTop: 8,
    backgroundColor: '#fff',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e6e6e6',
    overflow: 'hidden',
  },
  dropdownOption: {
    height: 48,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  dropdownOptionText: {
    fontFamily: 'NotoNaskhArabic_500Medium',
    fontSize: 14,
    color: '#333',
    textAlign: 'right',
    flex: 1,
  },
  dropdownOptionTextSelected: {
    color: '#333333',
    fontFamily: 'NotoNaskhArabic_600SemiBold',
  },
  dropdownDivider: {
    height: 1,
    backgroundColor: '#f0f0f0',
    marginHorizontal: 16,
  },
  radioCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: '#e0e0e0',
    marginLeft: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#fff',
  },
  radioCircleSelected: {
    backgroundColor: ACCENT,
    borderColor: ACCENT,
  },
});
