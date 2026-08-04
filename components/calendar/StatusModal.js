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
Object.defineProperty(exports, "__esModule", { value: true });
exports.StatusModal = void 0;
const react_1 = __importStar(require("react"));
const react_native_1 = require("react-native");
const vector_icons_1 = require("@expo/vector-icons");
const firebase_1 = require("../../lib/calendar/firebase");
const bookingStatusGuards_1 = require("../../lib/calendar/bookingStatusGuards");
const usePermissions_1 = require("../../hooks/usePermissions");
const arabicDigits_1 = require("../../lib/arabicDigits");
const finalPriceGuards_1 = require("../../lib/calendar/finalPriceGuards");
/**
 * مكون مشترك لتغيير حالة الحجز
 * يُستخدم في التقويم والرئيسية
 */
const StatusModal = ({ visible, event, onClose, formatEventDate, formatTimeRange, }) => {
    const { isAdmin } = (0, usePermissions_1.usePermissions)();
    const [finalPriceInput, setFinalPriceInput] = (0, react_1.useState)('');
    const [savingFinalPrice, setSavingFinalPrice] = (0, react_1.useState)(false);
    (0, react_1.useEffect)(() => {
        if (!event) {
            setFinalPriceInput('');
            return;
        }
        const existing = typeof event.finalPrice === 'number' ? String(event.finalPrice) : '';
        setFinalPriceInput(existing);
    }, [event?.bookingDocumentId, event?.finalPrice]);
    if (!event) {
        return (<react_native_1.Modal visible={visible} transparent={true} animationType="slide" onRequestClose={onClose}>
        <react_native_1.TouchableWithoutFeedback onPress={onClose}>
          <react_native_1.View style={styles.overlay}>
            <react_native_1.TouchableWithoutFeedback onPress={(e) => e.stopPropagation()}>
              <react_native_1.View style={styles.content}>
                <react_native_1.View style={styles.header}>
                  <react_native_1.Text style={styles.title}>تغيير الحالة</react_native_1.Text>
                  <react_native_1.TouchableOpacity onPress={onClose}>
                    <vector_icons_1.Ionicons name="close" size={24} color="#666"/>
                  </react_native_1.TouchableOpacity>
                </react_native_1.View>
                <react_native_1.View style={{ padding: 20 }}>
                  <react_native_1.Text style={{ textAlign: 'center', color: '#999', fontFamily: 'NotoNaskhArabic_500Medium' }}>
                    لا يوجد موعد محدد
                  </react_native_1.Text>
                </react_native_1.View>
              </react_native_1.View>
            </react_native_1.TouchableWithoutFeedback>
          </react_native_1.View>
        </react_native_1.TouchableWithoutFeedback>
      </react_native_1.Modal>);
    }
    const currentStatus = event.bookingStatus || 'confirmed';
    if ((0, bookingStatusGuards_1.isBookingStatusChangeLocked)(currentStatus)) {
        return (<react_native_1.Modal visible={visible} transparent={true} animationType="slide" onRequestClose={onClose}>
        <react_native_1.TouchableWithoutFeedback onPress={onClose}>
          <react_native_1.View style={styles.overlay}>
            <react_native_1.TouchableWithoutFeedback onPress={(e) => e.stopPropagation()}>
              <react_native_1.View style={styles.content}>
                <react_native_1.View style={styles.header}>
                  <react_native_1.Text style={styles.title}>حالة الموعد</react_native_1.Text>
                  <react_native_1.TouchableOpacity onPress={onClose}>
                    <vector_icons_1.Ionicons name="close" size={24} color="#666"/>
                  </react_native_1.TouchableOpacity>
                </react_native_1.View>
                <react_native_1.View style={{ padding: 20 }}>
                  <react_native_1.Text style={{
                textAlign: 'center',
                color: '#666',
                fontFamily: 'NotoNaskhArabic_500Medium',
                lineHeight: 22,
            }}>
                    {(0, bookingStatusGuards_1.bookingStatusChangeLockedMessage)(currentStatus)}
                  </react_native_1.Text>
                </react_native_1.View>
              </react_native_1.View>
            </react_native_1.TouchableWithoutFeedback>
          </react_native_1.View>
        </react_native_1.TouchableWithoutFeedback>
      </react_native_1.Modal>);
    }
    const isRangePriceBooking = event.priceTypeSnapshot === 'range';
    const isFinalPriceLocked = (0, finalPriceGuards_1.isArtistFinalPriceLocked)(event.finalPriceStatus, event.finalPrice);
    const isManualBooking = !event.orderFirestoreId &&
        (!!event.bookingDocumentId ? event.id === event.bookingDocumentId : true);
    const now = new Date();
    const appointmentStart = new Date(event.start);
    const appointmentEnd = new Date(event.end);
    const today = new Date(now);
    today.setHours(0, 0, 0, 0);
    const appointmentDay = new Date(appointmentStart);
    appointmentDay.setHours(0, 0, 0, 0);
    const isPastDay = appointmentDay < today;
    const isFutureDay = appointmentDay > today;
    const isToday = !isPastDay && !isFutureDay;
    const isPastTime = appointmentEnd < now;
    const cancelLocked = (0, bookingStatusGuards_1.isBookingCancellationLocked)(currentStatus);
    const availableStatuses = isManualBooking
        ? [
            {
                status: 'completed',
                label: 'مكتمل',
                icon: 'checkmark-done-circle',
                enabled: currentStatus !== 'completed' &&
                    currentStatus !== 'cancelled_by_provider',
                reason: currentStatus === 'cancelled_by_provider'
                    ? 'الحجز ملغي - لا يمكن تحويله إلى مكتمل'
                    : undefined,
            },
        ]
        : [
            {
                status: 'confirmed',
                label: 'مؤكد',
                icon: 'checkmark-circle',
                enabled: isAdmin ? true : (currentStatus !== 'confirmed' && !isPastDay),
                reason: isAdmin ? undefined : (isPastDay ? 'لا يمكن تغيير الحالة - الموعد في يوم سابق' : undefined),
            },
            {
                status: 'in_progress',
                label: 'قيد التنفيذ',
                icon: 'play-circle',
                enabled: isAdmin
                    ? true
                    : (currentStatus !== 'in_progress' &&
                        isToday &&
                        currentStatus !== 'completed' &&
                        currentStatus !== 'cancelled_by_provider'),
                reason: isAdmin
                    ? undefined
                    : (isPastDay
                        ? 'لا يمكن بدء الخدمة - الموعد في يوم سابق'
                        : currentStatus === 'completed'
                            ? 'الخدمة مكتملة بالفعل'
                            : currentStatus === 'cancelled_by_user' || currentStatus === 'cancelled_by_provider'
                                ? 'الحجز ملغي'
                                : undefined),
            },
            {
                status: 'completed',
                label: 'مكتمل',
                icon: 'checkmark-done-circle',
                enabled: isAdmin
                    ? true
                    : (currentStatus !== 'completed' &&
                        currentStatus !== 'cancelled_by_provider'),
                reason: isAdmin
                    ? undefined
                    : (currentStatus === 'cancelled_by_provider'
                        ? 'الحجز ملغي - لا يمكن تحويله إلى مكتمل'
                        : undefined),
            },
            {
                status: 'no_show',
                label: 'لم يحضر',
                icon: 'close-circle',
                enabled: isAdmin
                    ? true
                    : (currentStatus !== 'no_show' &&
                        (isPastDay || isPastTime) &&
                        currentStatus !== 'completed' &&
                        currentStatus !== 'cancelled_by_provider'),
                reason: isAdmin
                    ? undefined
                    : ((!isPastDay && !isPastTime)
                        ? 'لا يمكن تحديد "لم يحضر" قبل انتهاء الموعد'
                        : currentStatus === 'completed'
                            ? 'الخدمة مكتملة'
                            : currentStatus === 'cancelled_by_provider'
                                ? 'الحجز ملغي'
                                : undefined),
            },
        ];
    const handleStatusChange = async (statusOption) => {
        if (!statusOption.enabled) {
            if (statusOption.reason) {
                react_native_1.Alert.alert('غير متاح', statusOption.reason);
            }
            return;
        }
        if ((0, bookingStatusGuards_1.isCancellationBookingStatus)(statusOption.status) && cancelLocked) {
            react_native_1.Alert.alert('غير متاح', bookingStatusGuards_1.BOOKING_CANCEL_FORBIDDEN_MESSAGE);
            return;
        }
        // Confirmation for cancellation
        if (statusOption.status === 'cancelled_by_provider') {
            react_native_1.Alert.alert('تأكيد الإلغاء', 'هل أنت متأكد من إلغاء هذا الحجز؟', [
                { text: 'إلغاء', style: 'cancel' },
                {
                    text: 'تأكيد',
                    style: 'destructive',
                    onPress: async () => {
                        try {
                            const documentId = event.bookingDocumentId;
                            if (!documentId) {
                                console.error('❌ CRITICAL: No bookingDocumentId found for appointment:', event.id);
                                react_native_1.Alert.alert('خطأ', 'لا يمكن تحديث الحالة: معرف الموعد غير موجود');
                                return;
                            }
                            await (0, firebase_1.updateBookingStatus)(documentId, statusOption.status);
                            onClose();
                            react_native_1.Alert.alert('نجح', 'تم تحديث الحالة');
                        }
                        catch (error) {
                            console.error('Error updating status:', error);
                            const message = error instanceof Error && error.message === bookingStatusGuards_1.BOOKING_CANCEL_FORBIDDEN_MESSAGE
                                ? bookingStatusGuards_1.BOOKING_CANCEL_FORBIDDEN_MESSAGE
                                : 'فشل تحديث الحالة';
                            react_native_1.Alert.alert('خطأ', message);
                        }
                    },
                },
            ]);
        }
        else {
            try {
                const documentId = event.bookingDocumentId;
                if (!documentId) {
                    console.error('❌ CRITICAL: No bookingDocumentId found for appointment:', event.id);
                    react_native_1.Alert.alert('خطأ', 'لا يمكن تحديث الحالة: معرف الموعد غير موجود');
                    return;
                }
                await (0, firebase_1.updateBookingStatus)(documentId, statusOption.status);
                onClose();
                react_native_1.Alert.alert('نجح', `تم تحديث الحالة إلى "${statusOption.label}"`);
            }
            catch (error) {
                console.error('Error updating status:', error);
                const message = error instanceof Error && error.message === bookingStatusGuards_1.BOOKING_CANCEL_FORBIDDEN_MESSAGE
                    ? bookingStatusGuards_1.BOOKING_CANCEL_FORBIDDEN_MESSAGE
                    : 'فشل تحديث الحالة';
                react_native_1.Alert.alert('خطأ', message);
            }
        }
    };
    const handleSaveFinalPrice = async () => {
        if (!isRangePriceBooking) {
            react_native_1.Alert.alert('غير متاح', 'السعر النهائي متاح فقط للخدمات بنطاق سعر');
            return;
        }
        if (isFinalPriceLocked) {
            react_native_1.Alert.alert('غير متاح', finalPriceGuards_1.FINAL_PRICE_LOCKED_MESSAGE);
            return;
        }
        const documentId = event.bookingDocumentId;
        if (!documentId) {
            react_native_1.Alert.alert('خطأ', 'لا يمكن تحديث السعر: معرف الموعد غير موجود');
            return;
        }
        const normalized = (0, arabicDigits_1.sanitizeDecimalPriceInput)(finalPriceInput).trim();
        const parsed = Number(normalized);
        if (!Number.isFinite(parsed) || parsed <= 0) {
            react_native_1.Alert.alert('تنبيه', 'يرجى إدخال سعر نهائي صحيح أكبر من صفر');
            return;
        }
        try {
            setSavingFinalPrice(true);
            const result = await (0, firebase_1.updateBookingFinalPrice)(documentId, parsed);
            if (result.orderSyncError) {
                react_native_1.Alert.alert('تم حفظ السعر في الحجز', `تعذّر تحديث وثيقة الطلب (المبلغ المستحق والبنود). غالباً: قواعد Firestore، أو users/{uid}.stylistId لا يساوي orders.providerId.\n\n${result.orderSyncError}`);
            }
            else if (result.orderSynced) {
                react_native_1.Alert.alert('نجح', 'تم تحديث السعر النهائي في الحجز والطلب بنجاح');
            }
            else {
                react_native_1.Alert.alert('تم حفظ السعر في الحجز', 'لا يوجد orderId على الحجز أو لم يُزامَن الطلب — تحقق من الحقل orderId في وثيقة الحجز.');
            }
            onClose();
        }
        catch (error) {
            console.error('Error updating final price:', error);
            const code = error && typeof error === 'object' && 'code' in error
                ? String(error.code)
                : '';
            const message = error && typeof error === 'object' && 'message' in error
                ? String(error.message)
                : String(error);
            const detail = [code, message].filter(Boolean).join(' — ');
            react_native_1.Alert.alert('خطأ', message === finalPriceGuards_1.FINAL_PRICE_LOCKED_MESSAGE
                ? finalPriceGuards_1.FINAL_PRICE_LOCKED_MESSAGE
                : detail
                    ? `فشل حفظ السعر. ليس له علاقة بساعات العمل في التقويم.\n\n${detail}`
                    : 'فشل تحديث السعر النهائي');
        }
        finally {
            setSavingFinalPrice(false);
        }
    };
    return (<react_native_1.Modal visible={visible} transparent={true} animationType="slide" onRequestClose={onClose}>
      <react_native_1.TouchableWithoutFeedback onPress={onClose}>
        <react_native_1.View style={styles.overlay}>
          <react_native_1.TouchableWithoutFeedback onPress={(e) => e.stopPropagation()}>
            <react_native_1.View style={styles.content}>
              <react_native_1.View style={styles.header}>
                <react_native_1.Text style={styles.title}>تغيير الحالة</react_native_1.Text>
                <react_native_1.TouchableOpacity onPress={onClose}>
                  <vector_icons_1.Ionicons name="close" size={24} color="#666"/>
                </react_native_1.TouchableOpacity>
              </react_native_1.View>
              
              <react_native_1.ScrollView style={styles.list} showsVerticalScrollIndicator={true} contentContainerStyle={{ paddingBottom: 20 }}>
                {isRangePriceBooking && (<react_native_1.View style={styles.finalPriceCard}>
                    <react_native_1.Text style={styles.finalPriceTitle}>سعر الخدمة النهائي (خدمة بنطاق سعر)</react_native_1.Text>
                    {isFinalPriceLocked ? (<>
                        <react_native_1.Text style={styles.finalPriceLockedValue}>
                          {typeof event.finalPrice === 'number' && event.finalPrice > 0
                            ? `${event.finalPrice} ر.س`
                            : 'تم تثبيت السعر'}
                        </react_native_1.Text>
                        <react_native_1.Text style={styles.finalPriceLockedHint}>
                          {finalPriceGuards_1.FINAL_PRICE_LOCKED_MESSAGE}
                        </react_native_1.Text>
                      </>) : (<>
                        <react_native_1.Text style={styles.finalPriceHint}>
                          بعد الحفظ يُثبَّت السعر ولا يمكن تعديله لاحقاً.
                        </react_native_1.Text>
                        <react_native_1.TextInput value={finalPriceInput} onChangeText={(text) => setFinalPriceInput((0, arabicDigits_1.sanitizeDecimalPriceInput)(text))} placeholder="120" keyboardType="decimal-pad" inputMode="decimal" autoComplete="off" importantForAutofill="no" style={[styles.finalPriceInput, styles.finalPriceInputLtr]} textAlign="left"/>
                        <react_native_1.TouchableOpacity style={[styles.finalPriceButton, savingFinalPrice && styles.finalPriceButtonDisabled]} onPress={handleSaveFinalPrice} disabled={savingFinalPrice}>
                          {savingFinalPrice ? (<react_native_1.ActivityIndicator size="small" color="#fff"/>) : (<react_native_1.Text style={styles.finalPriceButtonText}>حفظ السعر النهائي</react_native_1.Text>)}
                        </react_native_1.TouchableOpacity>
                      </>)}
                  </react_native_1.View>)}

                {availableStatuses.map((statusOption) => (<react_native_1.TouchableOpacity key={statusOption.status} style={[
                styles.item,
                !statusOption.enabled && styles.itemDisabled,
                currentStatus === statusOption.status && styles.itemActive,
            ]} onPress={() => handleStatusChange(statusOption)} disabled={!statusOption.enabled} activeOpacity={statusOption.enabled ? 0.7 : 1}>
                    <vector_icons_1.Ionicons name={statusOption.icon} size={24} color={statusOption.enabled ? (currentStatus === statusOption.status ? '#9884b4' : '#666') : '#ccc'}/>
                    <react_native_1.Text style={[
                styles.itemText,
                !statusOption.enabled && styles.itemTextDisabled,
                currentStatus === statusOption.status && styles.itemTextActive,
            ]}>
                      {statusOption.label}
                    </react_native_1.Text>
                    {currentStatus === statusOption.status && (<vector_icons_1.Ionicons name="checkmark" size={20} color="#9884b4" style={{ marginRight: 'auto' }}/>)}
                  </react_native_1.TouchableOpacity>))}
              </react_native_1.ScrollView>
            </react_native_1.View>
          </react_native_1.TouchableWithoutFeedback>
        </react_native_1.View>
      </react_native_1.TouchableWithoutFeedback>
    </react_native_1.Modal>);
};
exports.StatusModal = StatusModal;
const styles = react_native_1.StyleSheet.create({
    overlay: {
        flex: 1,
        backgroundColor: 'rgba(0, 0, 0, 0.5)',
        justifyContent: 'flex-end',
    },
    content: {
        backgroundColor: '#fff',
        borderTopLeftRadius: 20,
        borderTopRightRadius: 20,
        maxHeight: '80%',
        paddingBottom: 20,
    },
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        padding: 20,
        borderBottomWidth: 1,
        borderBottomColor: '#f0f0f0',
    },
    title: {
        fontSize: 20,
        fontWeight: '700',
        color: '#333',
        fontFamily: 'NotoNaskhArabic_700Bold',
    },
    list: {
        paddingHorizontal: 20,
    },
    item: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: 16,
        borderRadius: 12,
        marginBottom: 8,
        backgroundColor: '#f8f9fa',
    },
    itemActive: {
        backgroundColor: '#f0e8f5',
        borderWidth: 2,
        borderColor: '#9884b4',
    },
    itemDisabled: {
        opacity: 0.5,
    },
    itemText: {
        fontSize: 16,
        color: '#333',
        marginRight: 12,
        fontFamily: 'NotoNaskhArabic_500Medium',
        flex: 1,
    },
    itemTextActive: {
        color: '#9884b4',
        fontFamily: 'NotoNaskhArabic_600SemiBold',
    },
    itemTextDisabled: {
        color: '#999',
    },
    finalPriceCard: {
        backgroundColor: '#f8f9fa',
        borderRadius: 12,
        padding: 14,
        marginBottom: 14,
        borderWidth: 1,
        borderColor: '#e8e8e8',
    },
    finalPriceTitle: {
        fontSize: 15,
        color: '#333',
        fontFamily: 'NotoNaskhArabic_600SemiBold',
        textAlign: 'right',
    },
    finalPriceHint: {
        marginTop: 4,
        marginBottom: 10,
        fontSize: 12,
        color: '#777',
        fontFamily: 'NotoNaskhArabic_400Regular',
        textAlign: 'right',
    },
    finalPriceLockedValue: {
        marginTop: 8,
        marginBottom: 6,
        fontSize: 20,
        color: '#9884b4',
        fontFamily: 'NotoNaskhArabic_700Bold',
        textAlign: 'right',
        writingDirection: 'ltr',
    },
    finalPriceLockedHint: {
        fontSize: 12,
        color: '#666',
        fontFamily: 'NotoNaskhArabic_500Medium',
        textAlign: 'right',
        lineHeight: 18,
    },
    finalPriceInput: {
        backgroundColor: '#fff',
        borderWidth: 1,
        borderColor: '#ddd',
        borderRadius: 10,
        paddingHorizontal: 12,
        paddingVertical: 10,
        fontSize: 16,
        fontFamily: 'NotoNaskhArabic_500Medium',
        marginBottom: 10,
    },
    finalPriceInputLtr: {
        writingDirection: 'ltr',
        textAlign: 'left',
    },
    finalPriceButton: {
        backgroundColor: '#9884b4',
        borderRadius: 10,
        paddingVertical: 11,
        alignItems: 'center',
        justifyContent: 'center',
    },
    finalPriceButtonDisabled: {
        opacity: 0.7,
    },
    finalPriceButtonText: {
        color: '#fff',
        fontSize: 14,
        fontFamily: 'NotoNaskhArabic_600SemiBold',
    },
});
