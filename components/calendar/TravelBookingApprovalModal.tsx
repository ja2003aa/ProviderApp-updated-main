import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  TextInput,
  ActivityIndicator,
  Alert,
  Linking,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { doc, getDoc } from 'firebase/firestore';
import type { CalendarEvent, Employee } from '../../types/calendar';
import { GlassModal } from '../ui';
import { SarAmount } from '../ui/SarAmount';
import { DesignSystem } from '../../utils/designSystem';
import { SAR_IN_PARENS, SAR_TEXT_SYMBOL } from '../../lib/currency/sar';
import { sanitizeDecimalPriceInput } from '../../lib/arabicDigits';
import { getArabicWeekdayName, getGregorianMonthName } from '../../lib/utils';
import { ClientNameWithAvatarFromEvent } from '../clients/ClientNameWithAvatar';
import { db } from '../../lib/firebase';
import {
  canArtistRespondToTravelRequest,
  formatTravelDeadlineArabic,
  isTravelAwaitingDepositStatus,
  isTravelPendingApprovalStatus,
} from '../../lib/booking/travelBookingPolicy';
import {
  respondToTravelBookingRequest,
  travelBookingCallableErrorMessage,
} from '../../lib/booking/travelBookingApi';
import { useAuth } from '../../context/AuthContext';
import { useSubscriptionAccess } from '../../context/SubscriptionAccessContext';
import { NEW_BOOKING_BLOCKED_MESSAGE } from '../../lib/billing/subscriptionAccess';
import { useChatNotifications } from '../../context/ChatNotificationContext';
import { getEventBookingChatId } from '../../lib/chat/providerBookingChatAccess';
import { CLIENT_HOME_SERVICE_LABEL } from '../../lib/calendar/serviceLocation';

const DETAILS_SURFACE_BG = 'rgba(255,255,255,0.72)';
const DETAILS_SURFACE_BORDER = 'rgba(0, 0, 0, 0.06)';
const DETAILS_MODAL_FROST_OPACITY = 0.34;

const ACTION_NEUTRAL = {
  border: '#E8E8ED',
  actionText: '#3A3A3C',
};

const DEADLINE_ACCENT = '#C62828';

/** نص عربي داخل Modal — تحت forceRTL يظهر لليمين */
const MODAL_TEXT = {
  textAlign: 'left' as const,
};

export type TravelBookingApprovalModalProps = {
  visible: boolean;
  event: CalendarEvent | null;
  employees?: Employee[];
  onClose: () => void;
  onCompleted?: () => void;
  onOpenChat?: (event: CalendarEvent) => void;
  formatEventDate?: (date: Date) => string;
  formatTimeRange?: (start: Date, end: Date) => string;
};

function defaultFormatTime(d: Date) {
  let h = d.getHours();
  const m = d.getMinutes();
  const p = h >= 12 ? 'م' : 'ص';
  h = h % 12 || 12;
  return `${h}:${m.toString().padStart(2, '0')} ${p}`;
}

function defaultFormatEventDate(date: Date) {
  return `${getArabicWeekdayName(date)} ${date.getDate()} ${getGregorianMonthName(date)}`;
}

function defaultFormatTimeRange(start: Date, end: Date) {
  return `${defaultFormatTime(start)} - ${defaultFormatTime(end)}`;
}

function parseMoneyInput(raw: string): number | null {
  const normalized = sanitizeDecimalPriceInput(raw).trim();
  if (!normalized) return null;
  const n = Number(normalized);
  if (!Number.isFinite(n) || n < 0) return null;
  return n;
}

function pickServicesTotal(source: {
  servicesTotal?: number | null;
  grandTotal?: number | null;
  baseTotal?: number | null;
  subtotalServices?: number | null;
  baseUnitPriceSnapshot?: number | null;
  numberOfPeople?: number | null;
  bookingStatus?: string | null;
}): number {
  if (typeof source.servicesTotal === 'number' && Number.isFinite(source.servicesTotal)) {
    return source.servicesTotal;
  }
  if (typeof source.subtotalServices === 'number' && Number.isFinite(source.subtotalServices)) {
    return source.subtotalServices;
  }
  if (typeof source.baseTotal === 'number' && Number.isFinite(source.baseTotal)) {
    return source.baseTotal;
  }
  if (
    typeof source.grandTotal === 'number' &&
    Number.isFinite(source.grandTotal) &&
    isTravelPendingApprovalStatus(source.bookingStatus)
  ) {
    return source.grandTotal;
  }
  if (
    typeof source.baseUnitPriceSnapshot === 'number' &&
    Number.isFinite(source.baseUnitPriceSnapshot)
  ) {
    const qty =
      typeof source.numberOfPeople === 'number' && source.numberOfPeople > 0
        ? source.numberOfPeople
        : 1;
    return source.baseUnitPriceSnapshot * qty;
  }
  return 0;
}

async function openMapsForEvent(event: CalendarEvent) {
  let url: string | null = null;
  if (event.clientCoordinates) {
    const { latitude, longitude } = event.clientCoordinates;
    url = Platform.select({
      ios: `maps:0,0?q=${latitude},${longitude}`,
      default: `https://www.google.com/maps/search/?api=1&query=${latitude},${longitude}`,
    }) as string;
  } else if (event.clientAddress?.trim()) {
    const q = encodeURIComponent(event.clientAddress.trim());
    url = `https://www.google.com/maps/search/?api=1&query=${q}`;
  }
  if (!url) {
    Alert.alert('تنبيه', 'لا يوجد موقع مسجّل لهذا الطلب');
    return;
  }
  try {
    await Linking.openURL(url);
  } catch {
    Alert.alert('خطأ', 'تعذّر فتح الخرائط');
  }
}

function ModalHeader({ title, onClose }: { title: string; onClose: () => void }) {
  return (
    <View style={styles.header}>
      <Text style={styles.title}>{title}</Text>
      <TouchableOpacity
        onPress={onClose}
        style={styles.closeButton}
        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        accessibilityLabel="إغلاق"
      >
        <Ionicons name="close" size={20} color={DesignSystem.colors.textSecondary} />
      </TouchableOpacity>
    </View>
  );
}

function TravelInfoRow({
  icon,
  value,
  isLast,
  numberOfLines = 2,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  value: string;
  isLast?: boolean;
  numberOfLines?: number;
}) {
  return (
    <View style={[styles.infoRow, isLast && styles.infoRowLast]}>
      <View style={styles.infoIconWrap}>
        <Ionicons name={icon} size={16} color={DesignSystem.colors.calendarSecondary} />
      </View>
      <Text style={styles.infoText} numberOfLines={numberOfLines}>
        {value}
      </Text>
    </View>
  );
}

/** Number field — LTR digits so controlled input paints immediately under RTL defaults. */
function MoneyTextInput({
  value,
  onChangeText,
  editable,
  placeholder,
}: {
  value: string;
  onChangeText: (text: string) => void;
  editable: boolean;
  placeholder: string;
}) {
  return (
    <TextInput
      value={value}
      onChangeText={(text) => onChangeText(sanitizeDecimalPriceInput(text))}
      keyboardType="decimal-pad"
      inputMode="decimal"
      autoComplete="off"
      importantForAutofill="no"
      textAlign="right"
      style={styles.input}
      editable={editable}
      placeholder={placeholder}
      placeholderTextColor={DesignSystem.colors.textLight}
    />
  );
}

function resolveEmployeeDisplayName(
  event: CalendarEvent,
  employees: Employee[] = []
): string {
  const employee = employees.find((e) => e.id === event.employeeId);
  const eventWithNames = event as CalendarEvent & {
    employeeName?: string;
    providerName?: string;
  };
  return (
    employee?.name ||
    eventWithNames.employeeName ||
    eventWithNames.providerName ||
    'غير معروفة'
  );
}

export function TravelBookingApprovalModal({
  visible,
  event,
  employees = [],
  onClose,
  onCompleted,
  onOpenChat,
  formatEventDate = defaultFormatEventDate,
  formatTimeRange = defaultFormatTimeRange,
}: TravelBookingApprovalModalProps) {
  const { user } = useAuth();
  const { canCreateNewBookings } = useSubscriptionAccess();
  const { unreadMap } = useChatNotifications();
  const stylistId = user?.stylistId;
  const [travelFeeInput, setTravelFeeInput] = useState('');
  const [depositInput, setDepositInput] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [orderServicesTotal, setOrderServicesTotal] = useState<number | null>(null);
  const initializedForKeyRef = useRef<string | null>(null);

  const eventKey = event ? String(event.bookingDocumentId || event.id || '') : '';
  const orderId = String(event?.orderFirestoreId || '').trim();

  // Init money fields only when the modal opens for a booking (don't reset while typing).
  useEffect(() => {
    if (!visible || !event) {
      if (!visible) initializedForKeyRef.current = null;
      return;
    }
    const key = eventKey;
    if (!key || initializedForKeyRef.current === key) return;
    initializedForKeyRef.current = key;

    const fee =
      typeof event.artistTravelFee === 'number' && event.artistTravelFee > 0
        ? String(event.artistTravelFee)
        : '';
    const deposit =
      typeof event.travelDepositAmount === 'number' && event.travelDepositAmount > 0
        ? String(event.travelDepositAmount)
        : typeof event.depositAmountRequired === 'number' && event.depositAmountRequired > 0
          ? String(event.depositAmountRequired)
          : '';
    setTravelFeeInput(fee);
    setDepositInput(deposit);
    setSubmitting(false);
    setOrderServicesTotal(null);
  }, [visible, event, eventKey]);

  // Load services total from the order doc when booking snapshot lacks it.
  useEffect(() => {
    if (!visible || !orderId) return;
    let cancelled = false;
    (async () => {
      try {
        const snap = await getDoc(doc(db, 'orders', orderId));
        if (cancelled || !snap.exists()) return;
        const data = snap.data() as Record<string, unknown>;
        const total = pickServicesTotal({
          subtotalServices:
            typeof data.subtotalServices === 'number' ? data.subtotalServices : null,
          baseTotal: typeof data.baseTotal === 'number' ? data.baseTotal : null,
          grandTotal: typeof data.grandTotal === 'number' ? data.grandTotal : null,
          servicesTotal: typeof data.servicesTotal === 'number' ? data.servicesTotal : null,
          bookingStatus: event?.bookingStatus,
        });
        if (!cancelled) setOrderServicesTotal(total);
      } catch {
        // Preview stays on booking fields.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [visible, orderId, event?.bookingStatus]);

  const actionable = useMemo(() => {
    if (!event) return false;
    return canArtistRespondToTravelRequest({
      bookingStatus: event.bookingStatus,
      travelApprovalStatus: event.travelApprovalStatus,
      serviceTier: event.serviceTier,
    });
  }, [event]);

  const awaitingDeposit = event ? isTravelAwaitingDepositStatus(event.bookingStatus) : false;

  const servicesTotal = useMemo(() => {
    if (!event) return 0;
    if (orderServicesTotal != null && orderServicesTotal > 0) return orderServicesTotal;
    return pickServicesTotal({
      servicesTotal: event.servicesTotal,
      grandTotal: event.grandTotal,
      baseUnitPriceSnapshot: event.baseUnitPriceSnapshot,
      numberOfPeople: event.numberOfPeople,
      bookingStatus: event.bookingStatus,
    });
  }, [event, orderServicesTotal]);

  const travelFeeParsed = parseMoneyInput(travelFeeInput);
  const depositParsed = parseMoneyInput(depositInput);
  const previewTravelFee = travelFeeParsed ?? 0;
  const previewTotal = servicesTotal + previewTravelFee;

  if (!visible || !event) return null;

  const eventStart = new Date(event.start);
  const eventEnd = new Date(event.end);
  const distanceText =
    typeof event.distanceKm === 'number' && Number.isFinite(event.distanceKm)
      ? `${event.distanceKm.toFixed(event.distanceKm >= 10 ? 0 : 1)} كم`
      : null;
  const locationDisplay = distanceText
    ? `${CLIENT_HOME_SERVICE_LABEL} (${distanceText})`
    : CLIENT_HOME_SERVICE_LABEL;
  const serviceLabel = event.serviceName || event.title || null;
  const employeeDisplayName = resolveEmployeeDisplayName(event, employees);
  const approvalDeadline = formatTravelDeadlineArabic(event.travelApprovalDeadlineAt);
  const depositDeadline = formatTravelDeadlineArabic(event.travelDepositDeadlineAt);
  const chatId = stylistId
    ? getEventBookingChatId(event, stylistId)
    : event.bookingDocumentId || event.id;
  const unreadCount = chatId ? unreadMap[chatId] || 0 : 0;
  const modalTitle = actionable
    ? 'طلب سفر'
    : awaitingDeposit
      ? 'بانتظار دفع العربون'
      : 'طلب سفر';

  const finish = () => {
    onCompleted?.();
    onClose();
  };

  const handleReject = () => {
    if (!orderId) {
      Alert.alert('خطأ', 'معرّف الطلب غير موجود على هذا الحجز');
      return;
    }
    Alert.alert('رفض طلب السفر', 'هل أنتِ متأكدة من رفض هذا الطلب؟ سيُلغى الحجز ويُحرَّر اليوم.', [
      { text: 'إلغاء', style: 'cancel' },
      {
        text: 'رفض',
        style: 'destructive',
        onPress: () => {
          void (async () => {
            try {
              setSubmitting(true);
              await respondToTravelBookingRequest(orderId, 'reject');
              Alert.alert('تم', 'تم رفض طلب السفر.');
              finish();
            } catch (error) {
              Alert.alert('تعذّر الرفض', travelBookingCallableErrorMessage(error));
            } finally {
              setSubmitting(false);
            }
          })();
        },
      },
    ]);
  };

  const handleApprove = () => {
    if (!canCreateNewBookings) {
      Alert.alert('الاشتراك منتهي', NEW_BOOKING_BLOCKED_MESSAGE);
      return;
    }
    if (!orderId) {
      Alert.alert('خطأ', 'معرّف الطلب غير موجود على هذا الحجز');
      return;
    }

    // Read from current input strings at submit time (avoid stale Alert closures).
    const fee = parseMoneyInput(travelFeeInput);
    const deposit = parseMoneyInput(depositInput);
    const total = servicesTotal + (fee ?? 0);

    if (fee == null) {
      Alert.alert('تنبيه', 'أدخلي رسوم السفر (يمكن 0).');
      return;
    }
    if (deposit == null || deposit <= 0) {
      Alert.alert('تنبيه', 'مبلغ العربون إجباري ويجب أن يكون أكبر من صفر.');
      return;
    }
    if (total > 0 && deposit > total) {
      Alert.alert(
        'تنبيه',
        `العربون (${deposit} ${SAR_TEXT_SYMBOL}) أكبر من الإجمالي (${total} ${SAR_TEXT_SYMBOL}).`
      );
      return;
    }

    Alert.alert(
      'تأكيد العرض',
      `الخدمات: ${servicesTotal} ${SAR_TEXT_SYMBOL}\nرسوم السفر: ${fee} ${SAR_TEXT_SYMBOL}\nالإجمالي: ${total} ${SAR_TEXT_SYMBOL}\nالعربون: ${deposit} ${SAR_TEXT_SYMBOL}`,
      [
        { text: 'رجوع', style: 'cancel' },
        {
          text: 'إرسال العرض',
          onPress: () => {
            void (async () => {
              try {
                setSubmitting(true);
                await respondToTravelBookingRequest(orderId, 'approve', {
                  travelFee: fee,
                  depositAmount: deposit,
                });
                Alert.alert('تم إرسال العرض', 'بانتظار دفع العربون من العميلة خلال ساعتين.');
                finish();
              } catch (error) {
                Alert.alert('تعذّرت الموافقة', travelBookingCallableErrorMessage(error));
              } finally {
                setSubmitting(false);
              }
            })();
          },
        },
      ]
    );
  };

  return (
    <GlassModal
      visible={visible}
      onClose={submitting ? () => {} : onClose}
      style={styles.modal}
      contentPadding={14}
      frostOpacity={DETAILS_MODAL_FROST_OPACITY}
    >
      <View style={styles.modalContent}>
        <ModalHeader title={modalTitle} onClose={submitting ? () => {} : onClose} />

        <View style={styles.scrollShell}>
          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="always"
            keyboardDismissMode="on-drag"
            showsVerticalScrollIndicator
            scrollIndicatorInsets={styles.scrollIndicatorInsets}
            indicatorStyle="default"
            persistentScrollbar={Platform.OS === 'android'}
            bounces
          >
        <View style={styles.sectionCard}>
          <ClientNameWithAvatarFromEvent event={event} textStyle={styles.clientName} />

          <TravelInfoRow icon="calendar-outline" value={formatEventDate(eventStart)} />
          <TravelInfoRow icon="time-outline" value={formatTimeRange(eventStart, eventEnd)} />
          <TravelInfoRow icon="person-outline" value={employeeDisplayName} />
          {serviceLabel ? (
            <TravelInfoRow icon="sparkles-outline" value={serviceLabel} />
          ) : null}
          <View style={[styles.infoRow, styles.infoRowLast]}>
            <View style={styles.infoIconWrap}>
              <Ionicons name="location-outline" size={16} color={DesignSystem.colors.calendarSecondary} />
            </View>
            <Text style={styles.infoText} numberOfLines={3}>
              {locationDisplay}
            </Text>
            {actionable ? (
              <View style={styles.locationActionsRow}>
                <TouchableOpacity
                  style={styles.iconAction}
                  onPress={() => void openMapsForEvent(event)}
                  accessibilityLabel="فتح الموقع"
                  activeOpacity={0.7}
                >
                  <Ionicons name="map-outline" size={18} color={ACTION_NEUTRAL.actionText} />
                </TouchableOpacity>
                {onOpenChat ? (
                  <TouchableOpacity
                    style={styles.iconAction}
                    onPress={() => onOpenChat(event)}
                    accessibilityLabel="محادثة العميلة"
                    activeOpacity={0.7}
                  >
                    <Ionicons
                      name="chatbubble-ellipses-outline"
                      size={18}
                      color={ACTION_NEUTRAL.actionText}
                    />
                    {unreadCount > 0 ? (
                      <View style={styles.unreadBadge}>
                        <Text style={styles.unreadBadgeText}>
                          {unreadCount > 9 ? '9+' : unreadCount}
                        </Text>
                      </View>
                    ) : null}
                  </TouchableOpacity>
                ) : null}
              </View>
            ) : null}
          </View>
        </View>

        {actionable ? (
          <>
            <View style={styles.deadlineBanner}>
              <Ionicons name="hourglass-outline" size={18} color={DEADLINE_ACCENT} />
              <Text style={styles.deadlineText}>آخر موعد للرد: {approvalDeadline}</Text>
            </View>

            <View style={styles.sectionCard}>
              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>رسوم السفر {SAR_IN_PARENS}</Text>
                <MoneyTextInput
                  value={travelFeeInput}
                  onChangeText={setTravelFeeInput}
                  editable={!submitting}
                  placeholder=""
                />
                <Text style={styles.fieldHint}>يمكن إدخال 0</Text>
              </View>

              <View style={[styles.fieldGroup, styles.fieldGroupSpaced]}>
                <Text style={styles.fieldLabel}>مبلغ العربون {SAR_IN_PARENS}</Text>
                <MoneyTextInput
                  value={depositInput}
                  onChangeText={setDepositInput}
                  editable={!submitting}
                  placeholder=""
                />
                <Text style={styles.fieldHint}>الحد الأدنى 50</Text>
              </View>
            </View>

            <View style={styles.previewCard}>
              <Text style={styles.previewTitle}>معاينة العرض</Text>
              <View style={styles.previewRow}>
                <Text style={styles.previewLabel}>الخدمات</Text>
                <SarAmount amount={servicesTotal} style={styles.previewValue} />
              </View>
              <View style={styles.previewRow}>
                <Text style={styles.previewLabel}>رسوم السفر</Text>
                <SarAmount amount={previewTravelFee} style={styles.previewValue} />
              </View>
              <View style={[styles.previewRow, styles.previewTotalRow]}>
                <Text style={styles.previewTotalLabel}>الإجمالي</Text>
                <SarAmount amount={previewTotal} style={styles.previewTotalValue} />
              </View>
              <View style={styles.previewRow}>
                <Text style={styles.previewLabel}>العربون المطلوب من العميلة</Text>
                <SarAmount
                  amount={depositParsed != null && depositParsed > 0 ? depositParsed : 0}
                  style={styles.previewValue}
                />
              </View>
            </View>

            <View style={styles.actions}>
              <TouchableOpacity
                style={[styles.btn, styles.approveBtn, submitting && styles.btnDisabled]}
                onPress={handleApprove}
                disabled={submitting}
                activeOpacity={0.85}
              >
                {submitting ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.approveBtnText}>إرسال العرض</Text>
                )}
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.btn, styles.rejectBtn, submitting && styles.btnDisabled]}
                onPress={handleReject}
                disabled={submitting}
                activeOpacity={0.85}
              >
                <Text style={styles.rejectBtnText}>رفض</Text>
              </TouchableOpacity>
            </View>
          </>
        ) : awaitingDeposit ? (
          <View style={styles.awaitingDepositCard}>
            <View style={styles.awaitingRow}>
              <Ionicons name="hourglass-outline" size={22} color="#C4A574" />
              <Text style={styles.awaitingTitle}>بانتظار دفع العربون من العميلة</Text>
            </View>
            <View style={styles.deadlineBanner}>
              <Ionicons name="hourglass-outline" size={18} color={DEADLINE_ACCENT} />
              <Text style={styles.deadlineText}>آخر موعد للدفع: {depositDeadline}</Text>
            </View>
            {typeof event.artistTravelFee === 'number' ||
            typeof event.travelDepositAmount === 'number' ||
            typeof event.depositAmountRequired === 'number' ? (
              <View style={styles.awaitingAmountsBlock}>
                {typeof event.artistTravelFee === 'number' ? (
                  <View style={styles.previewRow}>
                    <Text style={styles.previewLabel}>رسوم السفر</Text>
                    <SarAmount amount={event.artistTravelFee} style={styles.previewValue} />
                  </View>
                ) : null}
                {typeof event.travelDepositAmount === 'number' ||
                typeof event.depositAmountRequired === 'number' ? (
                  <View style={styles.previewRow}>
                    <Text style={styles.previewLabel}>العربون</Text>
                    <SarAmount
                      amount={event.travelDepositAmount ?? event.depositAmountRequired ?? 0}
                      style={styles.previewValue}
                    />
                  </View>
                ) : null}
              </View>
            ) : null}
          </View>
        ) : (
          <View style={styles.sectionCard}>
            <Text style={styles.metaLine}>هذا الطلب لم يعد بانتظار إجراء منكِ.</Text>
          </View>
        )}
          </ScrollView>
        </View>
      </View>
    </GlassModal>
  );
}

const styles = StyleSheet.create({
  modal: {
    width: '88%',
    maxWidth: 360,
  },
  modalContent: {
    flexShrink: 1,
    minHeight: 0,
    gap: 4,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  title: {
    flex: 1,
    fontSize: 17,
    fontFamily: 'NotoNaskhArabic_700Bold',
    color: DesignSystem.colors.textPrimary,
    ...MODAL_TEXT,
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
  scrollShell: {
    flexShrink: 1,
    minHeight: 0,
    maxHeight: 520,
    marginHorizontal: -8,
    paddingHorizontal: 2,
  },
  scroll: {
    flexGrow: 0,
  },
  scrollContent: {
    paddingStart: 8,
    paddingEnd: 16,
    paddingTop: 2,
    paddingBottom: 14,
    gap: 12,
  },
  scrollIndicatorInsets: {
    top: 6,
    bottom: 10,
    left: 0,
    right: 2,
  },
  sectionCard: {
    backgroundColor: DETAILS_SURFACE_BG,
    borderWidth: 1,
    borderColor: DETAILS_SURFACE_BORDER,
    borderRadius: 14,
    paddingHorizontal: 10,
    paddingVertical: 10,
    gap: 0,
    alignItems: 'stretch',
  },
  clientName: {
    fontSize: 16,
    fontFamily: 'NotoNaskhArabic_700Bold',
    color: DesignSystem.colors.textPrimary,
    marginBottom: 8,
    ...MODAL_TEXT,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(0,0,0,0.06)',
    gap: 8,
  },
  infoRowLast: {
    borderBottomWidth: 0,
    paddingBottom: 0,
  },
  infoIconWrap: {
    width: 32,
    height: 32,
    borderRadius: 16,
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
  infoText: {
    flex: 1,
    fontFamily: 'NotoNaskhArabic_500Medium',
    fontSize: 14,
    color: DesignSystem.colors.textPrimary,
    lineHeight: 20,
    ...MODAL_TEXT,
  },
  locationActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexShrink: 0,
  },
  iconAction: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: ACTION_NEUTRAL.border,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 3,
    elevation: 1,
  },
  metaLine: {
    fontSize: 13,
    fontFamily: 'NotoNaskhArabic_400Regular',
    color: DesignSystem.colors.textSecondary,
    lineHeight: 20,
    ...MODAL_TEXT,
  },
  unreadBadge: {
    position: 'absolute',
    top: -4,
    end: -4,
    backgroundColor: '#E53935',
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 4,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  unreadBadgeText: {
    color: '#fff',
    fontSize: 9,
    fontWeight: '700',
  },
  deadlineBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 2,
    paddingVertical: 4,
  },
  deadlineText: {
    flex: 1,
    fontSize: 13,
    fontFamily: 'NotoNaskhArabic_600SemiBold',
    color: DEADLINE_ACCENT,
    lineHeight: 20,
    ...MODAL_TEXT,
  },
  fieldGroup: {
    gap: 0,
  },
  fieldGroupSpaced: {
    marginTop: 12,
  },
  fieldLabel: {
    fontSize: 13,
    fontFamily: 'NotoNaskhArabic_600SemiBold',
    color: DesignSystem.colors.textPrimary,
    ...MODAL_TEXT,
  },
  fieldHint: {
    fontSize: 11,
    fontFamily: 'NotoNaskhArabic_400Regular',
    color: DesignSystem.colors.textSecondary,
    marginTop: 4,
    lineHeight: 16,
    ...MODAL_TEXT,
  },
  input: {
    marginTop: 6,
    borderWidth: 1,
    borderColor: DETAILS_SURFACE_BORDER,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
    fontFamily: DesignSystem.typography.fontFamily.medium,
    color: DesignSystem.colors.textPrimary,
    backgroundColor: 'rgba(255,255,255,0.9)',
    textAlign: 'right',
    // Critical: LTR writing direction so typed digits paint immediately under RTL defaults.
    writingDirection: 'ltr',
  },
  previewCard: {
    backgroundColor: 'rgba(0, 0, 0, 0.04)',
    borderRadius: 14,
    padding: 14,
    gap: 8,
  },
  previewTitle: {
    fontSize: 14,
    fontFamily: 'NotoNaskhArabic_700Bold',
    color: DesignSystem.colors.textPrimary,
    marginBottom: 4,
    ...MODAL_TEXT,
  },
  previewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  previewTotalRow: {
    marginTop: 4,
    paddingTop: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(152,132,180,0.25)',
  },
  previewLabel: {
    flex: 1,
    fontSize: 13,
    fontFamily: 'NotoNaskhArabic_400Regular',
    color: DesignSystem.colors.textSecondary,
    ...MODAL_TEXT,
  },
  previewValue: {
    fontSize: 14,
    fontFamily: 'NotoNaskhArabic_600SemiBold',
    color: DesignSystem.colors.textPrimary,
    ...MODAL_TEXT,
  },
  previewTotalLabel: {
    flex: 1,
    fontSize: 14,
    fontFamily: 'NotoNaskhArabic_700Bold',
    color: DesignSystem.colors.textPrimary,
    ...MODAL_TEXT,
  },
  previewTotalValue: {
    fontSize: 15,
    fontFamily: 'NotoNaskhArabic_700Bold',
    color: DesignSystem.colors.textPrimary,
    ...MODAL_TEXT,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 10,
    marginTop: 4,
  },
  btn: {
    flex: 1,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
  },
  approveBtn: {
    backgroundColor: DesignSystem.colors.primaryLight,
    ...DesignSystem.shadows.purple,
  },
  approveBtnText: {
    color: '#fff',
    fontSize: 15,
    fontFamily: 'NotoNaskhArabic_700Bold',
    textAlign: 'center',
  },
  rejectBtn: {
    backgroundColor: 'rgba(244, 67, 54, 0.1)',
  },
  rejectBtnText: {
    color: '#C62828',
    fontSize: 15,
    fontFamily: 'NotoNaskhArabic_700Bold',
    textAlign: 'center',
  },
  btnDisabled: {
    opacity: 0.6,
  },
  awaitingDepositCard: {
    backgroundColor: DETAILS_SURFACE_BG,
    borderWidth: 1,
    borderColor: DETAILS_SURFACE_BORDER,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 14,
    gap: 12,
    alignItems: 'stretch',
  },
  awaitingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  awaitingTitle: {
    flex: 1,
    fontSize: 15,
    fontFamily: 'NotoNaskhArabic_700Bold',
    color: DesignSystem.colors.textPrimary,
    lineHeight: 24,
    ...MODAL_TEXT,
  },
  awaitingAmountsBlock: {
    gap: 10,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(0,0,0,0.06)',
  },
});
