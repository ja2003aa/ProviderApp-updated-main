import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  Modal,
  TouchableOpacity,
  TouchableWithoutFeedback,
  ScrollView,
  Alert,
  StyleSheet,
  TextInput,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { CalendarEvent, BookingStatus } from '../../types/calendar';
import { updateBookingStatus, updateBookingFinalPrice } from '../../lib/calendar/firebase';
import {
  BOOKING_CANCEL_FORBIDDEN_MESSAGE,
  bookingStatusChangeLockedMessage,
  isBookingCancellationLocked,
  isBookingStatusChangeLocked,
  isCancellationBookingStatus,
} from '../../lib/calendar/bookingStatusGuards';
import { usePermissions } from '../../hooks/usePermissions';

export type StatusModalProps = {
  visible: boolean;
  event: CalendarEvent | null;
  onClose: () => void;
  formatEventDate: (date: Date) => string;
  formatTimeRange: (start: Date, end: Date) => string;
};

/**
 * مكون مشترك لتغيير حالة الحجز
 * يُستخدم في التقويم والرئيسية
 */
export const StatusModal: React.FC<StatusModalProps> = ({
  visible,
  event,
  onClose,
  formatEventDate,
  formatTimeRange,
}) => {
  const { isAdmin } = usePermissions();
  const [finalPriceInput, setFinalPriceInput] = useState('');
  const [savingFinalPrice, setSavingFinalPrice] = useState(false);

  useEffect(() => {
    if (!event) {
      setFinalPriceInput('');
      return;
    }
    const existing = typeof event.finalPrice === 'number' ? String(event.finalPrice) : '';
    setFinalPriceInput(existing);
  }, [event?.bookingDocumentId, event?.finalPrice]);

  if (!event) {
    return (
      <Modal visible={visible} transparent={true} animationType="slide" onRequestClose={onClose}>
        <TouchableWithoutFeedback onPress={onClose}>
          <View style={styles.overlay}>
            <TouchableWithoutFeedback onPress={(e) => e.stopPropagation()}>
              <View style={styles.content}>
                <View style={styles.header}>
                  <Text style={styles.title}>تغيير الحالة</Text>
                  <TouchableOpacity onPress={onClose}>
                    <Ionicons name="close" size={24} color="#666" />
                  </TouchableOpacity>
                </View>
                <View style={{ padding: 20 }}>
                  <Text style={{ textAlign: 'center', color: '#999', fontFamily: 'NotoNaskhArabic_500Medium' }}>
                    لا يوجد موعد محدد
                  </Text>
                </View>
              </View>
            </TouchableWithoutFeedback>
          </View>
        </TouchableWithoutFeedback>
      </Modal>
    );
  }

  const currentStatus = event.bookingStatus || 'confirmed';

  if (isBookingStatusChangeLocked(currentStatus)) {
    return (
      <Modal visible={visible} transparent={true} animationType="slide" onRequestClose={onClose}>
        <TouchableWithoutFeedback onPress={onClose}>
          <View style={styles.overlay}>
            <TouchableWithoutFeedback onPress={(e) => e.stopPropagation()}>
              <View style={styles.content}>
                <View style={styles.header}>
                  <Text style={styles.title}>حالة الموعد</Text>
                  <TouchableOpacity onPress={onClose}>
                    <Ionicons name="close" size={24} color="#666" />
                  </TouchableOpacity>
                </View>
                <View style={{ padding: 20 }}>
                  <Text
                    style={{
                      textAlign: 'center',
                      color: '#666',
                      fontFamily: 'NotoNaskhArabic_500Medium',
                      lineHeight: 22,
                    }}
                  >
                    {bookingStatusChangeLockedMessage(currentStatus)}
                  </Text>
                </View>
              </View>
            </TouchableWithoutFeedback>
          </View>
        </TouchableWithoutFeedback>
      </Modal>
    );
  }

  const isRangePriceBooking = event.priceTypeSnapshot === 'range';
  const isManualBooking =
    !event.orderFirestoreId &&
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

  const cancelLocked = isBookingCancellationLocked(currentStatus);

  const availableStatuses: { status: BookingStatus; label: string; icon: string; enabled: boolean; reason?: string }[] =
    isManualBooking
      ? [
          {
            status: 'completed',
            label: 'مكتمل',
            icon: 'checkmark-done-circle',
            enabled:
              currentStatus !== 'completed' &&
              currentStatus !== 'cancelled_by_provider',
            reason:
              currentStatus === 'cancelled_by_provider'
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

  const handleStatusChange = async (statusOption: typeof availableStatuses[0]) => {
    if (!statusOption.enabled) {
      if (statusOption.reason) {
        Alert.alert('غير متاح', statusOption.reason);
      }
      return;
    }

    if (isCancellationBookingStatus(statusOption.status) && cancelLocked) {
      Alert.alert('غير متاح', BOOKING_CANCEL_FORBIDDEN_MESSAGE);
      return;
    }

    // Confirmation for cancellation
    if (statusOption.status === 'cancelled_by_provider') {
      Alert.alert(
        'تأكيد الإلغاء',
        'هل أنت متأكد من إلغاء هذا الحجز؟',
        [
          { text: 'إلغاء', style: 'cancel' },
          {
            text: 'تأكيد',
            style: 'destructive',
            onPress: async () => {
              try {
                const documentId = event.bookingDocumentId;
                if (!documentId) {
                  console.error('❌ CRITICAL: No bookingDocumentId found for appointment:', event.id);
                  Alert.alert('خطأ', 'لا يمكن تحديث الحالة: معرف الموعد غير موجود');
                  return;
                }
                await updateBookingStatus(documentId, statusOption.status);
                onClose();
                Alert.alert('نجح', 'تم تحديث الحالة');
              } catch (error) {
                console.error('Error updating status:', error);
                const message =
                  error instanceof Error && error.message === BOOKING_CANCEL_FORBIDDEN_MESSAGE
                    ? BOOKING_CANCEL_FORBIDDEN_MESSAGE
                    : 'فشل تحديث الحالة';
                Alert.alert('خطأ', message);
              }
            },
          },
        ]
      );
    } else {
      try {
        const documentId = event.bookingDocumentId;
        if (!documentId) {
          console.error('❌ CRITICAL: No bookingDocumentId found for appointment:', event.id);
          Alert.alert('خطأ', 'لا يمكن تحديث الحالة: معرف الموعد غير موجود');
          return;
        }
        await updateBookingStatus(documentId, statusOption.status);
        onClose();
        Alert.alert('نجح', `تم تحديث الحالة إلى "${statusOption.label}"`);
      } catch (error) {
        console.error('Error updating status:', error);
        const message =
          error instanceof Error && error.message === BOOKING_CANCEL_FORBIDDEN_MESSAGE
            ? BOOKING_CANCEL_FORBIDDEN_MESSAGE
            : 'فشل تحديث الحالة';
        Alert.alert('خطأ', message);
      }
    }
  };

  const handleSaveFinalPrice = async () => {
    if (!isRangePriceBooking) {
      Alert.alert('غير متاح', 'السعر النهائي متاح فقط للخدمات بنطاق سعر');
      return;
    }

    const documentId = event.bookingDocumentId;
    if (!documentId) {
      Alert.alert('خطأ', 'لا يمكن تحديث السعر: معرف الموعد غير موجود');
      return;
    }

    const normalized = finalPriceInput.replace(',', '.').trim();
    const parsed = Number(normalized);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      Alert.alert('تنبيه', 'يرجى إدخال سعر نهائي صحيح أكبر من صفر');
      return;
    }

    try {
      setSavingFinalPrice(true);
      const result = await updateBookingFinalPrice(documentId, parsed);
      if (result.orderSyncError) {
        Alert.alert(
          'تم حفظ السعر في الحجز',
          `تعذّر تحديث وثيقة الطلب (المبلغ المستحق والبنود). غالباً: قواعد Firestore، أو users/{uid}.stylistId لا يساوي orders.providerId.\n\n${result.orderSyncError}`
        );
      } else if (result.orderSynced) {
        Alert.alert('نجح', 'تم تحديث السعر النهائي في الحجز والطلب بنجاح');
      } else {
        Alert.alert('تم حفظ السعر في الحجز', 'لا يوجد orderId على الحجز أو لم يُزامَن الطلب — تحقق من الحقل orderId في وثيقة الحجز.');
      }
      onClose();
    } catch (error: unknown) {
      console.error('Error updating final price:', error);
      const code =
        error && typeof error === 'object' && 'code' in error
          ? String((error as { code?: string }).code)
          : '';
      const message =
        error && typeof error === 'object' && 'message' in error
          ? String((error as { message?: string }).message)
          : String(error);
      const detail = [code, message].filter(Boolean).join(' — ');
      Alert.alert(
        'خطأ',
        detail
          ? `فشل حفظ السعر. ليس له علاقة بساعات العمل في التقويم.\n\n${detail}`
          : 'فشل تحديث السعر النهائي'
      );
    } finally {
      setSavingFinalPrice(false);
    }
  };

  return (
    <Modal visible={visible} transparent={true} animationType="slide" onRequestClose={onClose}>
      <TouchableWithoutFeedback onPress={onClose}>
        <View style={styles.overlay}>
          <TouchableWithoutFeedback onPress={(e) => e.stopPropagation()}>
            <View style={styles.content}>
              <View style={styles.header}>
                <Text style={styles.title}>تغيير الحالة</Text>
                <TouchableOpacity onPress={onClose}>
                  <Ionicons name="close" size={24} color="#666" />
                </TouchableOpacity>
              </View>
              
              <ScrollView style={styles.list} showsVerticalScrollIndicator={true} contentContainerStyle={{ paddingBottom: 20 }}>
                {isRangePriceBooking && (
                  <View style={styles.finalPriceCard}>
                    <Text style={styles.finalPriceTitle}>سعر الخدمة النهائي (خدمة بنطاق سعر)</Text>
                    <Text style={styles.finalPriceHint}>
                      يتم حفظ السعر النهائي في الحجز بانتظار قرار الإدارة.
                    </Text>
                    <TextInput
                      value={finalPriceInput}
                      onChangeText={setFinalPriceInput}
                      placeholder="مثال: 120"
                      keyboardType="decimal-pad"
                      style={styles.finalPriceInput}
                      textAlign="right"
                    />
                    <TouchableOpacity
                      style={[styles.finalPriceButton, savingFinalPrice && styles.finalPriceButtonDisabled]}
                      onPress={handleSaveFinalPrice}
                      disabled={savingFinalPrice}
                    >
                      {savingFinalPrice ? (
                        <ActivityIndicator size="small" color="#fff" />
                      ) : (
                        <Text style={styles.finalPriceButtonText}>حفظ السعر النهائي</Text>
                      )}
                    </TouchableOpacity>
                  </View>
                )}

                {availableStatuses.map((statusOption) => (
                  <TouchableOpacity
                    key={statusOption.status}
                    style={[
                      styles.item,
                      !statusOption.enabled && styles.itemDisabled,
                      currentStatus === statusOption.status && styles.itemActive,
                    ]}
                    onPress={() => handleStatusChange(statusOption)}
                    disabled={!statusOption.enabled}
                    activeOpacity={statusOption.enabled ? 0.7 : 1}
                  >
                    <Ionicons 
                      name={statusOption.icon as any} 
                      size={24} 
                      color={statusOption.enabled ? (currentStatus === statusOption.status ? '#9884b4' : '#666') : '#ccc'} 
                    />
                    <Text style={[
                      styles.itemText,
                      !statusOption.enabled && styles.itemTextDisabled,
                      currentStatus === statusOption.status && styles.itemTextActive,
                    ]}>
                      {statusOption.label}
                    </Text>
                    {currentStatus === statusOption.status && (
                      <Ionicons name="checkmark" size={20} color="#9884b4" style={{ marginRight: 'auto' }} />
                    )}
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>
          </TouchableWithoutFeedback>
        </View>
      </TouchableWithoutFeedback>
    </Modal>
  );
};

const styles = StyleSheet.create({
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
