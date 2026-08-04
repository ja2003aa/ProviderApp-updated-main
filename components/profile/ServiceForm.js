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
exports.ServiceForm = ServiceForm;
const react_1 = __importStar(require("react"));
const react_native_1 = require("react-native");
const vector_icons_1 = require("@expo/vector-icons");
const arabicDigits_1 = require("../../lib/arabicDigits");
const designSystem_1 = require("../../utils/designSystem");
const image_upload_1 = require("../../lib/storage/image-upload");
const datetimepicker_1 = __importDefault(require("@react-native-community/datetimepicker"));
const firebase_service_1 = require("../../lib/services/firebase-service");
const ACCENT = designSystem_1.DesignSystem.colors.primary;
const profile_styles_1 = require("./profile-styles");
const CustomTextInput_1 = require("../../components/ui/CustomTextInput");
// Service Form Component
function ServiceForm({ saveIntent, firestoreDocumentId, service, serviceFull, existingServices, onSave, onCancel, onDelete, }) {
    const [serviceName, setServiceName] = (0, react_1.useState)(service?.name || "");
    const [duration, setDuration] = (0, react_1.useState)(service?.durationMinutes.toString() || "60");
    const [priceType, setPriceType] = (0, react_1.useState)(serviceFull?.priceType || 'fixed');
    const [priceTypeOpen, setPriceTypeOpen] = (0, react_1.useState)(false);
    const [price, setPrice] = (0, react_1.useState)(serviceFull?.price?.toString() || "");
    const [minPrice, setMinPrice] = (0, react_1.useState)(serviceFull?.minPrice?.toString() || "");
    const [maxPrice, setMaxPrice] = (0, react_1.useState)(serviceFull?.maxPrice?.toString() || "");
    const [group, setGroup] = (0, react_1.useState)(serviceFull?.group || "");
    const [description, setDescription] = (0, react_1.useState)(serviceFull?.description || "");
    const [imageUrl, setImageUrl] = (0, react_1.useState)(serviceFull?.image || null);
    const [uploadingImage, setUploadingImage] = (0, react_1.useState)(false);
    const [discountStartDate, setDiscountStartDate] = (0, react_1.useState)(serviceFull?.discountStartDate ? new Date(serviceFull.discountStartDate) : null);
    const [discountEndDate, setDiscountEndDate] = (0, react_1.useState)(serviceFull?.discountEndDate ? new Date(serviceFull.discountEndDate) : null);
    const [showStartDatePicker, setShowStartDatePicker] = (0, react_1.useState)(false);
    const [showEndDatePicker, setShowEndDatePicker] = (0, react_1.useState)(false);
    const [discountPercentage, setDiscountPercentage] = (0, react_1.useState)(serviceFull?.discountPercentage?.toString() || "");
    const [discountedPrice, setDiscountedPrice] = (0, react_1.useState)(serviceFull?.priceType === "range" ? "" : serviceFull?.discountedPrice?.toString() || "");
    const [isCalculatingFromPrice, setIsCalculatingFromPrice] = (0, react_1.useState)(false);
    const [isCalculatingFromPercentage, setIsCalculatingFromPercentage] = (0, react_1.useState)(false);
    const [rangeDiscountPreview, setRangeDiscountPreview] = (0, react_1.useState)("");
    const normalizeArabicDigits = arabicDigits_1.normalizeArabicDigits;
    (0, react_1.useEffect)(() => {
        if (priceType !== "range") {
            setRangeDiscountPreview("");
            return;
        }
        const min = parseFloat(normalizeArabicDigits(minPrice));
        const max = parseFloat(normalizeArabicDigits(maxPrice));
        const pct = parseFloat(discountPercentage);
        if (!Number.isFinite(min) ||
            !Number.isFinite(max) ||
            min <= 0 ||
            max <= 0 ||
            min >= max ||
            !Number.isFinite(pct) ||
            pct < 0 ||
            pct > 100) {
            setRangeDiscountPreview("");
            return;
        }
        const { discountedMin, discountedMax } = (0, firebase_service_1.applyDiscountToRangeBounds)(min, max, pct);
        setRangeDiscountPreview(`${discountedMin} – ${discountedMax}`);
    }, [priceType, minPrice, maxPrice, discountPercentage]);
    const selfId = saveIntent === "update" ? firestoreDocumentId ?? service?.id : undefined;
    const isNameAlreadyUsed = existingServices.some((s) => s.name.toLowerCase().trim() === serviceName.toLowerCase().trim() &&
        s.id !== selfId);
    // Image upload handler
    const handleImageUpload = async () => {
        if (uploadingImage)
            return;
        setUploadingImage(true);
        try {
            const uri = await (0, image_upload_1.pickImage)(true, [1, 1]);
            if (!uri) {
                setUploadingImage(false);
                return;
            }
            const validation = await (0, image_upload_1.validateImageSize)(uri);
            if (!validation.valid) {
                setUploadingImage(false);
                react_native_1.Alert.alert("حجم الصورة كبير جداً", `حجم الصورة ${(0, image_upload_1.formatFileSize)(validation.size)} يتجاوز الحد الأقصى ${(0, image_upload_1.formatFileSize)(validation.maxSize)}`);
                return;
            }
            const downloadURL = await (0, image_upload_1.uploadImage)(uri, 'stylists/service-image');
            setImageUrl(downloadURL);
        }
        catch (error) {
            react_native_1.Alert.alert("خطأ", "فشل رفع الصورة. الرجاء المحاولة مرة أخرى.");
            console.error("Image upload error:", error);
        }
        finally {
            setUploadingImage(false);
        }
    };
    const handleDiscountedPriceChange = (value) => {
        if (priceType === "range")
            return;
        setDiscountedPrice(value);
        const basePrice = parseFloat(normalizeArabicDigits(price));
        const discountedValue = parseFloat(value);
        if (!isCalculatingFromPercentage && basePrice && discountedValue && discountedValue <= basePrice) {
            setIsCalculatingFromPrice(true);
            const calculatedPercentage = (0, firebase_service_1.calculateDiscountPercentage)(basePrice, discountedValue);
            setDiscountPercentage(calculatedPercentage.toFixed(2));
            setTimeout(() => setIsCalculatingFromPrice(false), 100);
        }
        else if (!basePrice || !discountedValue || discountedValue > basePrice) {
            setDiscountPercentage("");
        }
    };
    const handleDiscountPercentageChange = (value) => {
        setDiscountPercentage(value);
        if (priceType === "range") {
            setDiscountedPrice("");
            return;
        }
        const basePrice = parseFloat(normalizeArabicDigits(price));
        const percentageValue = parseFloat(value);
        if (!isCalculatingFromPrice && basePrice && percentageValue >= 0 && percentageValue <= 100) {
            setIsCalculatingFromPercentage(true);
            const calculatedPrice = (0, firebase_service_1.calculateDiscountedPrice)(basePrice, percentageValue);
            setDiscountedPrice(calculatedPrice.toFixed(2));
            setTimeout(() => setIsCalculatingFromPercentage(false), 100);
        }
        else if (!basePrice || !percentageValue || percentageValue < 0 || percentageValue > 100) {
            setDiscountedPrice("");
        }
    };
    const handleSave = async () => {
        // Validate required fields
        if (!serviceName.trim() || !group.trim() || !duration.trim()) {
            react_native_1.Alert.alert("تنبيه", "يرجى ملء جميع الحقول المطلوبة");
            return;
        }
        // Validate price based on priceType
        if (priceType === 'fixed') {
            if (!price.trim()) {
                react_native_1.Alert.alert("تنبيه", "يرجى إدخال السعر");
                return;
            }
            const normalizedPrice = normalizeArabicDigits(price.trim());
            const priceValue = parseInt(normalizedPrice, 10);
            if (isNaN(priceValue) || priceValue <= 0) {
                react_native_1.Alert.alert("تنبيه", "السعر يجب أن يكون رقماً صحيحاً أكبر من صفر");
                return;
            }
        }
        else if (priceType === 'range') {
            if (!minPrice.trim() || !maxPrice.trim()) {
                react_native_1.Alert.alert("تنبيه", "يرجى إدخال السعر الأدنى والأعلى");
                return;
            }
            const normalizedMinPrice = normalizeArabicDigits(minPrice.trim());
            const normalizedMaxPrice = normalizeArabicDigits(maxPrice.trim());
            const minPriceValue = parseInt(normalizedMinPrice, 10);
            const maxPriceValue = parseInt(normalizedMaxPrice, 10);
            if (isNaN(minPriceValue) || minPriceValue <= 0) {
                react_native_1.Alert.alert("تنبيه", "السعر الأدنى يجب أن يكون رقماً صحيحاً أكبر من صفر");
                return;
            }
            if (isNaN(maxPriceValue) || maxPriceValue <= 0) {
                react_native_1.Alert.alert("تنبيه", "السعر الأعلى يجب أن يكون رقماً صحيحاً أكبر من صفر");
                return;
            }
            if (minPriceValue >= maxPriceValue) {
                react_native_1.Alert.alert("تنبيه", "السعر الأدنى يجب أن يكون أقل من السعر الأعلى");
                return;
            }
        }
        const durationNum = parseInt(normalizeArabicDigits(duration), 10);
        if (isNaN(durationNum) || durationNum <= 0) {
            react_native_1.Alert.alert("تنبيه", "المدة يجب أن تكون رقماً صحيحاً أكبر من صفر");
            return;
        }
        // Validate discount dates if provided
        if (discountStartDate && discountEndDate && discountStartDate >= discountEndDate) {
            react_native_1.Alert.alert("تنبيه", "تاريخ بداية الخصم يجب أن يكون قبل تاريخ نهاية الخصم");
            return;
        }
        try {
            const serviceData = {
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
            }
            else if (priceType === 'range') {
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
                        const { discountedMin, discountedMax } = (0, firebase_service_1.applyDiscountToRangeBounds)(minV, maxV, percentageValue);
                        serviceData.discountedMinPrice = discountedMin;
                        serviceData.discountedMaxPrice = discountedMax;
                        serviceData.discountedPrice = null;
                    }
                    else {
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
            }
            else {
                serviceData.discountPercentage = null;
                serviceData.discountedPrice = null;
                serviceData.discountedMinPrice = null;
                serviceData.discountedMaxPrice = null;
            }
            if (saveIntent === "update") {
                const docId = (firestoreDocumentId ?? serviceFull?.id ?? "").trim();
                if (!docId) {
                    react_native_1.Alert.alert("خطأ", "لا يمكن التحديث: معرف المستند غير محدد. أغلقي النافذة وافتحي التعديل مرة أخرى.");
                    return;
                }
                const updated = await (0, firebase_service_1.updateService)(docId, serviceData);
                react_native_1.Alert.alert("نجح", "تم تحديث الخدمة بنجاح");
                onSave({
                    id: updated.id,
                    name: updated.name,
                    durationMinutes: updated.duration,
                });
            }
            else {
                const createdService = await (0, firebase_service_1.createService)(serviceData);
                react_native_1.Alert.alert("نجح", "تم إضافة الخدمة بنجاح");
                onSave({
                    id: createdService.id,
                    name: serviceName.trim(),
                    durationMinutes: durationNum,
                });
            }
            onCancel();
        }
        catch (error) {
            console.error('Error saving service:', error);
            react_native_1.Alert.alert('خطأ', `فشل حفظ الخدمة: ${error.message || 'خطأ غير معروف'}`);
        }
    };
    return (<react_native_1.ScrollView contentContainerStyle={{
            paddingBottom: 40,
            paddingHorizontal: 20,
            maxWidth: 500,
            alignSelf: 'center',
            width: '100%',
        }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
      {/* Image Upload */}
      <react_native_1.View style={profile_styles_1.styles.field}>
        <react_native_1.Text style={profile_styles_1.styles.label}>صورة الخدمة (اختياري)</react_native_1.Text>
        <react_native_1.View style={profile_styles_1.styles.imageUploadContainer}>
          {imageUrl ? (<react_native_1.View style={profile_styles_1.styles.imagePreview}>
              <react_native_1.Image source={{ uri: imageUrl }} style={profile_styles_1.styles.imagePreviewImage}/>
              <react_native_1.TouchableOpacity style={profile_styles_1.styles.imageRemoveBtn} onPress={() => setImageUrl(null)}>
                <vector_icons_1.Ionicons name="close-circle" size={24} color="#e74c3c"/>
              </react_native_1.TouchableOpacity>
            </react_native_1.View>) : (<react_native_1.View style={profile_styles_1.styles.imagePlaceholder}>
              <vector_icons_1.Ionicons name="image-outline" size={40} color="#ccc"/>
              <react_native_1.Text style={profile_styles_1.styles.imagePlaceholderText}>لا توجد صورة</react_native_1.Text>
            </react_native_1.View>)}
          <react_native_1.TouchableOpacity style={[profile_styles_1.styles.imageUploadBtn, uploadingImage && profile_styles_1.styles.imageUploadBtnDisabled]} onPress={handleImageUpload} disabled={uploadingImage}>
            {uploadingImage ? (<react_native_1.ActivityIndicator size="small" color="#fff"/>) : (<>
                <vector_icons_1.Ionicons name="cloud-upload-outline" size={20} color="#fff"/>
                <react_native_1.Text style={profile_styles_1.styles.imageUploadBtnText}>
                  {imageUrl ? 'تغيير الصورة' : 'رفع صورة'}
                </react_native_1.Text>
              </>)}
          </react_native_1.TouchableOpacity>
        </react_native_1.View>
      </react_native_1.View>

      {/* Name */}
      <react_native_1.View style={profile_styles_1.styles.field}>
        <react_native_1.Text style={profile_styles_1.styles.label}>اسم الخدمة *</react_native_1.Text>
        <CustomTextInput_1.CustomTextInput value={serviceName} onChangeText={setServiceName} style={profile_styles_1.styles.input} placeholder="مثال: مكياج العروس" textAlign="left" autoFocus={!service}/>
        {isNameAlreadyUsed && (<react_native_1.Text style={profile_styles_1.styles.errorHint}>هذه الخدمة موجودة بالفعل</react_native_1.Text>)}
      </react_native_1.View>

      {/* Group */}
      <react_native_1.View style={profile_styles_1.styles.field}>
        <react_native_1.Text style={profile_styles_1.styles.label}>المجموعة *</react_native_1.Text>
        <CustomTextInput_1.CustomTextInput value={group} onChangeText={setGroup} style={profile_styles_1.styles.input} placeholder="مثال: مكياج، شعر، أظافر" textAlign="left"/>
      </react_native_1.View>

      {/* Description */}
      <react_native_1.View style={profile_styles_1.styles.field}>
        <react_native_1.Text style={profile_styles_1.styles.label}>الوصف (اختياري)</react_native_1.Text>
        <CustomTextInput_1.CustomTextInput value={description} onChangeText={setDescription} style={[profile_styles_1.styles.input, profile_styles_1.styles.textArea]} placeholder="وصف تفصيلي للخدمة..." textAlign="right" multiline numberOfLines={4}/>
      </react_native_1.View>

      {/* Price Type Selector */}
      <react_native_1.View style={profile_styles_1.styles.field}>
        <react_native_1.Text style={profile_styles_1.styles.label}>نوع السعر *</react_native_1.Text>
        <react_native_1.TouchableOpacity style={profile_styles_1.styles.dropdownButton} onPress={() => setPriceTypeOpen((open) => !open)} activeOpacity={0.8}>
          <react_native_1.Text style={profile_styles_1.styles.dropdownValue}>
            {priceType === 'fixed' ? 'ثابت' : 'نطاق'}
          </react_native_1.Text>
          <vector_icons_1.Ionicons name="chevron-down" size={18} color="#666"/>
        </react_native_1.TouchableOpacity>
        {priceTypeOpen && (<react_native_1.View style={profile_styles_1.styles.inlineDropdown}>
            {[
                { value: 'fixed', label: 'ثابت' },
                { value: 'range', label: 'نطاق' },
            ].map((opt, index) => {
                const isSelected = priceType === opt.value;
                return (<react_native_1.View key={opt.value}>
                  <react_native_1.TouchableOpacity style={profile_styles_1.styles.dropdownOption} onPress={() => {
                        setPriceType(opt.value);
                        // Clear opposite fields when switching
                        if (opt.value === 'fixed') {
                            setMinPrice('');
                            setMaxPrice('');
                        }
                        else {
                            setPrice('');
                        }
                        setPriceTypeOpen(false);
                    }}>
                    <react_native_1.View style={[
                        profile_styles_1.styles.radioCircle,
                        isSelected && profile_styles_1.styles.radioCircleSelected,
                    ]}>
                      {isSelected && (<vector_icons_1.Ionicons name="checkmark" size={14} color="#fff"/>)}
                    </react_native_1.View>
                    <react_native_1.Text style={[
                        profile_styles_1.styles.dropdownOptionText,
                        isSelected && profile_styles_1.styles.dropdownOptionTextSelected,
                    ]}>
                      {opt.label}
                    </react_native_1.Text>
                  </react_native_1.TouchableOpacity>
                  {index < 1 && <react_native_1.View style={profile_styles_1.styles.dropdownDivider}/>}
                </react_native_1.View>);
            })}
          </react_native_1.View>)}
      </react_native_1.View>

      {/* Price Fields - Fixed or Range */}
      {priceType === 'fixed' ? (<react_native_1.View style={profile_styles_1.styles.row}>
          <react_native_1.View style={[profile_styles_1.styles.field, { flex: 1 }]}>
            <react_native_1.Text style={profile_styles_1.styles.label}>السعر (ر.س) *</react_native_1.Text>
            <CustomTextInput_1.CustomTextInput value={price} onChangeText={setPrice} style={profile_styles_1.styles.input} placeholder="200" keyboardType="numeric" textAlign="left"/>
          </react_native_1.View>
          <react_native_1.View style={[profile_styles_1.styles.field, { flex: 1, marginRight: 12 }]}>
            <react_native_1.Text style={profile_styles_1.styles.label}>المدة (دقيقة) *</react_native_1.Text>
            <CustomTextInput_1.CustomTextInput value={duration} onChangeText={(v) => setDuration(normalizeArabicDigits(v))} style={profile_styles_1.styles.input} placeholder="60" keyboardType="numeric" textAlign="left"/>
          </react_native_1.View>
        </react_native_1.View>) : (<>
          <react_native_1.View style={profile_styles_1.styles.row}>
            <react_native_1.View style={[profile_styles_1.styles.field, { flex: 1 }]}>
              <react_native_1.Text style={profile_styles_1.styles.label}>السعر الأدنى (ر.س) *</react_native_1.Text>
              <CustomTextInput_1.CustomTextInput value={minPrice} onChangeText={setMinPrice} style={profile_styles_1.styles.input} placeholder="50" keyboardType="numeric" textAlign="left"/>
            </react_native_1.View>
            <react_native_1.View style={[profile_styles_1.styles.field, { flex: 1, marginRight: 12 }]}>
              <react_native_1.Text style={profile_styles_1.styles.label}>السعر الأعلى (ر.س) *</react_native_1.Text>
              <CustomTextInput_1.CustomTextInput value={maxPrice} onChangeText={setMaxPrice} style={profile_styles_1.styles.input} placeholder="150" keyboardType="numeric" textAlign="left"/>
            </react_native_1.View>
          </react_native_1.View>
          <react_native_1.View style={profile_styles_1.styles.field}>
            <react_native_1.Text style={profile_styles_1.styles.label}>المدة (دقيقة) *</react_native_1.Text>
            <CustomTextInput_1.CustomTextInput value={duration} onChangeText={(v) => setDuration(normalizeArabicDigits(v))} style={profile_styles_1.styles.input} placeholder="60" keyboardType="numeric" textAlign="left"/>
          </react_native_1.View>
        </>)}

      {/* Discount Section */}
      <react_native_1.View style={[profile_styles_1.styles.field, { marginTop: 24 }]}>
        <react_native_1.Text style={profile_styles_1.styles.label}>الخصم (اختياري)</react_native_1.Text>
        <react_native_1.Text style={profile_styles_1.styles.hint}>يمكنك إضافة خصم على الخدمة</react_native_1.Text>

        {/* Discount Dates */}
        <react_native_1.View style={profile_styles_1.styles.row}>
          <react_native_1.View style={[profile_styles_1.styles.field, { flex: 1 }]}>
            <react_native_1.Text style={profile_styles_1.styles.label}>تاريخ البداية</react_native_1.Text>
            <react_native_1.TouchableOpacity style={profile_styles_1.styles.dateButton} onPress={() => setShowStartDatePicker(true)}>
              <vector_icons_1.Ionicons name="calendar-outline" size={20} color={ACCENT}/>
              <react_native_1.Text style={profile_styles_1.styles.dateButtonText}>
                {discountStartDate
            ? discountStartDate.toLocaleDateString('ar-SA-u-nu-latn')
            : 'اختاري التاريخ'}
              </react_native_1.Text>
            </react_native_1.TouchableOpacity>
            {showStartDatePicker && (<datetimepicker_1.default value={discountStartDate || new Date()} mode="date" display="default" onChange={(event, selectedDate) => {
                setShowStartDatePicker(false);
                if (selectedDate) {
                    setDiscountStartDate(selectedDate);
                }
            }}/>)}
          </react_native_1.View>

          <react_native_1.View style={[profile_styles_1.styles.field, { flex: 1, marginRight: 12 }]}>
            <react_native_1.Text style={profile_styles_1.styles.label}>تاريخ النهاية</react_native_1.Text>
            <react_native_1.TouchableOpacity style={profile_styles_1.styles.dateButton} onPress={() => setShowEndDatePicker(true)}>
              <vector_icons_1.Ionicons name="calendar-outline" size={20} color={ACCENT}/>
              <react_native_1.Text style={profile_styles_1.styles.dateButtonText}>
                {discountEndDate
            ? discountEndDate.toLocaleDateString('ar-SA-u-nu-latn')
            : 'اختاري التاريخ'}
              </react_native_1.Text>
            </react_native_1.TouchableOpacity>
            {showEndDatePicker && (<datetimepicker_1.default value={discountEndDate || new Date()} mode="date" display="default" onChange={(event, selectedDate) => {
                setShowEndDatePicker(false);
                if (selectedDate) {
                    setDiscountEndDate(selectedDate);
                }
            }}/>)}
          </react_native_1.View>
        </react_native_1.View>

        <react_native_1.View style={profile_styles_1.styles.row}>
          <react_native_1.View style={[profile_styles_1.styles.field, { flex: 1 }]}>
            <react_native_1.Text style={profile_styles_1.styles.label}>نسبة الخصم (%)</react_native_1.Text>
            <CustomTextInput_1.CustomTextInput value={discountPercentage} onChangeText={handleDiscountPercentageChange} style={profile_styles_1.styles.input} placeholder="10" keyboardType="decimal-pad" textAlign="right" editable={priceType === "fixed" ? !isCalculatingFromPrice : true}/>
            {priceType === "fixed" && isCalculatingFromPrice && (<react_native_1.Text style={profile_styles_1.styles.hint}>جاري الحساب التلقائي...</react_native_1.Text>)}
          </react_native_1.View>

          <react_native_1.View style={[profile_styles_1.styles.field, { flex: 1, marginRight: 12 }]}>
            {priceType === "range" ? (<>
                <react_native_1.Text style={profile_styles_1.styles.label}>النطاق بعد الخصم (ر.س)</react_native_1.Text>
                <react_native_1.View style={[profile_styles_1.styles.input, profile_styles_1.styles.rangeDiscountPreviewBox]}>
                  <react_native_1.Text style={profile_styles_1.styles.rangeDiscountPreviewText} numberOfLines={1}>
                    {rangeDiscountPreview || "—"}
                  </react_native_1.Text>
                </react_native_1.View>
              </>) : (<>
                <react_native_1.Text style={profile_styles_1.styles.label}>السعر بعد الخصم (ر.س)</react_native_1.Text>
                <CustomTextInput_1.CustomTextInput value={discountedPrice} onChangeText={handleDiscountedPriceChange} style={profile_styles_1.styles.input} placeholder="180" keyboardType="decimal-pad" textAlign="right" editable={!isCalculatingFromPercentage}/>
                {isCalculatingFromPercentage && (<react_native_1.Text style={profile_styles_1.styles.hint}>جاري الحساب التلقائي...</react_native_1.Text>)}
              </>)}
          </react_native_1.View>
        </react_native_1.View>
        <react_native_1.Text style={profile_styles_1.styles.hint}>
          {priceType === "range"
            ? "لخدمات النطاق السعري: أدخلي نسبة الخصم فقط — يُطبَّق على الحدّين (مثل 50–150 → 45–135)."
            : "أدخلي نسبة الخصم أو السعر بعد الخصم، وسيتم حساب الآخر تلقائياً"}
        </react_native_1.Text>
      </react_native_1.View>

      <react_native_1.View style={profile_styles_1.styles.modalActions}>
        <react_native_1.TouchableOpacity style={profile_styles_1.styles.modalCancelBtn} onPress={onCancel}>
          <react_native_1.Text style={profile_styles_1.styles.modalCancelBtnText}>إلغاء</react_native_1.Text>
        </react_native_1.TouchableOpacity>
        <react_native_1.TouchableOpacity style={profile_styles_1.styles.modalSaveBtn} onPress={handleSave}>
          <react_native_1.Text style={profile_styles_1.styles.modalSaveBtnText}>حفظ</react_native_1.Text>
        </react_native_1.TouchableOpacity>
      </react_native_1.View>

      {service && onDelete ? (<react_native_1.TouchableOpacity style={profile_styles_1.styles.dangerTextButton} onPress={() => {
                if (onDelete && service) {
                    onDelete(service.id, service.name);
                }
            }}>
          <react_native_1.Text style={profile_styles_1.styles.dangerTextButtonLabel}>حذف هذه الخدمة نهائياً</react_native_1.Text>
        </react_native_1.TouchableOpacity>) : null}
    </react_native_1.ScrollView>);
}
