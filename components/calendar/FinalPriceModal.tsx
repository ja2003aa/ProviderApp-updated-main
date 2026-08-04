import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Alert,
  StyleSheet,
  TextInput,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { CalendarEvent } from '../../types/calendar';
import { updateBookingFinalPrice } from '../../lib/calendar/firebase';
import { sanitizeDecimalPriceInput } from '../../lib/arabicDigits';
import {
  FINAL_PRICE_LOCKED_MESSAGE,
  isArtistFinalPriceLocked,
} from '../../lib/calendar/finalPriceGuards';
import { GlassModal } from '../ui';
import { SarAmount } from '../ui/SarAmount';
import { DesignSystem } from '../../utils/designSystem';
import { SAR_SYMBOL } from '../../lib/currency/sar';
import { ClientNameWithAvatarFromEvent } from '../clients/ClientNameWithAvatar';

const DETAILS_SURFACE_BG = 'rgba(255,255,255,0.72)';
const DETAILS_SURFACE_BORDER = 'rgba(152,132,180,0.12)';
const DETAILS_MODAL_FROST_OPACITY = 0.34;

export type FinalPriceModalProps = {
  visible: boolean;
  event: CalendarEvent | null;
  onClose: () => void;
  onSaved?: () => void;
  formatEventDate: (date: Date) => string;
  formatTimeRange: (start: Date, end: Date) => string;
};

function ModalHeader({ title, onClose }: { title: string; onClose: () => void }) {
  return (
    <View style={styles.header}>
      <Text style={styles.title}>{title}</Text>
      <TouchableOpacity
        onPress={onClose}
        style={styles.closeButton}
        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
      >
        <Ionicons name="close" size={20} color={DesignSystem.colors.textSecondary} />
      </TouchableOpacity>
    </View>
  );
}

export const FinalPriceModal: React.FC<FinalPriceModalProps> = ({
  visible,
  event,
  onClose,
  onSaved,
  formatEventDate,
  formatTimeRange,
}) => {
  const [finalPriceInput, setFinalPriceInput] = useState('');
  const [savingFinalPrice, setSavingFinalPrice] = useState(false);

  useEffect(() => {
    if (!event) {
      setFinalPriceInput('');
      return;
    }
    const existing = typeof event.finalPrice === 'number' ? String(event.finalPrice) : '';
    setFinalPriceInput(existing);
  }, [event?.bookingDocumentId, event?.finalPrice, visible]);

  if (!visible || !event) {
    return null;
  }

  const eventStart = new Date(event.start);
  const eventEnd = new Date(event.end);
  const summaryTitle = event.clientName || event.serviceName || event.title || 'الموعد';
  const isFinalPriceLocked = isArtistFinalPriceLocked(event.finalPriceStatus, event.finalPrice);

  const finishWithSave = () => {
    if (onSaved) {
      onSaved();
      return;
    }
    onClose();
  };

  const handleSaveFinalPrice = async () => {
    if (isFinalPriceLocked) {
      Alert.alert('غير متاح', FINAL_PRICE_LOCKED_MESSAGE);
      return;
    }

    const documentId = event.bookingDocumentId;
    if (!documentId) {
      Alert.alert('خطأ', 'لا يمكن تحديث السعر: معرف الموعد غير موجود');
      return;
    }

    const normalized = sanitizeDecimalPriceInput(finalPriceInput).trim();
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
        Alert.alert(
          'تم حفظ السعر في الحجز',
          'لا يوجد orderId على الحجز أو لم يُزامَن الطلب — تحققي من الحقل orderId في وثيقة الحجز.'
        );
      }
      finishWithSave();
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
        message === FINAL_PRICE_LOCKED_MESSAGE
          ? FINAL_PRICE_LOCKED_MESSAGE
          : detail
            ? `فشل حفظ السعر. ليس له علاقة بساعات العمل في التقويم.\n\n${detail}`
            : 'فشل تحديث السعر النهائي'
      );
    } finally {
      setSavingFinalPrice(false);
    }
  };

  return (
    <GlassModal
      visible={visible}
      onClose={onClose}
      style={styles.modal}
      contentPadding={14}
      frostOpacity={DETAILS_MODAL_FROST_OPACITY}
    >
      <View style={styles.modalContent}>
        <ModalHeader title="تثبيت السعر النهائي" onClose={onClose} />

        <View style={styles.hero}>
          {event.clientName ? (
            <ClientNameWithAvatarFromEvent
              event={event}
              size={34}
              textStyle={styles.summaryTitle}
              numberOfLines={2}
            />
          ) : (
            <Text style={styles.summaryTitle} numberOfLines={2}>
              {summaryTitle}
            </Text>
          )}
          {event.serviceName ? (
            <Text style={styles.serviceName} numberOfLines={1}>
              {event.serviceName}
            </Text>
          ) : null}
          <View style={styles.summaryMeta}>
            <View style={styles.summaryMetaItem}>
              <View style={styles.summaryMetaIconWrap}>
                <Ionicons name="calendar-outline" size={14} color={DesignSystem.colors.calendarSecondary} />
              </View>
              <Text style={styles.summaryMetaText}>{formatEventDate(eventStart)}</Text>
            </View>
            <View style={styles.summaryMetaItem}>
              <View style={styles.summaryMetaIconWrap}>
                <Ionicons name="time-outline" size={14} color={DesignSystem.colors.calendarSecondary} />
              </View>
              <Text style={styles.summaryMetaText}>{formatTimeRange(eventStart, eventEnd)}</Text>
            </View>
          </View>
        </View>

        <View style={styles.sectionCard}>
          {isFinalPriceLocked ? (
            <View style={styles.finalPriceLocked}>
              {typeof event.finalPrice === 'number' && event.finalPrice > 0 ? (
                <SarAmount
                  amount={event.finalPrice}
                  style={styles.finalPriceLockedValue}
                  symbolStyle={styles.finalPriceLockedValue}
                />
              ) : (
                <Text style={styles.finalPriceLockedValue}>تم تثبيت السعر</Text>
              )}
              <Text style={styles.finalPriceLockedHint}>{FINAL_PRICE_LOCKED_MESSAGE}</Text>
            </View>
          ) : (
            <View style={styles.finalPriceEditable}>
              <Text style={styles.finalPriceHint}>
                بعد الحفظ يُثبَّت السعر ولا يمكن تعديله لاحقاً.
              </Text>
              <View style={styles.priceInputRow}>
                <Text style={styles.priceInputSymbol}>{SAR_SYMBOL}</Text>
                <TextInput
                  value={finalPriceInput}
                  onChangeText={(text) => setFinalPriceInput(sanitizeDecimalPriceInput(text))}
                  placeholder="120"
                  placeholderTextColor={DesignSystem.colors.textLight}
                  keyboardType="decimal-pad"
                  inputMode="decimal"
                  autoComplete="off"
                  importantForAutofill="no"
                  style={styles.finalPriceInput}
                  textAlign="right"
                />
              </View>
              <TouchableOpacity
                style={[styles.primaryButton, savingFinalPrice && styles.primaryButtonDisabled]}
                onPress={handleSaveFinalPrice}
                disabled={savingFinalPrice}
                activeOpacity={0.85}
              >
                {savingFinalPrice ? (
                  <ActivityIndicator size="small" color={DesignSystem.colors.primary} />
                ) : (
                  <Text style={styles.primaryButtonText}>حفظ السعر النهائي</Text>
                )}
              </TouchableOpacity>
            </View>
          )}
        </View>
      </View>
    </GlassModal>
  );
};

const styles = StyleSheet.create({
  modal: {
    width: '88%',
    maxWidth: 360,
  },
  modalContent: {
    flexShrink: 1,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  title: {
    fontSize: 16,
    fontFamily: DesignSystem.typography.fontFamily.bold,
    color: DesignSystem.colors.textPrimary,
    flex: 1,
    textAlign: 'left',
  },
  closeButton: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(0,0,0,0.05)',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 8,
  },
  hero: {
    marginBottom: 12,
    gap: 4,
  },
  summaryTitle: {
    fontFamily: DesignSystem.typography.fontFamily.bold,
    fontSize: 17,
    color: DesignSystem.colors.textPrimary,
    textAlign: 'left',
    lineHeight: 24,
  },
  serviceName: {
    fontFamily: DesignSystem.typography.fontFamily.regular,
    fontSize: 13,
    color: DesignSystem.colors.textSecondary,
    textAlign: 'left',
  },
  summaryMeta: {
    gap: 4,
    marginTop: 4,
  },
  summaryMetaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  summaryMetaIconWrap: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: DesignSystem.colors.calendarHairline,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 3,
    elevation: 1,
  },
  summaryMetaText: {
    fontFamily: DesignSystem.typography.fontFamily.regular,
    fontSize: 12,
    color: DesignSystem.colors.textSecondary,
    textAlign: 'left',
    flexShrink: 1,
  },
  sectionCard: {
    backgroundColor: DETAILS_SURFACE_BG,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: DETAILS_SURFACE_BORDER,
  },
  finalPriceEditable: {
    gap: 8,
  },
  priceInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    direction: 'ltr',
    justifyContent: 'flex-end',
  },
  priceInputSymbol: {
    fontFamily: DesignSystem.typography.fontFamily.medium,
    fontSize: 16,
    color: DesignSystem.colors.textPrimary,
    writingDirection: 'ltr',
  },
  finalPriceLocked: {
    gap: 4,
  },
  finalPriceHint: {
    fontFamily: DesignSystem.typography.fontFamily.regular,
    fontSize: 11,
    color: DesignSystem.colors.textSecondary,
    textAlign: 'left',
    lineHeight: 16,
  },
  finalPriceLockedValue: {
    fontFamily: DesignSystem.typography.fontFamily.bold,
    fontSize: 17,
    color: DesignSystem.colors.primary,
    textAlign: 'right',
    writingDirection: 'ltr',
  },
  finalPriceLockedHint: {
    fontFamily: DesignSystem.typography.fontFamily.regular,
    fontSize: 11,
    color: DesignSystem.colors.textSecondary,
    textAlign: 'left',
    lineHeight: 16,
  },
  finalPriceInput: {
    flex: 1,
    backgroundColor: 'rgba(255,255,255,0.9)',
    borderWidth: 1,
    borderColor: 'rgba(152,132,180,0.2)',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 14,
    fontFamily: DesignSystem.typography.fontFamily.medium,
    color: DesignSystem.colors.textPrimary,
    textAlign: 'right',
    writingDirection: 'ltr',
  },
  primaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: DETAILS_SURFACE_BG,
    borderWidth: 1,
    borderColor: DETAILS_SURFACE_BORDER,
    paddingVertical: 11,
    borderRadius: 12,
  },
  primaryButtonDisabled: {
    opacity: 0.7,
  },
  primaryButtonText: {
    fontFamily: DesignSystem.typography.fontFamily.semiBold,
    fontSize: 14,
    color: DesignSystem.colors.primary,
  },
});