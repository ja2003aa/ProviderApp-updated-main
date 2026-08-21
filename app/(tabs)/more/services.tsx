import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  Alert,
  Modal,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFonts, NotoNaskhArabic_400Regular, NotoNaskhArabic_500Medium, NotoNaskhArabic_600SemiBold, NotoNaskhArabic_700Bold } from '@expo-google-fonts/noto-naskh-arabic';
import { Ionicons } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';
import { useRouter } from 'expo-router';
import { AppHeader, MoreSubpageHeader, ACCOUNT_SETUP_HREF, SarAmount, SarAmountRange } from '../../../components/ui';
import { CustomTextInput } from '../../../components/ui/CustomTextInput';
import { DesignSystem } from '../../../utils/designSystem';
import { goBackOrReplace } from '../../../lib/navigation/goBackOrReplace';
import { useTabScreenBottomPadding } from '../../../hooks/useTabScreenBottomPadding';
import {
  getAllServices,
  createService,
  updateService,
  deleteService,
  calculateDiscountPercentage,
  calculateDiscountedPrice,
  applyDiscountToRangeBounds,
} from '../../../lib/services/firebase-service';
import type { ServiceDocument } from '../../../lib/services/types';
import { formatSar, formatSarRange, SAR_IN_PARENS } from '../../../lib/currency/sar';
import { formatGregorianDate } from '../../../lib/utils';

const ACCENT = DesignSystem.colors.primary;
const CARD_ROW_LTR = { direction: 'ltr' as const };
const TEXT_RTL = { textAlign: 'right' as const, writingDirection: 'rtl' as const };
const DS = DesignSystem.colors;

function ModalSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={[modalStyles.section, CARD_ROW_LTR]}>
      <Text style={modalStyles.sectionTitle}>{title}</Text>
      <View style={[modalStyles.sectionCard, CARD_ROW_LTR]}>{children}</View>
    </View>
  );
}

function FieldLabel({ children }: { children: string }) {
  return (
    <Text style={modalStyles.label} numberOfLines={2}>
      {children}
    </Text>
  );
}

export default function ServicesPage() {
  const tabBottomPadding = useTabScreenBottomPadding();
  const router = useRouter();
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

  // Service form state
  const [name, setName] = useState('');
  const [priceType, setPriceType] = useState<'fixed' | 'range'>('fixed');
  const [price, setPrice] = useState('');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [group, setGroup] = useState('');
  const [duration, setDuration] = useState('');
  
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
    setPrice('');
    setMinPrice('');
    setMaxPrice('');
    setGroup('');
    setDuration('');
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
        image: null,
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
    <SafeAreaView style={styles.container} edges={['left', 'right']}>
      <AppHeader />
      <MoreSubpageHeader
        title="إدارة الخدمات"
        onBack={() => goBackOrReplace(router, ACCOUNT_SETUP_HREF)}
        leftAction={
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
        }
      />

      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={ACCENT} />
          <Text style={styles.loadingText}>جاري التحميل...</Text>
        </View>
      ) : services.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Ionicons name="sparkles-outline" size={64} color="#ccc" />
          <Text style={styles.emptyText}>لا توجد خدمات بعد</Text>
          <Text style={styles.emptyHint}>اضغطي على الزر أعلاه لإضافة خدمة جديدة</Text>
        </View>
      ) : (
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={[styles.content, { paddingBottom: tabBottomPadding }]}
          showsVerticalScrollIndicator={false}
        >
          {services.map((service) => (
            <View key={service.id} style={styles.serviceCard}>
              <View style={[styles.serviceCardInner, CARD_ROW_LTR]}>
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

                <View style={styles.serviceInfo}>
                  <Text style={styles.serviceName}>{service.name}</Text>
                  <Text style={styles.serviceGroup}>{service.group}</Text>
                  <View style={[styles.serviceDetails, CARD_ROW_LTR]}>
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
      <View style={modalStyles.overlay}>
        <KeyboardAvoidingView
          style={modalStyles.sheetWrap}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <SafeAreaView edges={['bottom']} style={[modalStyles.sheet, CARD_ROW_LTR]}>
            <View style={modalStyles.handle} />
            <View style={[modalStyles.header, CARD_ROW_LTR]}>
              <TouchableOpacity onPress={onCancel} style={modalStyles.closeBtn} hitSlop={8}>
                <Ionicons name="close" size={24} color={DS.textSecondary} />
              </TouchableOpacity>
              <Text style={modalStyles.title}>
                {editingService ? 'تعديل الخدمة' : 'إضافة خدمة'}
              </Text>
              <View style={modalStyles.headerSide} />
            </View>
            <ScrollView
              style={[modalStyles.body, CARD_ROW_LTR]}
              contentContainerStyle={[modalStyles.bodyContent, CARD_ROW_LTR]}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >
              <ModalSection title="المعلومات الأساسية">
                <View style={[modalStyles.field, CARD_ROW_LTR]}>
                  <FieldLabel>اسم الخدمة *</FieldLabel>
                  <CustomTextInput
                    value={name}
                    onChangeText={setName}
                    style={modalStyles.input}
                    placeholder="مثال: مكياج العروس"
                    placeholderTextColor={DS.textLight}
                    textAlign="right"
                  />
                </View>

                <View style={[modalStyles.fieldLast, CARD_ROW_LTR]}>
                  <FieldLabel>المجموعة *</FieldLabel>
                  <CustomTextInput
                    value={group}
                    onChangeText={setGroup}
                    style={modalStyles.input}
                    placeholder="مثال: مكياج، شعر، أظافر"
                    placeholderTextColor={DS.textLight}
                    textAlign="right"
                  />
                </View>
              </ModalSection>

              <ModalSection title="التسعير والمدة">
                <View style={[modalStyles.field, CARD_ROW_LTR]}>
                  <FieldLabel>نوع السعر *</FieldLabel>
                  <View style={[modalStyles.pillRow, CARD_ROW_LTR]}>
                    {([
                      { value: 'fixed' as const, label: 'ثابت' },
                      { value: 'range' as const, label: 'نطاق' },
                    ]).map((opt) => {
                      const active = priceType === opt.value;
                      return (
                        <TouchableOpacity
                          key={opt.value}
                          style={[modalStyles.pill, active && modalStyles.pillActive]}
                          onPress={() => {
                            setPriceType(opt.value);
                            if (opt.value === 'fixed') {
                              setMinPrice('');
                              setMaxPrice('');
                            } else {
                              setPrice('');
                            }
                          }}
                          activeOpacity={0.85}
                        >
                          <Text style={[modalStyles.pillText, active && modalStyles.pillTextActive]}>
                            {opt.label}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>

                {priceType === 'fixed' ? (
                  <View style={[modalStyles.row, CARD_ROW_LTR]}>
                    <View style={[modalStyles.halfField, CARD_ROW_LTR]}>
                      <FieldLabel>المدة (دقيقة) *</FieldLabel>
                      <CustomTextInput
                        value={duration}
                        onChangeText={setDuration}
                        style={modalStyles.input}
                        placeholder="60"
                        keyboardType="numeric"
                        placeholderTextColor={DS.textLight}
                        textAlign="right"
                      />
                    </View>
                    <View style={[modalStyles.halfField, CARD_ROW_LTR]}>
                      <FieldLabel>السعر {SAR_IN_PARENS} *</FieldLabel>
                      <CustomTextInput
                        value={price}
                        onChangeText={setPrice}
                        style={modalStyles.input}
                        placeholder="200"
                        keyboardType="decimal-pad"
                        placeholderTextColor={DS.textLight}
                        textAlign="right"
                      />
                    </View>
                  </View>
                ) : (
                  <>
                    <View style={[modalStyles.row, CARD_ROW_LTR]}>
                      <View style={[modalStyles.halfField, CARD_ROW_LTR]}>
                        <FieldLabel>السعر الأعلى {SAR_IN_PARENS} *</FieldLabel>
                        <CustomTextInput
                          value={maxPrice}
                          onChangeText={setMaxPrice}
                          style={modalStyles.input}
                          placeholder="150"
                          keyboardType="decimal-pad"
                          placeholderTextColor={DS.textLight}
                          textAlign="right"
                        />
                      </View>
                      <View style={[modalStyles.halfField, CARD_ROW_LTR]}>
                        <FieldLabel>السعر الأدنى {SAR_IN_PARENS} *</FieldLabel>
                        <CustomTextInput
                          value={minPrice}
                          onChangeText={setMinPrice}
                          style={modalStyles.input}
                          placeholder="50"
                          keyboardType="decimal-pad"
                          placeholderTextColor={DS.textLight}
                          textAlign="right"
                        />
                      </View>
                    </View>
                    <View style={[modalStyles.fieldLast, CARD_ROW_LTR]}>
                      <FieldLabel>المدة (دقيقة) *</FieldLabel>
                      <CustomTextInput
                        value={duration}
                        onChangeText={setDuration}
                        style={modalStyles.input}
                        placeholder="60"
                        keyboardType="numeric"
                        placeholderTextColor={DS.textLight}
                        textAlign="right"
                      />
                    </View>
                  </>
                )}
              </ModalSection>

              <ModalSection title="الخصم (اختياري)">
                <Text style={modalStyles.sectionHint}>يمكنكِ إضافة خصم على الخدمة</Text>

                <View style={[modalStyles.row, CARD_ROW_LTR]}>
                  <View style={[modalStyles.halfField, CARD_ROW_LTR]}>
                    <FieldLabel>تاريخ النهاية</FieldLabel>
                    <TouchableOpacity
                      style={[modalStyles.dateButton, CARD_ROW_LTR]}
                      onPress={() => setShowEndDatePicker(true)}
                    >
                      <Ionicons name="calendar-outline" size={20} color={ACCENT} />
                      <Text style={modalStyles.dateButtonText} numberOfLines={1}>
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
                          if (selectedDate) setDiscountEndDate(selectedDate);
                        }}
                      />
                    )}
                  </View>
                  <View style={[modalStyles.halfField, CARD_ROW_LTR]}>
                    <FieldLabel>تاريخ البداية</FieldLabel>
                    <TouchableOpacity
                      style={[modalStyles.dateButton, CARD_ROW_LTR]}
                      onPress={() => setShowStartDatePicker(true)}
                    >
                      <Ionicons name="calendar-outline" size={20} color={ACCENT} />
                      <Text style={modalStyles.dateButtonText} numberOfLines={1}>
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
                          if (selectedDate) setDiscountStartDate(selectedDate);
                        }}
                      />
                    )}
                  </View>
                </View>

                <View style={[modalStyles.row, CARD_ROW_LTR]}>
                  <View style={[modalStyles.halfField, CARD_ROW_LTR]}>
                    {priceType === 'range' ? (
                      <>
                        <FieldLabel>النطاق بعد الخصم {SAR_IN_PARENS}</FieldLabel>
                        <View style={[modalStyles.input, modalStyles.rangeDiscountPreviewBox]}>
                          <Text style={modalStyles.rangeDiscountPreviewText} numberOfLines={1}>
                            {rangeDiscountPreview || '—'}
                          </Text>
                        </View>
                      </>
                    ) : (
                      <>
                        <FieldLabel>السعر بعد الخصم {SAR_IN_PARENS}</FieldLabel>
                        <CustomTextInput
                          value={discountedPrice}
                          onChangeText={onDiscountedPriceChange}
                          style={modalStyles.input}
                          placeholder="180"
                          keyboardType="decimal-pad"
                          placeholderTextColor={DS.textLight}
                          textAlign="right"
                          editable={!isCalculatingFromPercentage}
                        />
                        {isCalculatingFromPercentage && (
                          <Text style={modalStyles.hint}>جاري الحساب التلقائي...</Text>
                        )}
                      </>
                    )}
                  </View>
                  <View style={[modalStyles.halfField, CARD_ROW_LTR]}>
                    <FieldLabel>نسبة الخصم (%)</FieldLabel>
                    <CustomTextInput
                      value={discountPercentage}
                      onChangeText={onDiscountPercentageChange}
                      style={modalStyles.input}
                      placeholder="10"
                      keyboardType="decimal-pad"
                      placeholderTextColor={DS.textLight}
                      textAlign="right"
                      editable={priceType === 'fixed' ? !isCalculatingFromPrice : true}
                    />
                    {priceType === 'fixed' && isCalculatingFromPrice && (
                      <Text style={modalStyles.hint}>جاري الحساب التلقائي...</Text>
                    )}
                  </View>
                </View>

                <Text style={modalStyles.hint}>
                  {priceType === 'range'
                    ? 'لخدمات النطاق السعري: أدخلي نسبة الخصم فقط — يُطبَّق على الحدّين (مثل 50–150 → 45–135).'
                    : 'أدخلي نسبة الخصم أو السعر بعد الخصم، وسيتم حساب الآخر تلقائياً'}
                </Text>
              </ModalSection>
            </ScrollView>

            <View style={[modalStyles.footer, CARD_ROW_LTR]}>
              <TouchableOpacity style={modalStyles.cancelBtn} onPress={onCancel} activeOpacity={0.85}>
                <Text style={modalStyles.cancelBtnText}>إلغاء</Text>
              </TouchableOpacity>
              <TouchableOpacity style={modalStyles.saveBtn} onPress={onSave} activeOpacity={0.85}>
                <Text style={modalStyles.saveBtnText}>حفظ الخدمة</Text>
              </TouchableOpacity>
            </View>
          </SafeAreaView>
        </KeyboardAvoidingView>
      </View>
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
    width: '100%',
    alignSelf: 'center',
  },
  scroll: {
    flex: 1,
    width: '100%',
  },
  serviceCard: {
    width: '100%',
    alignSelf: 'center',
    borderRadius: 12,
    backgroundColor: '#ffffff',
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 4,
  },
  serviceCardInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    width: '100%',
  },
  serviceInfo: {
    flex: 1,
    minWidth: 0,
    alignItems: 'flex-end',
  },
  serviceName: {
    fontFamily: 'NotoNaskhArabic_600SemiBold',
    fontSize: 16,
    color: '#333333',
    marginBottom: 4,
    ...TEXT_RTL,
    width: '100%',
  },
  serviceGroup: {
    fontFamily: 'NotoNaskhArabic_400Regular',
    fontSize: 14,
    color: '#666',
    marginBottom: 8,
    ...TEXT_RTL,
    width: '100%',
  },
  serviceDetails: {
    flexDirection: 'row',
    gap: 16,
    justifyContent: 'flex-end',
    flexWrap: 'wrap',
    width: '100%',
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
    ...TEXT_RTL,
  },
  discountBadge: {
    backgroundColor: '#e8f5e9',
    borderRadius: 6,
    padding: 6,
    marginTop: 8,
    alignSelf: 'stretch',
  },
  discountText: {
    fontFamily: 'NotoNaskhArabic_500Medium',
    fontSize: 12,
    color: '#2e7d32',
    ...TEXT_RTL,
    width: '100%',
  },
  serviceActions: {
    flexDirection: 'column',
    gap: 8,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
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

const modalStyles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
    justifyContent: 'flex-end',
  },
  sheetWrap: {
    width: '100%',
    maxHeight: '92%',
  },
  sheet: {
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '100%',
    direction: 'ltr',
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: DS.borderMedium,
    alignSelf: 'center',
    marginTop: 10,
    marginBottom: 4,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: DS.borderLight,
    direction: 'ltr',
  },
  closeBtn: {
    width: 40,
    alignItems: 'flex-start',
  },
  headerSide: {
    width: 40,
  },
  title: {
    flex: 1,
    fontFamily: 'NotoNaskhArabic_700Bold',
    fontSize: 18,
    color: DS.textPrimary,
    textAlign: 'right',
    writingDirection: 'rtl',
  },
  body: {
    flexGrow: 0,
    flexShrink: 1,
    direction: 'ltr',
  },
  bodyContent: {
    padding: 16,
    paddingBottom: 8,
    width: '100%',
    direction: 'ltr',
  },
  section: {
    marginBottom: 20,
    width: '100%',
    direction: 'ltr',
  },
  sectionTitle: {
    fontFamily: 'NotoNaskhArabic_600SemiBold',
    fontSize: 15,
    color: DS.textPrimary,
    marginBottom: 10,
    width: '100%',
    textAlign: 'right',
    writingDirection: 'rtl',
  },
  sectionHint: {
    fontFamily: 'NotoNaskhArabic_400Regular',
    fontSize: 13,
    color: DS.textSecondary,
    marginBottom: 14,
    width: '100%',
    textAlign: 'right',
    writingDirection: 'rtl',
  },
  sectionCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: DS.borderLight,
    width: '100%',
    direction: 'ltr',
  },
  field: {
    marginBottom: 14,
    width: '100%',
    direction: 'ltr',
  },
  fieldLast: {
    marginBottom: 0,
    width: '100%',
    direction: 'ltr',
  },
  label: {
    fontFamily: 'NotoNaskhArabic_600SemiBold',
    fontSize: 13,
    color: DS.textSecondary,
    marginBottom: 8,
    width: '100%',
    textAlign: 'right',
    writingDirection: 'rtl',
  },
  hint: {
    fontFamily: 'NotoNaskhArabic_400Regular',
    fontSize: 12,
    color: DS.textTertiary,
    marginTop: 6,
    width: '100%',
    textAlign: 'right',
    writingDirection: 'rtl',
  },
  input: {
    borderWidth: 1,
    borderColor: DS.borderMedium,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: Platform.OS === 'ios' ? 14 : 12,
    fontSize: 16,
    fontFamily: 'NotoNaskhArabic_400Regular',
    backgroundColor: '#fafafa',
    color: DS.textPrimary,
    width: '100%',
    textAlign: 'right',
    writingDirection: 'rtl',
  },
  row: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 14,
    width: '100%',
    direction: 'ltr',
  },
  halfField: {
    flex: 1,
    minWidth: 0,
    direction: 'ltr',
  },
  pillRow: {
    flexDirection: 'row',
    gap: 10,
    width: '100%',
    direction: 'ltr',
  },
  pill: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: DS.borderMedium,
    backgroundColor: '#fafafa',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillActive: {
    borderColor: ACCENT,
    backgroundColor: DS.primaryLighter,
  },
  pillText: {
    fontFamily: 'NotoNaskhArabic_500Medium',
    fontSize: 14,
    color: DS.textSecondary,
    textAlign: 'center',
    writingDirection: 'rtl',
  },
  pillTextActive: {
    color: ACCENT,
    fontFamily: 'NotoNaskhArabic_600SemiBold',
  },
  dateButton: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: DS.borderMedium,
    borderRadius: 12,
    padding: 14,
    backgroundColor: '#fafafa',
    gap: 8,
    width: '100%',
    direction: 'ltr',
  },
  dateButtonText: {
    fontFamily: 'NotoNaskhArabic_400Regular',
    fontSize: 14,
    color: DS.textPrimary,
    flex: 1,
    textAlign: 'right',
    writingDirection: 'rtl',
  },
  rangeDiscountPreviewBox: {
    justifyContent: 'center',
    minHeight: 50,
    width: '100%',
  },
  rangeDiscountPreviewText: {
    fontFamily: 'NotoNaskhArabic_600SemiBold',
    fontSize: 16,
    color: DS.textPrimary,
    width: '100%',
    textAlign: 'right',
    writingDirection: 'rtl',
  },
  footer: {
    flexDirection: 'row',
    gap: 12,
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: Platform.OS === 'ios' ? 8 : 16,
    borderTopWidth: 1,
    borderTopColor: DS.borderLight,
    backgroundColor: '#ffffff',
    direction: 'ltr',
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
    color: DS.textSecondary,
    textAlign: 'center',
    writingDirection: 'rtl',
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
    textAlign: 'center',
    writingDirection: 'rtl',
  },
});
