import React, { useEffect, useState, useMemo, useRef } from "react";
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  FlatList,
  ActivityIndicator,
  Modal,
  TextInput,
  Alert,
  Pressable,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { useFonts, NotoNaskhArabic_400Regular, NotoNaskhArabic_500Medium, NotoNaskhArabic_600SemiBold, NotoNaskhArabic_700Bold } from "@expo-google-fonts/noto-naskh-arabic";
import { Calendar, LocaleConfig } from "react-native-calendars";
import { Ionicons } from "@expo/vector-icons";
import { Dimensions } from "react-native";
import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import { SimpleBarChart } from "../../components/home/SimpleBarChart";
import { AnimatedSegmentToggle } from "../../components/ui/AnimatedSegmentToggle";
import { ClientNameWithAvatar } from "../../components/clients/ClientNameWithAvatar";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTabScreenBottomPadding } from "../../hooks/useTabScreenBottomPadding";
import { Picker } from "@react-native-picker/picker";
import DateTimePicker from "@react-native-community/datetimepicker";
import {
  salesFirebaseApi as salesApi,
  summarizeSalesList,
  dailyTotalsFromSalesList,
  subscribeOrderPaymentsForOrder,
  type OrderPaymentLedgerEntry,
} from "../../lib/sales/firebase";
import { clientsFirebaseApi } from "../../lib/clients/firebase-clients-api";
import { providerFirebaseApi as providerApi } from "../../lib/provider/firebase-provider-api";
import type { Sale, SalesPeriod, SalesSummary, SaleItem, PaymentMethod, OrderPriceRollupStatus } from "../../lib/sales/types";
import { OrderItemFinalPriceStatus } from "../../lib/constants/orderItemFinalPrice";
import { useLocalSearchParams } from "expo-router";
import { copyTextToClipboard } from "../../lib/copyToClipboard";
import type { ClientProfile } from "../../lib/clients/types";
import { normalizeArabicDigits } from "../../lib/arabicDigits";
import moment from "moment-hijri";
import { useAuth } from "../../context/AuthContext";
import { usePermissions } from "../../hooks/usePermissions";
import { AppHeader } from "../../components/ui";
import { SarAmount } from "../../components/ui/SarAmount";
import { DesignSystem } from "../../utils/designSystem";
import { OrderSettlementModal } from "../../components/sales/OrderSettlementModal";
import {
  canConfirmRemainingCashForSale,
  getSettlementButtonState,
  hasPendingCustomerSettlement,
} from "../../lib/sales/settlementHelpers";
import { formatSar, formatSarLtr } from "../../lib/currency/sar";
import {
  OFF_APP_PAYMENT_LABEL_AR,
  ledgerGatewayLabelAr,
  ledgerPaymentTypeLabelAr,
  ledgerStatusLabelAr,
  paymentMethodLabelAr,
  remainingPaymentMethodLabelAr,
} from "../../lib/sales/paymentLabels";

const ACCENT = DesignSystem.colors.primary;
const DS = DesignSystem.colors;
const NEUTRAL_BG = "#f3f3f8";
const NEUTRAL_BORDER = "#e5e5ef";
const NEUTRAL_ICON = "#666666";
const SUBTLE_FILL = NEUTRAL_BG;
const SUBTLE_BORDER = NEUTRAL_BORDER;
const CHIP_IDLE_BG = "#f3f3f8";
const CHIP_IDLE_BORDER = "#e5e5ef";
/** غلاف ثابت يمنع ميل التقويم تحت forceRTL؛ الصفوف نفسها RTL عبر row-reverse */
const CALENDAR_LTR = { direction: "ltr" as const };

LocaleConfig.locales.ar = {
  monthNames: [
    "يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو",
    "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر",
  ],
  monthNamesShort: [
    "ينا", "فبر", "مارس", "أبر", "مايو", "يون",
    "يول", "أغس", "سبتم", "أكت", "نوف", "ديس",
  ],
  dayNames: ["الأحد", "الإثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"],
  dayNamesShort: ["أحد", "إثن", "ثلث", "أرب", "خمس", "جمع", "سبت"],
  today: "اليوم",
};
LocaleConfig.defaultLocale = "ar";
/** ظل وحدود بطاقات — قيم ثابتة داخل StyleSheet لتفادي أخطاء المراجع عند التحميل */
const SALES_SCREEN_BG = "#f2f2f7";
type SalesFilterPeriod = "today" | "thisWeek" | "thisMonth";
const SALES_PERIOD_OPTIONS: { value: SalesFilterPeriod; label: string }[] = [
  { value: "thisMonth", label: "هذا الشهر" },
  { value: "thisWeek", label: "هذا الأسبوع" },
  { value: "today", label: "اليوم" },
];
const SALES_CARD_BORDER = "#f5f5f5";
const SALES_CARD_SHADOW = {
  shadowColor: "#000000", shadowOffset: { width: 0, height: 0 }, shadowOpacity: 0.08, shadowRadius: 6, elevation: 2,
} as const;

const formatCurrency = (amount: number): string => formatSar(amount);

/** YYYY-MM-DD in device local calendar — avoids UTC shift from toISOString(). */
const localDateYmd = (date: Date): string => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

// Helper to format date - uses date directly from database without conversion
// Displays in Gregorian format as stored in database
const formatDate = (dateString: string): string => {
  // If dateString is already in YYYY-MM-DD format, use it directly
  if (/^\d{4}-\d{2}-\d{2}$/.test(dateString)) {
    // Parse YYYY-MM-DD as local date to avoid UTC conversion
    const [year, month, day] = dateString.split('-').map(Number);
    const date = new Date(year, month - 1, day);
    
    // Format using Gregorian calendar (as stored in database)
    const monthNames = [
      "يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو",
      "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"
    ];
    
    return `${day} ${monthNames[month - 1]} ${year}`;
  } else {
    // For other formats, use standard parsing
    const date = new Date(dateString);
    const monthNames = [
      "يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو",
      "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"
    ];
    return `${date.getDate()} ${monthNames[date.getMonth()]} ${date.getFullYear()}`;
  }
};

// Helper to format time
const formatTime = (dateString: string): string => {
  const date = new Date(dateString);
  const hours = date.getHours();
  const minutes = date.getMinutes();
  const period = hours >= 12 ? "م" : "ص";
  const displayHours = hours === 0 ? 12 : hours > 12 ? hours - 12 : hours;
  return `${displayHours}:${minutes.toString().padStart(2, "0")} ${period}`;
};

/** Appointment clock from booking (e.g. "10:00 AM" → "10:00 ص") */
const formatAppointmentTime = (time: string | null | undefined): string => {
  if (!time) return "";
  const raw = time.trim();
  const m12 = raw.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (m12) {
    const h = Number(m12[1]);
    const min = m12[2];
    const ap = m12[3].toUpperCase() === "PM" ? "م" : "ص";
    const displayH = h === 0 ? 12 : h > 12 ? h - 12 : h;
    return `${displayH}:${min} ${ap}`;
  }
  if (/ص|م/.test(raw)) return raw;
  const m24 = raw.match(/^(\d{1,2}):(\d{2})/);
  if (m24) {
    const h = Number(m24[1]);
    const min = m24[2];
    const ap = h >= 12 ? "م" : "ص";
    const displayH = h % 12 === 0 ? 12 : h % 12;
    return `${displayH}:${min} ${ap}`;
  }
  return raw;
};

/** Duplicate services collapse to count prefix: 2 مكياج سهرة */
function serviceLineDisplayName(item: SaleItem): string {
  return item.name.trim() || "خدمة";
}

async function copyBookingIdToClipboard(bookingId: string): Promise<void> {
  await copyTextToClipboard(bookingId);
}

// Helper to get payment method label
const getPaymentMethodLabel = (method: string): string => paymentMethodLabelAr(method);

// Helper to get status label
const getStatusLabel = (status: string): string => {
  switch (status) {
    case "paid":
      return "مدفوع";
    case "pending":
      return "معلق";
    case "refunded":
      return "مسترجع";
    case "no_show":
      return "لم تحضر";
    default:
      return "—";
  }
};

function getSalesPeriodLabel(
  period: SalesPeriod,
  customDateRange: { start: string; end: string } | null
): string {
  if (period === "custom" && customDateRange) {
    return `من ${formatDate(customDateRange.start)} إلى ${formatDate(customDateRange.end)}`;
  }
  if (period === "today") return "اليوم";
  if (period === "thisWeek") return "هذا الأسبوع";
  if (period === "thisMonth") return "هذا الشهر";
  return "جميع المبيعات";
}

async function printSalesLog(salesToPrint: Sale[], dateInfo: string) {
  if (salesToPrint.length === 0) {
    Alert.alert("لا توجد مبيعات", "لا توجد مبيعات في هذه الفترة للطباعة");
    return;
  }

  const totalSales = salesToPrint.reduce((sum, s) => sum + s.total, 0);
  const totalPaid = salesToPrint.reduce((sum, s) => sum + (s.paidAmount ?? 0), 0);
  const totalOutstanding = salesToPrint.reduce(
    (sum, s) => sum + (s.outstandingTotal ?? 0),
    0
  );

  const html = `
    <html dir="rtl">
      <head>
        <meta charset="utf-8" />
        <style>
          body { font-family: sans-serif; padding: 20px; color: #333; }
          h1 { color: #6b5a84; text-align: center; margin-bottom: 20px; }
          .header-info { display: flex; flex-wrap: wrap; gap: 12px; justify-content: space-between; margin-bottom: 10px; color: #666; font-size: 14px; }
          .header-date { text-align: center; color: #333; font-size: 16px; font-weight: bold; margin-bottom: 20px; }
          .order-block { border: 1px solid #ddd; border-radius: 8px; margin-bottom: 16px; overflow: hidden; page-break-inside: avoid; }
          .order-head { display: flex; justify-content: space-between; gap: 12px; padding: 12px 14px; background: #f5f3f8; border-bottom: 1px solid #e5e5ef; }
          .order-head-main { display: flex; flex-direction: column; gap: 4px; }
          .order-head-meta { color: #666; font-size: 13px; }
          .order-head-amounts { display: flex; flex-direction: column; gap: 4px; font-size: 13px; text-align: left; }
          table { width: 100%; border-collapse: collapse; }
          th, td { border: 1px solid #e8e8ee; padding: 8px 10px; text-align: right; font-size: 13px; }
          th { background-color: #fafafa; color: #6b5a84; font-weight: bold; }
          .meta-table th { width: 18%; white-space: nowrap; }
          .items-table { margin-top: 0; }
        </style>
      </head>
      <body>
        <h1>سجل المبيعات</h1>
        <div class="header-date">
          الفترة: ${escapePrintHtml(dateInfo)}
        </div>
        <div class="header-info">
          <span>تاريخ الطباعة: ${new Date().toLocaleDateString("ar-SA-u-nu-latn")}</span>
          <span>عدد العمليات: ${salesToPrint.length}</span>
          <span>إجمالي المبيعات: ${formatSarLtr(totalSales)}</span>
          <span>إجمالي المدفوع: ${formatSarLtr(totalPaid)}</span>
          <span>إجمالي المتبقي: ${formatSarLtr(totalOutstanding)}</span>
        </div>
        ${salesToPrint.map((sale) => buildSalePrintBlock(sale)).join("")}
      </body>
    </html>
  `;

  const { uri } = await Print.printToFileAsync({ html });
  if (Platform.OS === "ios") {
    await Sharing.shareAsync(uri, { UTI: ".pdf", mimeType: "application/pdf" });
  } else {
    await Print.printAsync({ uri });
  }
}

/** Uses order amounts — deposit+cash flow never shows “مدفوع بالكامل” until cash is confirmed */
function paymentStatusSuffix(sale: Sale): string {
  const total = sale.total ?? 0;
  const o = sale.outstandingTotal ?? 0;
  const paid = sale.paidAmount ?? 0;
  const ps = sale.orderPaymentStatus?.toLowerCase();

  const cashRemainderNotDone =
    sale.orderPaymentPlanType === "deposit_then_remaining" &&
    sale.orderRemainingSettlementMethod?.toLowerCase() === "cash" &&
    sale.remainingCashConfirmationStatus !== "received";

  if (cashRemainderNotDone && o > 0.005) {
    if (paid > 0.005 && o < total - 0.005) {
      return "مدفوع جزئياً (العربون فقط)";
    }
    return "بانتظار تأكيد الدفع خارج التطبيق";
  }

  if (o > 0.005) {
    if (paid > 0.005 && o < total - 0.005) {
      return "مدفوع جزئياً";
    }
    return "بانتظار الدفع";
  }
  if (ps === "partially_paid") {
    return "مدفوع جزئياً";
  }
  return getStatusLabel(sale.status);
}

type PaymentBadgeKind = "paid_green" | "partial" | "due" | "neutral";

function paymentBadgeKind(sale: Sale): PaymentBadgeKind {
  const total = sale.total ?? 0;
  const o = sale.outstandingTotal ?? 0;
  const paid = sale.paidAmount ?? 0;
  const ps = sale.orderPaymentStatus?.toLowerCase();

  const cashRemainderNotDone =
    sale.orderPaymentPlanType === "deposit_then_remaining" &&
    sale.orderRemainingSettlementMethod?.toLowerCase() === "cash" &&
    sale.remainingCashConfirmationStatus !== "received";

  if (cashRemainderNotDone && o > 0.005) {
    if (paid > 0.005 && o < total - 0.005) {
      return "partial";
    }
    return "due";
  }

  if (o > 0.005) {
    if (paid > 0.005 && o < total - 0.005) {
      return "partial";
    }
    return "due";
  }
  if (ps === "partially_paid") {
    return "partial";
  }
  if (ps === "paid" || (sale.status === "paid" && o <= 0.005)) {
    return "paid_green";
  }
  if (sale.status === "paid") return "paid_green";
  return "neutral";
}

function isSaleFullyPaid(sale: Sale): boolean {
  return paymentBadgeKind(sale) === "paid_green";
}

/** Order-level pricing rollup (from items[]), not payment — shown next to payment badge */
function orderPriceRollupLabelAr(rollup?: OrderPriceRollupStatus): string {
  switch (rollup) {
    case "all_items_finalized":
      return "التسعير مكتمل";
    case "pending_final_prices":
      return "بانتظار تثبيت السعر";
    case "awaiting_admin":
      return "بانتظار الإدارة";
    case "mixed":
      return "حالات تسعير مختلطة";
    default:
      return "التسعير غير محدد";
  }
}

function orderPriceRollupTone(rollup?: OrderPriceRollupStatus): "ok" | "attention" | "neutral" {
  if (!rollup) return "neutral";
  if (rollup === "all_items_finalized") return "ok";
  return "attention";
}

/** Per-line: pricing workflow only (never "paid" — that is order-level). */
function linePricingChip(
  item: SaleItem
): { title: string; subtitle: string | null; tone: "warning" | "info" | "success" | "muted" } {
  if (item.needsFinalPrice) {
    return {
      title: "بانتظار تثبيت السعر",
      subtitle: "المبلغ المعروض تقديري",
      tone: "warning",
    };
  }
  switch (item.finalPriceStatus) {
    case OrderItemFinalPriceStatus.AWAITING_ADMIN_DECISION:
      return {
        title: "بانتظار اعتماد الإدارة",
        subtitle: "قرار بشأن السعر المقترح لهذه الخدمة",
        tone: "warning",
      };
    case OrderItemFinalPriceStatus.PRICE_UPDATED:
      return {
        title: "تم تحديث السعر",
        subtitle: "من مقدّم الخدمة",
        tone: "info",
      };
    case OrderItemFinalPriceStatus.FINALIZED:
      return {
        title: "سعر معتمد",
        subtitle: null,
        tone: "success",
      };
    case OrderItemFinalPriceStatus.NOT_NEEDED:
    default:
      if (item.pricingType === "range") {
        return { title: "نطاق سعري", subtitle: "المبلغ المعروض حسب الجدول", tone: "muted" };
      }
      return { title: "سعر ثابت", subtitle: null, tone: "muted" };
  }
}

function showPaidPricingMismatchNote(sale: Sale): boolean {
  const o = sale.outstandingTotal;
  if (o != null && o > 0.005) return false;
  if (sale.status !== "paid") return false;
  const r = sale.orderPriceRollupStatus;
  if (!r || r === "all_items_finalized") return false;
  return true;
}

function formatOrderPaymentStatusAr(raw: string | null | undefined): string {
  if (raw == null || raw === "") return "—";
  const s = raw.toLowerCase();
  if (s === "paid") return "مدفوع بالكامل";
  if (s === "partially_paid") return "مدفوع جزئياً";
  if (s === "pending" || s === "pending_payment") return "معلق";
  if (s === "refunded") return "مسترجع";
  return raw;
}

function formatPaymentPlanTypeAr(raw: string | null | undefined): string {
  if (raw == null || raw === "") return "—";
  const s = raw.toLowerCase().trim();
  if (s === "deposit_then_remaining") return "عربون ثم المتبقي";
  if (s === "pay_later" || s === "paylater") return "دفع لاحقاً";
  if (s === "full_payment" || s === "pay_now" || s === "full") return "دفع كامل";
  if (s === "deposit_only") return "عربون فقط";
  return raw.replace(/_/g, " ");
}

function escapePrintHtml(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function buildSalePrintBlock(sale: Sale): string {
  const paid = sale.paidAmount ?? 0;
  const outstanding = sale.outstandingTotal ?? 0;
  const appointmentLine = [
    formatDate(sale.date),
    sale.time ? formatAppointmentTime(sale.time) : null,
  ]
    .filter(Boolean)
    .join(" · ");

  const itemRows = sale.items
    .map((item) => {
      const chip = linePricingChip(item);
      const statusNote = chip.subtitle ? ` (${chip.subtitle})` : "";
      return `
        <tr>
          <td>${escapePrintHtml(serviceLineDisplayName(item))}</td>
          <td>${escapePrintHtml(chip.title)}${escapePrintHtml(statusNote)}</td>
          <td>${formatSarLtr(item.total)}</td>
        </tr>
      `;
    })
    .join("");

  return `
    <div class="order-block">
      <div class="order-head">
        <div class="order-head-main">
          <strong>${escapePrintHtml(sale.clientName || "عميلة")}</strong>
          <span class="order-head-meta">${escapePrintHtml(appointmentLine)}</span>
        </div>
        <div class="order-head-amounts">
          <span><strong>الإجمالي:</strong> ${formatSarLtr(sale.total)}</span>
          <span><strong>المدفوع:</strong> ${formatSarLtr(paid)}</span>
          <span><strong>المتبقي:</strong> ${formatSarLtr(outstanding)}</span>
        </div>
      </div>
      <table class="meta-table">
        <tr>
          <th>رقم الحجز</th>
          <td>${escapePrintHtml(sale.bookingId || "—")}</td>
          <th>الموظفة</th>
          <td>${escapePrintHtml(sale.employeeName || "—")}</td>
        </tr>
        <tr>
          <th>تاريخ الطلب</th>
          <td>${escapePrintHtml(formatDate(sale.createdAt))} ${escapePrintHtml(formatTime(sale.createdAt))}</td>
          <th>حالة الدفع</th>
          <td>${escapePrintHtml(paymentStatusSuffix(sale))}</td>
        </tr>
        <tr>
          <th>خطة الدفع</th>
          <td>${escapePrintHtml(formatPaymentPlanTypeAr(sale.orderPaymentPlanType))}</td>
          <th>طريقة دفع المتبقي</th>
          <td>${escapePrintHtml(remainingPaymentMethodLabelAr(sale.orderRemainingSettlementMethod))}</td>
        </tr>
        <tr>
          <th>حالة التسعير</th>
          <td colspan="3">${escapePrintHtml(orderPriceRollupLabelAr(sale.orderPriceRollupStatus))}</td>
        </tr>
      </table>
      <table class="items-table">
        <thead>
          <tr>
            <th>الخدمة / المنتج</th>
            <th>حالة السعر</th>
            <th>المبلغ</th>
          </tr>
        </thead>
        <tbody>
          ${itemRows || `<tr><td colspan="3">—</td></tr>`}
        </tbody>
      </table>
    </div>
  `;
}

function OrderDetailSectionCard({
  children,
  style,
}: {
  children: React.ReactNode;
  style?: object;
}) {
  return <View style={[styles.orderDetailCard, style]}>{children}</View>;
}

function OrderDetailSectionHeader({
  icon,
  title,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
}) {
  return (
    <View style={styles.orderDetailSectionHeader}>
      <Text style={styles.orderDetailSectionTitle}>{title}</Text>
      <Ionicons name={icon} size={17} color={NEUTRAL_ICON} />
    </View>
  );
}

function OrderDetailRow({
  label,
  value,
  isLast,
  highlight,
  danger,
  success,
}: {
  label: string;
  value: React.ReactNode;
  isLast?: boolean;
  highlight?: boolean;
  danger?: boolean;
  success?: boolean;
}) {
  return (
    <View style={[styles.orderDetailRow, isLast && styles.orderDetailRowLast]}>
      <Text style={styles.orderDetailLabel}>{label}</Text>
      {typeof value === "string" || typeof value === "number" ? (
        <Text
          style={[
            styles.orderDetailValue,
            highlight && styles.orderDetailValueHighlight,
            danger && styles.orderDetailValueDanger,
            success && styles.orderDetailValueSuccess,
          ]}
        >
          {value}
        </Text>
      ) : (
        <View style={styles.orderDetailValueWrap}>{value}</View>
      )}
    </View>
  );
}

function OrderFinancialHighlight({
  total,
  paid,
  outstanding,
}: {
  total: number;
  paid: number;
  outstanding: number;
}) {
  const hasOutstanding = outstanding > 0.005;

  return (
    <View style={styles.orderFinancialBar}>
      <View style={styles.orderFinancialMetric}>
        <Text style={styles.orderFinancialLabel}>الإجمالي</Text>
        <SarAmount
          amount={total}
          style={styles.orderFinancialAmount}
          rowStyle={styles.orderFinancialAmountRow}
        />
      </View>
      <View style={styles.orderFinancialDivider} />
      <View style={styles.orderFinancialMetric}>
        <Text style={styles.orderFinancialLabel}>المدفوع</Text>
        <SarAmount
          amount={paid}
          style={[styles.orderFinancialAmount, styles.orderDetailValueSuccess]}
          rowStyle={styles.orderFinancialAmountRow}
        />
      </View>
      <View style={styles.orderFinancialDivider} />
      <View style={styles.orderFinancialMetric}>
        <Text style={styles.orderFinancialLabel}>المتبقي</Text>
        <SarAmount
          amount={outstanding}
          style={[
            styles.orderFinancialAmount,
            hasOutstanding ? styles.orderDetailValueDanger : styles.orderDetailValueMuted,
          ]}
          rowStyle={styles.orderFinancialAmountRow}
        />
      </View>
    </View>
  );
}

function formatRemainingPaymentMethodAr(raw: string | null | undefined): string {
  return remainingPaymentMethodLabelAr(raw);
}

function ledgerTypeLabelAr(type: string): string {
  return ledgerPaymentTypeLabelAr(type);
}

function ledgerSucceededAr(entry: OrderPaymentLedgerEntry): string {
  return ledgerStatusLabelAr(entry.status);
}

function formatLedgerDetailLine(entry: OrderPaymentLedgerEntry): string | null {
  const parts: string[] = [];
  if (entry.isMonetaryCharge) {
    const paymentWay = ledgerGatewayAr(entry.gateway, entry.method);
    const status = ledgerSucceededAr(entry);
    if (paymentWay) {
      parts.push(
        status && status !== "—" ? `${status} · ${paymentWay}` : paymentWay
      );
    } else if (status && status !== "—") {
      parts.push(status);
    }
  }
  if (
    entry.previousGrandTotal != null &&
    entry.newGrandTotal != null &&
    entry.previousGrandTotal !== entry.newGrandTotal
  ) {
    parts.push(`الإجمالي: ${entry.previousGrandTotal} ← ${entry.newGrandTotal} ر.س`);
  }
  if (
    entry.previousOutstanding != null &&
    entry.newOutstanding != null &&
    entry.previousOutstanding !== entry.newOutstanding
  ) {
    parts.push(`المتبقي: ${entry.previousOutstanding} ← ${entry.newOutstanding} ر.س`);
  }
  if (entry.reasonDetails?.trim()) {
    parts.push(entry.reasonDetails.trim());
  } else if (entry.note?.trim()) {
    parts.push(entry.note.trim());
  }
  return parts.length > 0 ? parts.join(" · ") : null;
}

function ledgerGatewayAr(
  gateway: string | null | undefined,
  method?: string | null
): string {
  return ledgerGatewayLabelAr(gateway, method);
}

type OrderPaymentDetailsProps = {
  sale: Sale;
  onConfirmRemainingCash?: (orderId: string) => void;
  cashConfirmingOrderId?: string | null;
  onOpenSettlement?: (sale: Sale) => void;
};

function OrderPaymentDetailsSection({
  sale,
  onConfirmRemainingCash,
  cashConfirmingOrderId,
}: OrderPaymentDetailsProps) {
  const [ledger, setLedger] = useState<OrderPaymentLedgerEntry[]>([]);
  const isCancelled = !!sale.isCancelledOrder;
  const cancelledLabel = sale.cancelledOrderLabel || 'ملغي';

  useEffect(() => {
    if (isCancelled) return undefined;
    const unsub = subscribeOrderPaymentsForOrder(sale.id, setLedger);
    return () => unsub();
  }, [sale.id, isCancelled]);

  const timeline = useMemo(() => {
    if (isCancelled) return [];
    const entries: OrderPaymentLedgerEntry[] = [...ledger];

    if (
      sale.settlement &&
      !entries.some((e) => e.type === "artist_settlement")
    ) {
      const s = sale.settlement;
      entries.push({
        id: `legacy-settlement-${sale.id}`,
        orderId: sale.id,
        type: "artist_settlement",
        amount: s.proposedOutstanding,
        status: "applied",
        previousOutstanding: s.previousOutstanding,
        newOutstanding: s.proposedOutstanding,
        reasonDetails: s.reasonDetails ?? s.reason ?? null,
        note: "تسوية المبلغ (سجل سابق)",
        atMs: new Date(s.at).getTime() || 0,
        isMonetaryCharge: false,
      });
    }

    if (
      sale.settlementProposal?.status === "pending_customer" &&
      !entries.some((e) => e.type === "settlement_proposal")
    ) {
      const p = sale.settlementProposal;
      entries.push({
        id: `legacy-proposal-${sale.id}`,
        orderId: sale.id,
        type: "settlement_proposal",
        amount: p.proposedOutstanding,
        status: "pending_customer",
        previousOutstanding: p.previousOutstanding,
        newOutstanding: p.proposedOutstanding,
        reasonDetails: p.reasonDetails ?? p.reason ?? null,
        note: "بانتظار موافقة العميلة",
        atMs: new Date(p.proposedAt).getTime() || 0,
        isMonetaryCharge: false,
      });
    }

    return entries.sort((a, b) => a.atMs - b.atMs);
  }, [ledger, sale, isCancelled]);

  if (isCancelled) {
    return (
      <View style={styles.orderDetailsRoot}>
        <View style={[styles.statusPill, styles.cancelledStatusPill]}>
          <Text style={[styles.statusPillText, styles.cancelledStatusPillText]}>{cancelledLabel}</Text>
        </View>

        {sale.bookingId ? (
          <TouchableOpacity
            style={styles.orderBookingRow}
            onPress={() => copyBookingIdToClipboard(sale.bookingId!)}
            activeOpacity={0.75}
          >
            <Ionicons name="copy-outline" size={16} color={NEUTRAL_ICON} />
            <View style={styles.orderBookingTextCol}>
              <Text style={styles.orderBookingLabel}>رقم الحجز</Text>
              <Text style={styles.orderBookingValue} selectable numberOfLines={1}>
                {sale.bookingId}
              </Text>
            </View>
          </TouchableOpacity>
        ) : null}

        <OrderDetailSectionCard>
          <OrderDetailSectionHeader icon="calendar-outline" title="تفاصيل الطلب" />
          <OrderDetailRow label="تاريخ الطلب" value={formatDate(sale.createdAt)} />
          <OrderDetailRow label="وقت الطلب" value={formatTime(sale.createdAt)} isLast />
        </OrderDetailSectionCard>

        <OrderDetailSectionCard>
          <OrderDetailSectionHeader icon="sparkles-outline" title="الخدمات" />
          <SaleLineItemsList items={sale.items} embedded />
        </OrderDetailSectionCard>

        <OrderDetailSectionCard>
          <OrderDetailSectionHeader icon="wallet-outline" title="الدفع" />
          <OrderFinancialHighlight
            total={sale.total}
            paid={sale.paidAmount ?? 0}
            outstanding={sale.outstandingTotal ?? 0}
          />
          <OrderDetailRow label="حالة الدفع" value={formatOrderPaymentStatusAr(sale.orderPaymentStatus)} />
          <OrderDetailRow label="خطة الدفع" value={formatPaymentPlanTypeAr(sale.orderPaymentPlanType)} isLast />
        </OrderDetailSectionCard>
      </View>
    );
  }

  const outstanding = sale.outstandingTotal ?? 0;
  const hasConfirmedCashLedger = ledger.some(
    (e) => e.type.toLowerCase() === "remaining_cash" && e.status?.toLowerCase() === "succeeded"
  );
  const showCashConfirm = canConfirmRemainingCashForSale(sale) && !hasConfirmedCashLedger;

  return (
    <View style={styles.orderDetailsRoot}>
      <SaleStatusBadges sale={sale} />

      {showPaidPricingMismatchNote(sale) ? (
        <View style={styles.orderDetailNotice}>
          <Text style={styles.orderDetailNoticeText}>
            تم استلام الدفع على الطلب، بينما اعتماد السعر النهائي لبعض الخدمات لا يزال قيد المراجعة.
          </Text>
          <Ionicons name="information-circle-outline" size={16} color={DS.textSecondary} />
        </View>
      ) : null}

      {sale.bookingId ? (
        <TouchableOpacity
          style={styles.orderBookingRow}
          onPress={() => copyBookingIdToClipboard(sale.bookingId!)}
          activeOpacity={0.75}
        >
          <Ionicons name="copy-outline" size={16} color={NEUTRAL_ICON} />
          <View style={styles.orderBookingTextCol}>
            <Text style={styles.orderBookingLabel}>رقم الحجز</Text>
            <Text style={styles.orderBookingValue} selectable numberOfLines={1}>
              {sale.bookingId}
            </Text>
          </View>
        </TouchableOpacity>
      ) : null}

      <OrderDetailSectionCard>
        <OrderDetailSectionHeader icon="calendar-outline" title="تفاصيل الطلب" />
        <OrderDetailRow label="تاريخ الطلب" value={formatDate(sale.createdAt)} />
        <OrderDetailRow label="وقت الطلب" value={formatTime(sale.createdAt)} isLast />
      </OrderDetailSectionCard>

      <OrderDetailSectionCard>
        <OrderDetailSectionHeader icon="sparkles-outline" title="الخدمات" />
        <SaleLineItemsList items={sale.items} embedded />
      </OrderDetailSectionCard>

      <OrderDetailSectionCard>
        <OrderDetailSectionHeader icon="wallet-outline" title="الدفع" />
        <OrderFinancialHighlight
          total={sale.total}
          paid={sale.paidAmount ?? 0}
          outstanding={outstanding}
        />

        {(sale.extraFee != null && sale.extraFee > 0) ||
        (sale.discount != null && sale.discount > 0) ||
        (sale.tax != null && sale.tax > 0) ? (
          <View style={styles.orderDetailSubsection}>
            <View style={styles.orderDetailSubsectionTitleWrap}>
              <Text style={styles.orderDetailSubsectionTitle}>تفصيل المبالغ</Text>
            </View>
            <OrderDetailRow
              label="المجموع الفرعي"
              value={<SarAmount amount={sale.subtotal} style={styles.orderDetailValue} />}
            />
            {sale.extraFee != null && sale.extraFee > 0 ? (
              <OrderDetailRow
                label="رسوم إضافية"
                value={<SarAmount amount={sale.extraFee} style={styles.orderDetailValue} />}
              />
            ) : null}
            {sale.discount != null && sale.discount > 0 ? (
              <OrderDetailRow
                label="الخصم"
                value={
                  <SarAmount
                    amount={sale.discount}
                    prefix="-"
                    style={[styles.orderDetailValue, styles.orderDetailValueDanger]}
                  />
                }
              />
            ) : null}
            {sale.tax != null && sale.tax > 0 ? (
              <OrderDetailRow
                label="الضريبة"
                value={<SarAmount amount={sale.tax} style={styles.orderDetailValue} />}
                isLast
              />
            ) : null}
          </View>
        ) : null}

        <View style={styles.orderDetailSubsection}>
          <View style={styles.orderDetailSubsectionTitleWrap}>
            <Text style={styles.orderDetailSubsectionTitle}>معلومات الدفع</Text>
          </View>
          <OrderDetailRow label="حالة الدفع" value={formatOrderPaymentStatusAr(sale.orderPaymentStatus)} />
          <OrderDetailRow label="خطة الدفع" value={formatPaymentPlanTypeAr(sale.orderPaymentPlanType)} />
          <OrderDetailRow
            label="طريقة دفع المتبقي"
            value={formatRemainingPaymentMethodAr(sale.orderRemainingSettlementMethod)}
            isLast
          />
        </View>

        <View style={styles.orderDetailSubsection}>
          <View style={styles.orderDetailSubsectionTitleWrap}>
            <Text style={styles.orderDetailSubsectionTitle}>سجل الدفعات والتحديثات</Text>
          </View>

          {timeline.map((e) => {
              const detail = formatLedgerDetailLine(e);
              return (
                <View
                  key={e.id}
                  style={[
                    styles.ledgerCardCompact,
                    e.type === "remaining_cash" ? styles.ledgerCardCompactOk : undefined,
                    e.type === "settlement_proposal" ? styles.ledgerCardCompactPending : undefined,
                    e.type === "artist_settlement" ? styles.ledgerCardCompactSettlement : undefined,
                  ]}
                >
                  <View style={styles.ledgerCardCompactTop}>
                    {e.isMonetaryCharge ? (
                      <SarAmount
                        amount={e.amount}
                        style={styles.ledgerCardCompactAmount}
                        inline
                        rowStyle={styles.ledgerAmountRow}
                      />
                    ) : null}
                    <Text style={styles.ledgerCardCompactTitle}>{ledgerTypeLabelAr(e.type)}</Text>
                  </View>
                  {detail ? (
                    <View style={styles.ledgerCardCompactMetaWrap}>
                      <Text style={styles.ledgerCardCompactMeta}>{detail}</Text>
                    </View>
                  ) : null}
                </View>
              );
          })}

          {ledger.length === 0 ? (
            <View style={styles.ledgerEmptyRow}>
              <Text style={styles.ledgerEmptyCompact}>لا توجد دفعات مسجّلة بعد</Text>
              <Ionicons name="receipt-outline" size={18} color="#c8c8c8" />
            </View>
          ) : null}
        </View>
      </OrderDetailSectionCard>

      {showCashConfirm && (
        <OrderDetailSectionCard style={styles.cashConfirmCard}>
          <View style={styles.cashConfirmHeader}>
            <SarAmount amount={outstanding} style={styles.cashConfirmAmount} inline />
            <View style={styles.cashConfirmHeaderText}>
              <Text style={styles.cashConfirmTitle}>دفع خارج التطبيق</Text>
            </View>
          </View>
          <TouchableOpacity
            style={[
              styles.cashConfirmButton,
              cashConfirmingOrderId === sale.id && styles.cashConfirmButtonDisabled,
            ]}
            disabled={cashConfirmingOrderId === sale.id}
            onPress={() => onConfirmRemainingCash?.(sale.id)}
          >
            {cashConfirmingOrderId === sale.id ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <>
                <Ionicons name="checkmark-circle-outline" size={18} color="#fff" />
                <Text style={styles.cashConfirmButtonText}>تم الدفع</Text>
              </>
            )}
          </TouchableOpacity>
        </OrderDetailSectionCard>
      )}
    </View>
  );
}

function paymentBadgeStyles(kind: PaymentBadgeKind) {
  switch (kind) {
    case "paid_green":
      return { pill: styles.statusPillDone, text: styles.statusPillTextDone };
    case "partial":
      return { pill: styles.statusPillPending, text: styles.statusPillTextPending };
    case "due":
      return { pill: styles.statusPillAttention, text: styles.statusPillTextAttention };
    default:
      return { pill: styles.statusPillNeutral, text: styles.statusPillTextNeutral };
  }
}

function pricingBadgeStyles(tone: "ok" | "attention" | "neutral") {
  switch (tone) {
    case "ok":
      return { pill: styles.statusPillDone, text: styles.statusPillTextDone };
    case "attention":
      return { pill: styles.statusPillPending, text: styles.statusPillTextPending };
    default:
      return { pill: styles.statusPillNeutral, text: styles.statusPillTextNeutral };
  }
}

/** Show pricing rollup badge only when at least one line uses range pricing (artist final price). */
function saleHasRangePricingItems(sale: Sale): boolean {
  return sale.items.some((item) => item.pricingType === "range");
}

function SaleStatusBadges({ sale }: { sale: Sale }) {
  const payKind = paymentBadgeKind(sale);
  const showPricingBadge = saleHasRangePricingItems(sale);
  const rollupTone = orderPriceRollupTone(sale.orderPriceRollupStatus);
  const payStyles = paymentBadgeStyles(payKind);
  const priceStyles = pricingBadgeStyles(rollupTone);

  return (
    <View style={styles.statusRow}>
      <View style={[styles.statusPill, payStyles.pill, !showPricingBadge && styles.statusPillFull]}>
        <View style={styles.statusPillInner}>
          <Text
            style={[styles.statusPillText, payStyles.text, styles.statusPillTextCentered]}
            numberOfLines={2}
          >
            {paymentStatusSuffix(sale)}
          </Text>
        </View>
      </View>
      {showPricingBadge ? (
        <View style={[styles.statusPill, priceStyles.pill]}>
          <View style={styles.statusPillInner}>
            <Text
              style={[styles.statusPillText, priceStyles.text, styles.statusPillTextCentered]}
              numberOfLines={2}
            >
              {orderPriceRollupLabelAr(sale.orderPriceRollupStatus)}
            </Text>
          </View>
        </View>
      ) : null}
    </View>
  );
}

function SaleLineItemsList({ items, embedded }: { items: SaleItem[]; embedded?: boolean }) {
  return (
    <View style={embedded ? styles.saleItemsEmbedded : styles.saleItems}>
      {items.map((saleItem, index) => {
        const chip = linePricingChip(saleItem);
        const showChip = chip.tone === "warning" || chip.tone === "info";
        const showMeta = chip.subtitle && chip.tone !== "success";
        const isLast = index === items.length - 1;
        return (
          <View
            key={saleItem.id}
            style={[styles.saleItemRow, isLast && styles.saleItemRowLast]}
          >
            <SarAmount
              amount={saleItem.total}
              style={styles.saleItemPriceAmount}
              inline
              rowStyle={styles.saleItemPriceRow}
            />
            <View style={styles.saleItemTextCol}>
              <Text style={styles.saleItemName}>{serviceLineDisplayName(saleItem)}</Text>
              {showChip ? (
                <Text
                  style={[
                    styles.saleItemStatusHint,
                    chip.tone === "warning" && styles.saleItemStatusHintAttention,
                  ]}
                >
                  {chip.title}
                  {chip.subtitle ? ` · ${chip.subtitle}` : ""}
                </Text>
              ) : showMeta ? (
                <Text style={styles.saleItemMeta}>{chip.subtitle}</Text>
              ) : null}
            </View>
          </View>
        );
      })}
    </View>
  );
}

function CollapsibleOrderPaymentDetails(props: OrderPaymentDetailsProps) {
  const [expanded, setExpanded] = useState(false);

  return (
    <View style={styles.collapsibleDetails}>
      <TouchableOpacity
        style={styles.detailsToggle}
        onPress={() => setExpanded((v) => !v)}
        activeOpacity={0.75}
      >
        <View style={styles.detailsToggleContent}>
          <Text style={styles.detailsToggleText}>تفاصيل الدفع والطلب</Text>
        </View>
        <Ionicons name={expanded ? "chevron-up" : "chevron-down"} size={18} color={NEUTRAL_ICON} />
      </TouchableOpacity>
      {expanded ? <OrderPaymentDetailsSection {...props} /> : null}
    </View>
  );
}

type SaleOrderCardProps = OrderPaymentDetailsProps & {
  cardStyle?: object;
};

function SaleOrderCard({
  sale,
  onConfirmRemainingCash,
  cashConfirmingOrderId,
  onOpenSettlement,
  cardStyle,
}: SaleOrderCardProps) {
  const settlementButton = getSettlementButtonState(sale);
  const isCancelled = !!sale.isCancelledOrder;

  return (
    <View style={[styles.saleCard, isCancelled && styles.saleCardCancelled, cardStyle]}>
      <View style={styles.saleCardHeader}>
        <View style={styles.saleCardHeaderMain}>
          <ClientNameWithAvatar
            name={sale.clientName}
            userId={sale.clientId}
            imageUri={sale.clientAvatarUrl}
            colorIndex={sale.clientAvatarColorIndex}
            size={34}
            textStyle={[styles.saleClientName, isCancelled && styles.saleClientNameCancelled]}
            style={styles.saleClientRow}
            fallbackName="عميلة"
          />
          <Text style={[styles.saleDate, isCancelled && styles.saleDateCancelled]}>
            {formatDate(sale.date)}
            {sale.time ? ` • ${formatAppointmentTime(sale.time)}` : ""}
          </Text>
        </View>
        <View style={styles.saleAmountWrap}>
          <SarAmount
            amount={sale.total}
            style={[styles.saleAmount, isCancelled && styles.saleAmountCancelled]}
            rowStyle={styles.saleAmountRow}
          />
          {!isCancelled && isSaleFullyPaid(sale) ? (
            <Ionicons
              name="checkmark-circle"
              size={24}
              color="#2E7D32"
              style={styles.saleAmountPaidIcon}
            />
          ) : null}
        </View>
      </View>

      {!isCancelled && hasPendingCustomerSettlement(sale) ? (
        <View style={styles.settlementStatusBanner}>
          <Text style={styles.settlementStatusBannerText}>
            بانتظار موافقة العميلة على متبقٍ {formatCurrency(sale.settlementProposal?.proposedOutstanding ?? 0)}
          </Text>
          <Ionicons name="hourglass-outline" size={15} color="#B26A00" />
        </View>
      ) : null}

      {!isCancelled ? (
      <TouchableOpacity
        style={[
          styles.settlementButton,
          settlementButton.disabled && styles.settlementButtonDisabled,
        ]}
        onPress={() => onOpenSettlement?.(sale)}
        disabled={settlementButton.disabled}
        activeOpacity={0.8}
      >
        <Ionicons
          name="calculator-outline"
          size={18}
          color={settlementButton.disabled ? "#9a9a9f" : NEUTRAL_ICON}
        />
        <Text
          style={[
            styles.settlementButtonText,
            settlementButton.disabled && styles.settlementButtonTextDisabled,
          ]}
        >
          تسوية المبلغ
        </Text>
      </TouchableOpacity>
      ) : null}
      {!isCancelled && settlementButton.disabled && settlementButton.disabledReason ? (
        <Text style={styles.settlementDisabledHint}>{settlementButton.disabledReason}</Text>
      ) : null}

      <CollapsibleOrderPaymentDetails
        sale={sale}
        onConfirmRemainingCash={onConfirmRemainingCash}
        cashConfirmingOrderId={cashConfirmingOrderId}
        onOpenSettlement={onOpenSettlement}
      />
    </View>
  );
}

export default function SalesScreen() {
  const tabBottomPadding = useTabScreenBottomPadding();
  const params = useLocalSearchParams<{ orderId?: string; bookingId?: string }>();
  const linkedOrderId = typeof params.orderId === "string" ? params.orderId : null;
  const linkedBookingId = typeof params.bookingId === "string" ? params.bookingId : null;
  const [cashConfirmingOrderId, setCashConfirmingOrderId] = useState<string | null>(null);
  const [settlementSale, setSettlementSale] = useState<Sale | null>(null);
  const [fontsLoaded] = useFonts({
    NotoNaskhArabic_400Regular,
    NotoNaskhArabic_500Medium,
    NotoNaskhArabic_600SemiBold,
    NotoNaskhArabic_700Bold,
  });

  const [period, setPeriod] = useState<SalesPeriod>("today");
  const [customDateRange, setCustomDateRange] = useState<{ start: string; end: string } | null>(null);
  const [tempDateRange, setTempDateRange] = useState<{ start: string; end: string } | null>(null);
  const [showDatePicker, setShowDatePicker] = useState(false);
  
  const [sales, setSales] = useState<Sale[]>([]);
  const [summary, setSummary] = useState<SalesSummary | null>(null);
  const [dailySales, setDailySales] = useState<Record<string, number>>({});
  const [contentLoading, setContentLoading] = useState(true);
  const hasLoadedSalesOnce = useRef(false);
  const [salesLogOpen, setSalesLogOpen] = useState(false);

  const onDayPress = (day: any) => {
    if (!tempDateRange || (tempDateRange.start && tempDateRange.end)) {
      setTempDateRange({ start: day.dateString, end: "" });
    } else if (tempDateRange.start && !tempDateRange.end) {
      const start = new Date(tempDateRange.start);
      const end = new Date(day.dateString);
      if (end < start) {
        setTempDateRange({ start: day.dateString, end: tempDateRange.start });
      } else {
        setTempDateRange({ start: tempDateRange.start, end: day.dateString });
      }
    }
  };

  const getMarkedDates = () => {
    const marked: any = {};
    if (!tempDateRange?.start) return marked;
    
    if (tempDateRange.start && !tempDateRange.end) {
      // row-reverse: startingDay/endingDay معكوسان بصرياً
      marked[tempDateRange.start] = { startingDay: true, endingDay: true, color: ACCENT, textColor: 'white' };
      return marked;
    }

    const start = new Date(tempDateRange.start);
    const end = new Date(tempDateRange.end);
    let current = new Date(start);

    // مع row-reverse: بداية الفترة على اليمين → endingDay، والنهاية على اليسار → startingDay
    marked[tempDateRange.start] = { endingDay: true, color: ACCENT, textColor: 'white' };
    current.setDate(current.getDate() + 1);
    
    while (current < end) {
      const dateString = localDateYmd(current);
      marked[dateString] = { color: '#ececf2', textColor: 'black' };
      current.setDate(current.getDate() + 1);
    }
    
    marked[tempDateRange.end] = { startingDay: true, color: ACCENT, textColor: 'white' };
    return marked;
  };

  useEffect(() => {
    if (hasLoadedSalesOnce.current) {
      setContentLoading(true);
    }

    let startD: Date | undefined = undefined;
    let endD: Date | undefined = undefined;

    if (period === "custom" && customDateRange) {
      startD = new Date(customDateRange.start);
      endD = new Date(customDateRange.end);
    }

    const unsubscribe = salesApi.subscribeToOrders(
      (nextSales) => {
        setSales(nextSales);
        setSummary(summarizeSalesList(nextSales));
        setDailySales(dailyTotalsFromSalesList(nextSales));
        hasLoadedSalesOnce.current = true;
        setContentLoading(false);
      },
      period,
      startD,
      endD
    );
    return () => unsubscribe();
  }, [period, customDateRange]);

  useEffect(() => {
    if (linkedOrderId || linkedBookingId) {
      setSalesLogOpen(true);
    }
  }, [linkedOrderId, linkedBookingId]);

  const handleConfirmRemainingCash = async (orderId: string) => {
    setCashConfirmingOrderId(orderId);
    try {
      await salesApi.confirmRemainingCashReceived(orderId);
      Alert.alert("تم", `تم تسجيل ${OFF_APP_PAYMENT_LABEL_AR} بنجاح.`);
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : String(e);
      Alert.alert("تعذر التأكيد", msg);
    } finally {
      setCashConfirmingOrderId(null);
    }
  };

  const handlePrintSales = async () => {
    try {
      await printSalesLog(sales, getSalesPeriodLabel(period, customDateRange));
    } catch (e) {
      console.warn("Print error:", e);
      Alert.alert("خطأ", "تعذر إنشاء ملف الطباعة");
    }
  };

  if (!fontsLoaded) {
    return null;
  }

  // Prepare chart data
  const chartData = (() => {
    let startD = new Date();
    let endD = new Date();

    if (period === "today") {
      startD.setDate(startD.getDate() - 6); // Last 7 days
    } else if (period === "thisWeek") {
      const day = startD.getDay();
      const diff = startD.getDate() - day; // Sunday is 0
      startD = new Date(startD.setDate(diff));
      endD = new Date(startD);
      endD.setDate(endD.getDate() + 6);
    } else if (period === "thisMonth") {
      startD = new Date(startD.getFullYear(), startD.getMonth(), 1);
      endD = new Date(startD.getFullYear(), startD.getMonth() + 1, 0); // Last day of month
    } else if (period === "custom" && customDateRange) {
      startD = new Date(customDateRange.start);
      endD = new Date(customDateRange.end);
    }

    const dateArray: Date[] = [];
    let current = new Date(startD);
    while (current <= endD) {
      dateArray.push(new Date(current));
      current.setDate(current.getDate() + 1);
    }

    // Only show up to today if we are in this month/week to avoid empty future days? 
    // Or just show them. Let's show up to today if it's this month, to not have 20 empty days.
    const today = new Date();
    const finalDateArray = period === "thisMonth" 
      ? dateArray.filter(d => d.getTime() <= today.getTime() || d.getDate() === today.getDate())
      : dateArray;

    if (finalDateArray.length === 0) {
      finalDateArray.push(today);
    }

    return {
      labels: finalDateArray.map((date) => {
        const dayNames = ["أحد", "اثن", "ثلث", "أرب", "خمس", "جمع", "سبت"];
        return `${dayNames[date.getDay()]} ${date.getDate()}`;
      }),
      datasets: [
        {
          data: finalDateArray.map((date) => {
            const dateString = localDateYmd(date);
            return dailySales[dateString] || 0;
          }),
        },
      ],
    };
  })();

  // Compute active dates to pass to SalesLogModal
  const getActiveDates = () => {
    let start: Date | null = null;
    let end: Date | null = null;
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

    if (period === 'today') {
      start = new Date(today);
      end = new Date(today.getTime() + 24 * 60 * 60 * 1000 - 1);
    } else if (period === 'thisWeek') {
      start = new Date(today);
      start.setDate(today.getDate() - today.getDay());
      end = now;
    } else if (period === 'thisMonth') {
      start = new Date(today.getFullYear(), today.getMonth(), 1);
      end = now;
    } else if (period === 'custom' && customDateRange) {
      start = new Date(customDateRange.start);
      end = new Date(customDateRange.end);
    }
    return { start, end };
  };

  const activeDates = getActiveDates();

  return (
    <SafeAreaView style={styles.container} edges={['left', 'right']}>
      <AppHeader />

      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: tabBottomPadding }]}
        showsVerticalScrollIndicator={false}
      >
        {/* Period Filter */}
        <View style={[styles.filterContainer, CALENDAR_LTR]}>
          <Pressable
            style={({ pressed }) => [
              styles.filterCalendarBtn,
              period === "custom" && styles.filterCalendarBtnActive,
              pressed && styles.toolbarIconBtnPressed,
            ]}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="اختيار فترة مخصصة"
            onPress={() => {
              setTempDateRange(customDateRange);
              setShowDatePicker(true);
            }}
          >
            <Ionicons
              name="calendar-outline"
              size={20}
              color={period === "custom" ? ACCENT : NEUTRAL_ICON}
            />
          </Pressable>
          <AnimatedSegmentToggle
            value={period}
            options={SALES_PERIOD_OPTIONS}
            onChange={setPeriod}
          />
        </View>

        {period === "custom" && customDateRange && (
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginTop: 8 }}>
            <Text style={{ fontSize: 13, color: DS.textSecondary, fontFamily: 'NotoNaskhArabic_400Regular' }}>
              الفترة: {customDateRange.start} إلى {customDateRange.end}
            </Text>
            <TouchableOpacity onPress={() => setPeriod('today')} style={{ marginLeft: 8 }}>
              <Ionicons name="close-circle" size={18} color={DS.textSecondary} />
            </TouchableOpacity>
          </View>
        )}

        {contentLoading ? (
          <View style={styles.contentLoadingBox}>
            <ActivityIndicator size="large" color={ACCENT} />
          </View>
        ) : (
          <>
        {/* Summary */}
        {summary && (
          <View style={styles.summaryPanel}>
            <View style={styles.summaryMetric}>
              <Text style={styles.summaryCardLabel}>إجمالي المبيعات</Text>
              <Text style={styles.summaryCardValueHighlight}>{formatCurrency(summary.totalSales)}</Text>
            </View>
            <View style={styles.summaryDivider} />
            <View style={styles.summaryMetric}>
              <Text style={styles.summaryCardLabel}>عدد الحجوزات</Text>
              <Text style={styles.summaryCardValue}>{summary.totalTransactions}</Text>
            </View>
            <View style={styles.summaryDivider} />
            <View style={styles.summaryMetric}>
              <Text style={styles.summaryCardLabel}>متوسط الفاتورة</Text>
              <Text style={styles.summaryCardValue}>{formatCurrency(summary.averageTicket)}</Text>
            </View>
          </View>
        )}

        {/* Chart */}
        {Object.keys(dailySales).length > 0 && (
          <View style={styles.chartCard}>
            <Text style={styles.chartTitle}>المبيعات اليومية</Text>
            <View style={styles.chartContainer}>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 4 }}>
                <SimpleBarChart
                  labels={chartData.labels}
                  values={chartData.datasets[0].data}
                  accentColor={ACCENT}
                  width={Math.max(Dimensions.get("window").width - 64, chartData.labels.length * 45)}
                />
              </ScrollView>
            </View>
          </View>
        )}

        {/* Sales List */}
        <View style={styles.salesListContainer}>
          <View style={[styles.sectionHeaderRow, CALENDAR_LTR]}>
            <Pressable
              style={({ pressed }) => [
                styles.toolbarIconBtn,
                pressed && styles.toolbarIconBtnPressed,
              ]}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="طباعة سجل المبيعات"
              onPress={handlePrintSales}
            >
              <Ionicons name="print-outline" size={20} color={NEUTRAL_ICON} />
            </Pressable>
            <Text style={styles.sectionTitle}>تفصيل المبيعات</Text>
          </View>
          {sales.length === 0 ? (
            <View style={styles.emptyContainer}>
              <Ionicons name="receipt-outline" size={36} color="#bbb" />
              <Text style={styles.emptyText}>لا توجد مبيعات في هذه الفترة</Text>
            </View>
          ) : (
            <FlatList
              data={sales}
              keyExtractor={(item) => item.id}
              scrollEnabled={false}
              renderItem={({ item }) => (
                <SaleOrderCard
                  sale={item}
                  onConfirmRemainingCash={handleConfirmRemainingCash}
                  cashConfirmingOrderId={cashConfirmingOrderId}
                  onOpenSettlement={setSettlementSale}
                />
              )}
            />
          )}
        </View>
          </>
        )}
      </ScrollView>

      {/* Date Picker Modal */}
      <Modal visible={showDatePicker} transparent animationType="slide" onRequestClose={() => setShowDatePicker(false)}>
        <View style={styles.calendarPickerOverlay}>
          <View style={styles.calendarModalContent}>
            <View style={styles.calendarModalTitleRow}>
              <Text style={styles.calendarModalTitle}>اختاري نطاق التواريخ</Text>
            </View>
            <View style={[styles.calendarLtrWrap, CALENDAR_LTR]}>
              <Calendar
                markingType="period"
                markedDates={getMarkedDates()}
                onDayPress={onDayPress}
                firstDay={0}
                style={styles.calendarWidget}
                theme={{
                  todayTextColor: ACCENT,
                  selectedDayBackgroundColor: ACCENT,
                  arrowColor: ACCENT,
                  monthTextColor: DS.textPrimary,
                  textSectionTitleColor: DS.textSecondary,
                  textDayFontFamily: 'NotoNaskhArabic_400Regular',
                  textMonthFontFamily: 'NotoNaskhArabic_700Bold',
                  textDayHeaderFontFamily: 'NotoNaskhArabic_500Medium',
                  textMonthFontSize: 18,
                  textDayHeaderFontSize: 13,
                  'stylesheet.calendar.main': {
                    week: {
                      marginTop: 7,
                      marginBottom: 7,
                      flexDirection: 'row-reverse',
                      justifyContent: 'space-around',
                    },
                  },
                  'stylesheet.calendar.header': {
                    header: {
                      flexDirection: 'row-reverse',
                      justifyContent: 'space-between',
                      paddingLeft: 10,
                      paddingRight: 10,
                      alignItems: 'center',
                    },
                    week: {
                      marginTop: 7,
                      flexDirection: 'row-reverse',
                      justifyContent: 'space-around',
                    },
                    dayHeader: {
                      marginTop: 2,
                      marginBottom: 7,
                      width: 32,
                      textAlign: 'center',
                      fontFamily: 'NotoNaskhArabic_500Medium',
                      fontSize: 13,
                      color: DS.textSecondary,
                    },
                  },
                }}
              />
            </View>
            <View style={styles.calendarModalActions}>
              <TouchableOpacity style={styles.calendarBtnCancel} onPress={() => setShowDatePicker(false)}>
                <Text style={styles.calendarBtnCancelText}>إلغاء</Text>
              </TouchableOpacity>
              <TouchableOpacity 
                style={[styles.calendarBtnConfirm, (!tempDateRange?.start || !tempDateRange?.end) && { opacity: 0.5 }]} 
                disabled={!tempDateRange?.start || !tempDateRange?.end}
                onPress={() => { 
                  if (tempDateRange?.start && tempDateRange?.end) {
                    setCustomDateRange(tempDateRange);
                    setPeriod("custom");
                    setShowDatePicker(false);
                  }
                }}
              >
                <Text style={styles.calendarBtnConfirmText}>تأكيد</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Sales Log Modal */}
      <SalesLogModal
        visible={salesLogOpen}
        onClose={() => setSalesLogOpen(false)}
        initialOrderId={linkedOrderId}
        initialBookingId={linkedBookingId}
        initialStartDate={activeDates.start}
        initialEndDate={activeDates.end}
      />

      <OrderSettlementModal
        visible={!!settlementSale}
        sale={settlementSale}
        onClose={() => setSettlementSale(null)}
        onCompleted={() => {
          const id = settlementSale?.id;
          if (!id) return;
          setSettlementSale((prev) => sales.find((s) => s.id === id) ?? prev);
        }}
      />
    </SafeAreaView>
  );
}

// Sales Log Modal Component
function SalesLogModal({
  visible,
  onClose,
  initialOrderId,
  initialBookingId,
  initialStartDate,
  initialEndDate,
}: {
  visible: boolean;
  onClose: () => void;
  initialOrderId?: string | null;
  initialBookingId?: string | null;
  initialStartDate?: Date | null;
  initialEndDate?: Date | null;
}) {
  const [cashConfirmingOrderId, setCashConfirmingOrderId] = useState<string | null>(null);
  const [settlementSale, setSettlementSale] = useState<Sale | null>(null);
  const [allSales, setAllSales] = useState<Sale[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [startDate, setStartDate] = useState<Date | null>(initialStartDate || null);
  const [endDate, setEndDate] = useState<Date | null>(initialEndDate || null);
  const [showStartPicker, setShowStartPicker] = useState(false);
  const [showEndPicker, setShowEndPicker] = useState(false);
  const [calendarType, setCalendarType] = useState<"hijri" | "gregorian">("gregorian");

  useEffect(() => {
    if (!visible) {
      return;
    }
    setSearch("");
    setStartDate(initialStartDate || null);
    setEndDate(initialEndDate || null);
    setLoading(true);
    const unsubscribe = salesApi.subscribeToOrders((nextSales) => {
      setAllSales(nextSales);
      setLoading(false);
    });
    return () => unsubscribe();
  }, [visible]);

  const handleConfirmRemainingCash = async (orderId: string) => {
    setCashConfirmingOrderId(orderId);
    try {
      await salesApi.confirmRemainingCashReceived(orderId);
      Alert.alert("تم", `تم تسجيل ${OFF_APP_PAYMENT_LABEL_AR} بنجاح.`);
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : String(e);
      Alert.alert("تعذر التأكيد", msg);
    } finally {
      setCashConfirmingOrderId(null);
    }
  };

  // Helper to convert Gregorian to Hijri
  const gregorianToHijri = (date: Date): { year: number; month: number; day: number } => {
    const hijriMoment = moment(date);
    return {
      year: hijriMoment.iYear(),
      month: hijriMoment.iMonth() + 1,
      day: hijriMoment.iDate(),
    };
  };

  // Helper to format date for display
  const formatDateForDisplay = (date: Date | null): string => {
    if (!date) return "اختاري التاريخ";
    
    if (calendarType === "hijri") {
      const hijriDate = gregorianToHijri(date);
      const hijriMonthNames = [
        "محرم", "صفر", "ربيع الأول", "ربيع الثاني", "جمادى الأولى", "جمادى الثانية",
        "رجب", "شعبان", "رمضان", "شوال", "ذو القعدة", "ذو الحجة"
      ];
      return `${hijriDate.day} ${hijriMonthNames[hijriDate.month - 1]} ${hijriDate.year}`;
    } else {
      return formatDate(localDateYmd(date));
    }
  };

  const filteredSales = useMemo(() => {
    let filtered = allSales;

    // Deep-link from reviews: pin to a specific order/booking first.
    if (initialOrderId) {
      filtered = filtered.filter((sale) => sale.id === initialOrderId);
    } else if (initialBookingId) {
      filtered = filtered.filter((sale) => sale.bookingId === initialBookingId);
    }
    
    // Filter by date range (if provided) - using local dates (not UTC)
    if (startDate || endDate) {
      filtered = filtered.filter((sale) => {
        // Parse YYYY-MM-DD as local date to avoid UTC conversion
        const [year, month, day] = sale.date.split('-').map(Number);
        const saleDate = new Date(year, month - 1, day);
        
        if (startDate) {
          const start = new Date(startDate);
          start.setHours(0, 0, 0, 0);
          if (saleDate < start) return false;
        }
        
        if (endDate) {
          const end = new Date(endDate);
          end.setHours(23, 59, 59, 999);
          if (saleDate > end) return false;
        }
        
        return true;
      });
    }
    
    // Filter by general search (if provided)
    if (search.trim()) {
      const searchLower = search.toLowerCase().trim();
      
      filtered = filtered.filter((sale) => {
        // Search by client name
        if (sale.clientName && sale.clientName.toLowerCase().includes(searchLower)) {
          return true;
        }
        
        // Search by employee name
        if (sale.employeeName && sale.employeeName.toLowerCase().includes(searchLower)) {
          return true;
        }
        
        // Search by service/product name
        if (sale.items.some((item) => item.name.toLowerCase().includes(searchLower))) {
          return true;
        }
        
        return false;
      });
    }
    
    return filtered;
  }, [allSales, search, startDate, endDate, initialOrderId, initialBookingId]);

  const handlePrint = async () => {
    try {
      const dateInfo = startDate && endDate
        ? `من ${formatDateForDisplay(startDate)} إلى ${formatDateForDisplay(endDate)}`
        : startDate
        ? `من ${formatDateForDisplay(startDate)}`
        : endDate
        ? `حتى ${formatDateForDisplay(endDate)}`
        : "جميع المبيعات";

      await printSalesLog(filteredSales, dateInfo);
    } catch (e) {
      console.warn("Print error:", e);
      Alert.alert("خطأ", "تعذر إنشاء ملف الطباعة");
    }
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.modalOverlay}>
        <View style={styles.modalContent}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>سجل المبيعات</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <TouchableOpacity onPress={handlePrint} style={[styles.modalCloseBtn, { marginLeft: 16 }]}>
                <Ionicons name="print-outline" size={24} color={NEUTRAL_ICON} />
              </TouchableOpacity>
              <TouchableOpacity onPress={onClose} style={styles.modalCloseBtn}>
                <Ionicons name="close" size={24} color="#666" />
              </TouchableOpacity>
            </View>
          </View>

          <View style={styles.modalBody}>
            {loading ? (
              <View style={{ padding: 40, alignItems: "center" }}>
                <ActivityIndicator size="large" color={ACCENT} />
              </View>
            ) : filteredSales.length === 0 ? (
              <View style={{ padding: 40, alignItems: "center" }}>
                <Ionicons name="receipt-outline" size={48} color="#ccc" />
                <Text style={styles.emptyText}>
                  {(search || startDate || endDate) ? "لا توجد نتائج" : "لا توجد مبيعات"}
                </Text>
              </View>
            ) : (
              <ScrollView style={{ maxHeight: 500 }} showsVerticalScrollIndicator={true}>
                {filteredSales.map((sale) => (
                  <SaleOrderCard
                    key={sale.id}
                    sale={sale}
                    onConfirmRemainingCash={handleConfirmRemainingCash}
                    cashConfirmingOrderId={cashConfirmingOrderId}
                    onOpenSettlement={setSettlementSale}
                    cardStyle={styles.logCardSpacing}
                  />
                ))}
              </ScrollView>
            )}
          </View>
        </View>
      </View>

      {/* Date Picker Modals */}
      {showStartPicker && (
        <Modal visible={true} transparent animationType="fade" onRequestClose={() => setShowStartPicker(false)}>
          <View style={styles.datePickerOverlay}>
            <View style={styles.datePickerContainer}>
              <View style={styles.datePickerHeader}>
                <View style={styles.datePickerHeaderLeft}>
                  <Text style={styles.datePickerTitle}>اختاري تاريخ البداية</Text>
                  <TouchableOpacity
                    style={styles.calendarToggle}
                    onPress={() => setCalendarType(calendarType === "hijri" ? "gregorian" : "hijri")}
                  >
                    <Text style={styles.calendarToggleText}>
                      {calendarType === "hijri" ? "ميلادي" : "هجري"}
                    </Text>
                  </TouchableOpacity>
                </View>
                <TouchableOpacity onPress={() => setShowStartPicker(false)} style={styles.datePickerCloseBtn}>
                  <Ionicons name="close" size={24} color="#333" />
                </TouchableOpacity>
              </View>
              <View style={styles.datePickerContent}>
                {calendarType === "hijri" ? (
                  <View style={styles.hijriCalendarContainer}>
                    <Text style={styles.hijriCalendarNote}>
                      التقويم الهجري: اختاري التاريخ من التقويم أدناه
                    </Text>
                    <View style={styles.hijriDateDisplay}>
                      {startDate && (
                        <Text style={styles.hijriDateText}>
                          {formatDateForDisplay(startDate)}
                        </Text>
                      )}
                    </View>
                    <DateTimePicker
                      value={startDate || new Date()}
                      mode="date"
                      display={Platform.OS === "ios" ? "inline" : "default"}
                      onChange={(event, selectedDate) => {
                        if (Platform.OS === "android") {
                          setShowStartPicker(false);
                        }
                        if (selectedDate) {
                          const date = new Date(selectedDate);
                          date.setHours(0, 0, 0, 0);
                          setStartDate(date);
                          if (Platform.OS === "ios") {
                            setShowStartPicker(false);
                          }
                        }
                      }}
                      style={styles.datePicker}
                      themeVariant="light"
                      accentColor={ACCENT}
                      textColor="#333333"
                    />
                  </View>
                ) : (
                  <DateTimePicker
                    value={startDate || new Date()}
                    mode="date"
                    display={Platform.OS === "ios" ? "inline" : "default"}
                    onChange={(event, selectedDate) => {
                      if (Platform.OS === "android") {
                        setShowStartPicker(false);
                      }
                      if (selectedDate) {
                        const date = new Date(selectedDate);
                        date.setHours(0, 0, 0, 0);
                        setStartDate(date);
                        if (Platform.OS === "ios") {
                          setShowStartPicker(false);
                        }
                      }
                    }}
                    style={styles.datePicker}
                    themeVariant="light"
                    accentColor={ACCENT}
                    textColor="#333333"
                  />
                )}
                {Platform.OS === "ios" && (
                  <TouchableOpacity
                    style={styles.datePickerConfirmBtn}
                    onPress={() => setShowStartPicker(false)}
                  >
                    <Text style={styles.datePickerConfirmText}>تم</Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>
          </View>
        </Modal>
      )}
      {showEndPicker && (
        <Modal visible={true} transparent animationType="fade" onRequestClose={() => setShowEndPicker(false)}>
          <View style={styles.datePickerOverlay}>
            <View style={styles.datePickerContainer}>
              <View style={styles.datePickerHeader}>
                <View style={styles.datePickerHeaderLeft}>
                  <Text style={styles.datePickerTitle}>اختاري تاريخ النهاية</Text>
                  <TouchableOpacity
                    style={styles.calendarToggle}
                    onPress={() => setCalendarType(calendarType === "hijri" ? "gregorian" : "hijri")}
                  >
                    <Text style={styles.calendarToggleText}>
                      {calendarType === "hijri" ? "ميلادي" : "هجري"}
                    </Text>
                  </TouchableOpacity>
                </View>
                <TouchableOpacity onPress={() => setShowEndPicker(false)} style={styles.datePickerCloseBtn}>
                  <Ionicons name="close" size={24} color="#333" />
                </TouchableOpacity>
              </View>
              <View style={styles.datePickerContent}>
                {calendarType === "hijri" ? (
                  <View style={styles.hijriCalendarContainer}>
                    <Text style={styles.hijriCalendarNote}>
                      التقويم الهجري: اختاري التاريخ من التقويم أدناه
                    </Text>
                    <View style={styles.hijriDateDisplay}>
                      {endDate && (
                        <Text style={styles.hijriDateText}>
                          {formatDateForDisplay(endDate)}
                        </Text>
                      )}
                    </View>
                    <DateTimePicker
                      value={endDate || new Date()}
                      mode="date"
                      display={Platform.OS === "ios" ? "inline" : "default"}
                      onChange={(event, selectedDate) => {
                        if (Platform.OS === "android") {
                          setShowEndPicker(false);
                        }
                        if (selectedDate) {
                          const date = new Date(selectedDate);
                          date.setHours(23, 59, 59, 999);
                          setEndDate(date);
                          if (Platform.OS === "ios") {
                            setShowEndPicker(false);
                          }
                        }
                      }}
                      style={styles.datePicker}
                      themeVariant="light"
                      accentColor={ACCENT}
                      textColor="#333333"
                    />
                  </View>
                ) : (
                  <DateTimePicker
                    value={endDate || new Date()}
                    mode="date"
                    display={Platform.OS === "ios" ? "inline" : "default"}
                    onChange={(event, selectedDate) => {
                      if (Platform.OS === "android") {
                        setShowEndPicker(false);
                      }
                      if (selectedDate) {
                        const date = new Date(selectedDate);
                        date.setHours(23, 59, 59, 999);
                        setEndDate(date);
                        if (Platform.OS === "ios") {
                          setShowEndPicker(false);
                        }
                      }
                    }}
                    style={styles.datePicker}
                    themeVariant="light"
                    accentColor={ACCENT}
                    textColor="#333333"
                  />
                )}
                {Platform.OS === "ios" && (
                  <TouchableOpacity
                    style={styles.datePickerConfirmBtn}
                    onPress={() => setShowEndPicker(false)}
                  >
                    <Text style={styles.datePickerConfirmText}>تم</Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>
          </View>
        </Modal>
      )}

      <OrderSettlementModal
        visible={!!settlementSale}
        sale={settlementSale}
        onClose={() => setSettlementSale(null)}
        onCompleted={() => {
          const id = settlementSale?.id;
          if (!id) return;
          setSettlementSale((prev) => allSales.find((s) => s.id === id) ?? prev);
        }}
      />
    </Modal>
  );
}

// Add Sale Modal Component
function AddSaleModal({
  visible,
  onClose,
  onSave,
}: {
  visible: boolean;
  onClose: () => void;
  onSave: (sale: Omit<Sale, "id" | "createdAt" | "date">) => Promise<void>;
}) {
  const { user } = useAuth();
  const { isAdmin, isExpert } = usePermissions();
  const currentEmployeeId = user?.employeeId || user?.stylistId || user?.id || "";
  
  const [selectedClient, setSelectedClient] = useState<ClientProfile | null>(null);
  const [clientPickerOpen, setClientPickerOpen] = useState(false);
  const [clients, setClients] = useState<ClientProfile[]>([]);
  const [clientSearch, setClientSearch] = useState("");
  const [items, setItems] = useState<SaleItem[]>([]);
  const [itemName, setItemName] = useState("");
  const [itemPrice, setItemPrice] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("cash");
  const [employeeId, setEmployeeId] = useState(isExpert ? currentEmployeeId : "1");
  const [employeePickerOpen, setEmployeePickerOpen] = useState(false);
  const [itemPickerOpen, setItemPickerOpen] = useState(false);
  const [itemSearch, setItemSearch] = useState("");
  const [notes, setNotes] = useState("");
  const [teamEmployees, setTeamEmployees] = useState<Array<{ id: string; name: string }>>([]);
  const [serviceNames, setServiceNames] = useState<string[]>([]);

  useEffect(() => {
    if (visible) {
      const stylistId = user?.stylistId || user?.id;
      if (stylistId) {
        clientsFirebaseApi
          .listClients(stylistId, {})
          .then(setClients)
          .catch(() => setClients([]));
      }
      providerApi.getProfile().then((profile) => {
        const members = (profile.team || []).map((m) => ({
          id: m.id,
          name: m.name,
        }));
        const list =
          members.length > 0
            ? members
            : [{ id: profile.id, name: profile.name }];
        setTeamEmployees(list);
        setServiceNames(
          (profile.servicesWithDuration || []).map((s) => s.name).filter(Boolean)
        );
        if (isExpert && currentEmployeeId) {
          setEmployeeId(currentEmployeeId);
        } else if (list[0]) {
          setEmployeeId(list[0].id);
        }
      });
    } else {
      // Reset form when modal closes
      setSelectedClient(null);
      setItems([]);
      setItemName("");
      setItemPrice("");
      setPaymentMethod("cash");
      setEmployeeId(isExpert && currentEmployeeId ? currentEmployeeId : teamEmployees[0]?.id || "");
      setNotes("");
      setItemSearch("");
    }
  }, [visible, isExpert, currentEmployeeId]);

  const filteredClients = clients.filter(
    (c) =>
      !clientSearch ||
      c.name.toLowerCase().includes(clientSearch.toLowerCase()) ||
      c.phone?.includes(clientSearch)
  );

  const handleAddItem = () => {
    if (!itemName.trim() || !itemPrice.trim()) {
      Alert.alert("خطأ", "يرجى إدخال اسم العنصر والسعر");
      return;
    }

    const price = parseFloat(normalizeArabicDigits(itemPrice));

    if (isNaN(price) || price <= 0) {
      Alert.alert("خطأ", "يرجى إدخال سعر صحيح");
      return;
    }

    const newItem: SaleItem = {
      id: `item_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      type: "service",
      name: itemName.trim(),
      unitPrice: price,
      discount: 0,
      total: price,
      pricingType: "fixed",
      needsFinalPrice: false,
      finalPrice: null,
      finalPriceStatus: OrderItemFinalPriceStatus.NOT_NEEDED,
      finalPriceUpdatedAt: null,
      finalPriceUpdatedBy: null,
      bookingId: null,
    };

    setItems([...items, newItem]);
    setItemName("");
    setItemPrice("");
  };

  const handleRemoveItem = (itemId: string) => {
    setItems(items.filter((i) => i.id !== itemId));
  };

  const handleSave = async () => {
    if (items.length === 0) {
      Alert.alert("خطأ", "يرجى إضافة عنصر واحد على الأقل");
      return;
    }

    const subtotal = items.reduce((sum, item) => sum + item.total, 0);
    const total = subtotal;

    await onSave({
      clientId: selectedClient?.id || null,
      clientName: selectedClient?.name || null,
      appointmentId: null,
      items,
      subtotal,
      discount: 0,
      tax: 0,
      total,
      paymentMethod,
      status: "paid",
      notes: notes.trim() || null,
      employeeId,
      employeeName: teamEmployees.find((e) => e.id === employeeId)?.name,
    });

    // Reset form
    setSelectedClient(null);
    setItems([]);
    setItemName("");
    setItemPrice("");
    setPaymentMethod("cash");
    setEmployeeId("1");
    setNotes("");
  };

  return (
    <>
      <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          style={styles.modalOverlay}
        >
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>إضافة عملية بيع</Text>
              <TouchableOpacity onPress={onClose} style={styles.modalCloseBtn}>
                <Ionicons name="close" size={24} color="#666" />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalBody} showsVerticalScrollIndicator={false}>
              {/* Client Selection */}
              <View style={styles.formSection}>
                <Text style={styles.formLabel}>العميلة</Text>
                <TouchableOpacity
                  style={styles.clientSelectBtn}
                  onPress={() => setClientPickerOpen(true)}
                >
                  <Text style={styles.clientSelectText}>
                    {selectedClient ? selectedClient.name : "اختاري العميلة (اختياري)"}
                  </Text>
                  <Ionicons name="chevron-forward" size={20} color="#666" />
                </TouchableOpacity>
              </View>

              {/* Employee Selection */}
              <View style={styles.formSection}>
                <Text style={styles.formLabel}>الخبيرة</Text>
                <TouchableOpacity
                  style={styles.clientSelectBtn}
                  onPress={() => setEmployeePickerOpen(true)}
                >
                  <Text style={styles.clientSelectText}>
                    {teamEmployees.find((e) => e.id === employeeId)?.name || "اختاري الخبيرة"}
                  </Text>
                  <Ionicons name="chevron-forward" size={20} color="#666" />
                </TouchableOpacity>
              </View>

              {/* Items */}
              <View style={styles.formSection}>
                <Text style={styles.formLabel}>العناصر</Text>

                <TouchableOpacity
                  style={styles.clientSelectBtn}
                  onPress={() => setItemPickerOpen(true)}
                >
                  <Text style={styles.clientSelectText}>
                    {itemName || "اختاري الخدمة"}
                  </Text>
                  <Ionicons name="chevron-forward" size={20} color="#666" />
                </TouchableOpacity>
                
                {itemName && (
                  <View style={styles.itemNameDisplay}>
                    <Text style={styles.itemNameText}>{itemName}</Text>
                    <TouchableOpacity
                      onPress={() => {
                        setItemName("");
                        setItemPrice("");
                      }}
                      style={styles.clearItemBtn}
                    >
                      <Ionicons name="close-circle" size={18} color="#999" />
                    </TouchableOpacity>
                  </View>
                )}

                <View style={styles.itemInputFull}>
                  <Text style={styles.inputLabel}>سعر الخدمة (كل خدمة تُضاف كسطر منفصل)</Text>
                  <TextInput
                    style={styles.input}
                    value={itemPrice}
                    onChangeText={(text) => setItemPrice(normalizeArabicDigits(text))}
                    placeholder="0"
                    keyboardType="numeric"
                    textAlign="right"
                  />
                </View>

                <TouchableOpacity style={styles.addItemBtn} onPress={handleAddItem}>
                  <Ionicons name="add-circle-outline" size={20} color="#fff" />
                  <Text style={styles.addItemBtnText}>إضافة عنصر</Text>
                </TouchableOpacity>

                {items.length > 0 && (
                  <View style={styles.itemsList}>
                    {items.map((item) => (
                      <View key={item.id} style={styles.itemRow}>
                        <View style={styles.itemRowLeft}>
                          <Text style={styles.itemRowName}>{item.name}</Text>
                          <Text style={styles.itemRowDetails}>{formatCurrency(item.total)}</Text>
                        </View>
                        <TouchableOpacity
                          onPress={() => handleRemoveItem(item.id)}
                          style={styles.removeItemBtn}
                        >
                          <Ionicons name="close-circle" size={20} color="#ff4444" />
                        </TouchableOpacity>
                      </View>
                    ))}
                    <View style={styles.totalRow}>
                      <Text style={styles.totalLabel}>الإجمالي:</Text>
                      <Text style={styles.totalValue}>
                        {formatCurrency(items.reduce((sum, item) => sum + item.total, 0))}
                      </Text>
                    </View>
                  </View>
                )}
              </View>

              {/* Payment Method */}
              <View style={styles.formSection}>
                <Text style={styles.formLabel}>طريقة الدفع</Text>
                <View style={styles.pickerContainer}>
                  <Picker
                    selectedValue={paymentMethod}
                    onValueChange={(value) => setPaymentMethod(value as PaymentMethod)}
                    style={styles.picker}
                  >
                    <Picker.Item label={OFF_APP_PAYMENT_LABEL_AR} value="cash" />
                    <Picker.Item label="بطاقة" value="card" />
                    <Picker.Item label="تحويل" value="transfer" />
                    <Picker.Item label="أخرى" value="other" />
                  </Picker>
                </View>
              </View>

              {/* Notes */}
              <View style={styles.formSection}>
                <Text style={styles.formLabel}>ملاحظات (اختياري)</Text>
                <TextInput
                  style={[styles.input, styles.textArea]}
                  value={notes}
                  onChangeText={setNotes}
                  placeholder="أضيفي ملاحظات..."
                  multiline
                  numberOfLines={3}
                  textAlign="right"
                />
              </View>
            </ScrollView>

            <View style={styles.modalFooter}>
              <TouchableOpacity style={styles.cancelBtn} onPress={onClose}>
                <Text style={styles.cancelBtnText}>إلغاء</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.saveBtn} onPress={handleSave}>
                <Text style={styles.saveBtnText}>حفظ</Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Client Picker Modal */}
      <Modal
        visible={clientPickerOpen}
        animationType="slide"
        transparent
        onRequestClose={() => setClientPickerOpen(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>اختيار العميلة</Text>
              <TouchableOpacity
                onPress={() => {
                  setClientPickerOpen(false);
                  setClientSearch("");
                }}
                style={styles.modalCloseBtn}
              >
                <Ionicons name="close" size={24} color="#666" />
              </TouchableOpacity>
            </View>
            <View style={styles.modalBody}>
              <TextInput
                style={styles.searchInput}
                placeholder="ابحث بالاسم أو الجوال"
                value={clientSearch}
                onChangeText={(text) => setClientSearch(normalizeArabicDigits(text))}
                textAlign="right"
              />
              <ScrollView style={{ maxHeight: 400 }}>
                {filteredClients.length === 0 ? (
                  <Text style={styles.emptyText}>لا توجد نتائج</Text>
                ) : (
                  filteredClients.map((client) => (
                    <Pressable
                      key={client.id}
                      onPress={() => {
                        setSelectedClient(client);
                        setClientPickerOpen(false);
                        setClientSearch("");
                      }}
                      style={styles.clientOption}
                    >
                      <Text style={styles.clientOptionName}>{client.name}</Text>
                      {client.phone && (
                        <Text style={styles.clientOptionPhone}>{client.phone}</Text>
                      )}
                    </Pressable>
                  ))
                )}
              </ScrollView>
            </View>
          </View>
        </View>
      </Modal>

      {/* Employee Picker Modal */}
      <Modal
        visible={employeePickerOpen}
        animationType="slide"
        transparent
        onRequestClose={() => setEmployeePickerOpen(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>اختيار الخبيرة</Text>
              <TouchableOpacity
                onPress={() => setEmployeePickerOpen(false)}
                style={styles.modalCloseBtn}
              >
                <Ionicons name="close" size={24} color="#666" />
              </TouchableOpacity>
            </View>
            <View style={styles.modalBody}>
              <ScrollView style={{ maxHeight: 400 }}>
                {teamEmployees.map((emp) => (
                  <Pressable
                    key={emp.id}
                    onPress={() => {
                      setEmployeeId(emp.id);
                      setEmployeePickerOpen(false);
                    }}
                    style={[
                      styles.clientOption,
                      employeeId === emp.id && styles.selectedOption,
                    ]}
                  >
                    <Text style={styles.clientOptionName}>{emp.name}</Text>
                    {employeeId === emp.id && (
                      <Ionicons name="checkmark-circle" size={20} color={NEUTRAL_ICON} />
                    )}
                  </Pressable>
                ))}
              </ScrollView>
            </View>
          </View>
        </View>
      </Modal>

      {/* Item Picker Modal */}
      <Modal
        visible={itemPickerOpen}
        animationType="slide"
        transparent
        onRequestClose={() => {
          setItemPickerOpen(false);
          setItemSearch("");
        }}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>اختيار الخدمة</Text>
              <TouchableOpacity
                onPress={() => {
                  setItemPickerOpen(false);
                  setItemSearch("");
                }}
                style={styles.modalCloseBtn}
              >
                <Ionicons name="close" size={24} color="#666" />
              </TouchableOpacity>
            </View>
            <View style={styles.modalBody}>
              <TextInput
                style={styles.searchInput}
                placeholder="ابحث عن خدمة أو أدخلي اسم جديد"
                value={itemSearch}
                onChangeText={(text) => setItemSearch(normalizeArabicDigits(text))}
                textAlign="right"
              />

              {(() => {
                const filtered = serviceNames.filter(
                  (s) => !itemSearch || s.toLowerCase().includes(itemSearch.toLowerCase())
                );

                if (filtered.length === 0 && itemSearch) {
                  return (
                    <View style={{ padding: 20, alignItems: "center" }}>
                      <Text style={styles.emptyText}>لا توجد نتائج</Text>
                      <Pressable
                        onPress={() => {
                          setItemName(itemSearch);
                          setItemPickerOpen(false);
                          setItemSearch("");
                        }}
                        style={[styles.clientOption, styles.newItemOption, { marginTop: 12 }]}
                      >
                        <Ionicons name="add-circle-outline" size={20} color={NEUTRAL_ICON} />
                        <Text style={styles.clientOptionName}>إضافة "{itemSearch}" كخدمة جديدة</Text>
                      </Pressable>
                    </View>
                  );
                }

                if (filtered.length === 0) {
                  return (
                    <View style={{ padding: 20, alignItems: "center" }}>
                      <Text style={styles.emptyText}>لا توجد خدمات مسجّلة</Text>
                    </View>
                  );
                }

                return (
                  <ScrollView
                    style={{ maxHeight: 400 }}
                    showsVerticalScrollIndicator={true}
                    nestedScrollEnabled={true}
                    contentContainerStyle={{ paddingBottom: 20 }}
                  >
                    {filtered.map((service) => (
                      <Pressable
                        key={service}
                        onPress={() => {
                          setItemName(service);
                          setItemPickerOpen(false);
                          setItemSearch("");
                        }}
                        style={styles.clientOption}
                      >
                        <Text style={styles.clientOptionName}>{service}</Text>
                      </Pressable>
                    ))}
                    {itemSearch &&
                      !filtered.some((s) => s.toLowerCase() === itemSearch.toLowerCase()) && (
                        <Pressable
                          onPress={() => {
                            setItemName(itemSearch);
                            setItemPickerOpen(false);
                            setItemSearch("");
                          }}
                          style={[styles.clientOption, styles.newItemOption, { marginTop: 8 }]}
                        >
                          <Ionicons name="add-circle-outline" size={20} color={NEUTRAL_ICON} />
                          <Text style={styles.clientOptionName}>إضافة "{itemSearch}" كخدمة جديدة</Text>
                        </Pressable>
                      )}
                  </ScrollView>
                );
              })()}
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  calendarPickerOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "center",
    alignItems: "center",
    padding: 16,
  },
  calendarModalContent: {
    width: "100%",
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 16,
    maxWidth: 400,
    overflow: "hidden",
    alignSelf: "center",
  },
  calendarLtrWrap: {
    width: "100%",
    alignItems: "stretch",
    overflow: "hidden",
  },
  calendarWidget: {
    width: "100%",
    alignSelf: "center",
  },
  calendarModalTitleRow: {
    width: "100%",
    direction: "ltr",
    alignItems: "flex-end",
    marginBottom: 16,
  },
  calendarModalTitle: {
    fontFamily: "NotoNaskhArabic_700Bold",
    fontSize: 18,
    color: "#333",
    textAlign: "right",
    writingDirection: "rtl",
  },
  calendarModalActions: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 16,
    gap: 12,
  },
  calendarBtnCancel: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 8,
    backgroundColor: "#f5f5f5",
    alignItems: "center",
  },
  calendarBtnCancelText: {
    fontFamily: "NotoNaskhArabic_600SemiBold",
    color: "#666",
  },
  calendarBtnConfirm: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 8,
    backgroundColor: ACCENT,
    alignItems: "center",
  },
  calendarBtnConfirmText: {
    fontFamily: "NotoNaskhArabic_600SemiBold",
    color: "#fff",
  },
  container: {
    flex: 1,
    backgroundColor: SALES_SCREEN_BG,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: SALES_SCREEN_BG,
  },
  content: {
    padding: 16,
  },
  contentLoadingBox: {
    minHeight: 220,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 48,
  },
  filterContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 20,
  },
  filterCalendarBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: "#fff",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  filterCalendarBtnActive: {
    backgroundColor: "rgba(152, 132, 180, 0.15)",
  },
  summaryPanel: {
    flexDirection: "row",
    alignItems: "stretch",
    backgroundColor: "#fff",
    borderRadius: 16,
    paddingVertical: 14,
    paddingHorizontal: 8,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: SALES_CARD_BORDER,
    ...SALES_CARD_SHADOW,
  },
  summaryMetric: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 4,
  },
  summaryDivider: {
    width: 1,
    backgroundColor: SALES_CARD_BORDER,
    marginVertical: 4,
  },
  summaryCardLabel: {
    fontFamily: "NotoNaskhArabic_400Regular",
    fontSize: 12,
    color: DS.textSecondary,
    marginBottom: 6,
    textAlign: "center",
  },
  summaryCardValue: {
    fontFamily: "NotoNaskhArabic_700Bold",
    fontSize: 17,
    color: DS.textPrimary,
    textAlign: "center",
  },
  summaryCardValueHighlight: {
    fontFamily: "NotoNaskhArabic_700Bold",
    fontSize: 17,
    color: DS.textPrimary,
    textAlign: "center",
  },
  chartCard: {
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 16,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: SALES_CARD_BORDER,
    ...SALES_CARD_SHADOW,
  },
  chartTitle: {
    fontFamily: "NotoNaskhArabic_700Bold",
    fontSize: 18,
    color: "#333333",
    marginBottom: 16,
  },
  chartContainer: {
    alignItems: "center",
  },
  chartStyle: {
    borderRadius: 12,
    marginVertical: 8,
  },
  salesListContainer: {
    marginTop: 8,
  },
  sectionHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    marginBottom: 16,
  },
  sectionTitle: {
    flex: 1,
    fontFamily: "NotoNaskhArabic_700Bold",
    fontSize: 18,
    color: "#333333",
    textAlign: "right",
    writingDirection: "rtl",
  },
  emptyContainer: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 80,
    gap: 12,
  },
  emptyText: {
    fontFamily: "NotoNaskhArabic_600SemiBold",
    fontSize: 16,
    color: "#555",
  },
  logCardSpacing: {
    marginBottom: 12,
  },
  saleCard: {
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    ...SALES_CARD_SHADOW,
  },
  saleCardCancelled: {
    backgroundColor: "#F3F3F4",
    borderWidth: 1,
    borderColor: "#E0E0E0",
    opacity: 0.92,
  },
  saleClientNameCancelled: {
    color: "#6B6B6B",
  },
  saleDateCancelled: {
    color: "#9E9E9E",
  },
  saleAmountCancelled: {
    color: "#8A8A8A",
  },
  cancelledStatusPill: {
    alignSelf: "stretch",
    backgroundColor: "#E8E8EA",
    marginBottom: 10,
  },
  cancelledStatusPillText: {
    color: "#616161",
    textAlign: "center",
  },
  saleCardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 12,
    marginBottom: 10,
  },
  saleCardHeaderMain: {
    flex: 1,
    minWidth: 0,
    gap: 4,
    direction: "ltr",
    alignItems: "flex-end",
    alignSelf: "stretch",
  },
  saleClientRow: {
    maxWidth: "100%",
    alignSelf: "stretch",
    justifyContent: "flex-start",
  },
  saleClientName: {
    fontFamily: "NotoNaskhArabic_700Bold",
    fontSize: 18,
    color: "#333333",
    textAlign: "right",
    writingDirection: "rtl",
  },
  saleDate: {
    fontFamily: "NotoNaskhArabic_500Medium",
    fontSize: 13,
    color: "#666",
    textAlign: "right",
    writingDirection: "rtl",
    width: "100%",
  },
  saleAmountWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    direction: "ltr",
    alignSelf: "flex-start",
    flexShrink: 0,
  },
  saleAmountPaidIcon: {
    marginTop: -3,
  },
  saleAmountRow: {
    alignSelf: "flex-start",
    flexShrink: 0,
  },
  saleAmount: {
    fontFamily: "NotoNaskhArabic_700Bold",
    fontSize: 18,
    color: DS.textPrimary,
  },
  outstandingAmount: {
    fontFamily: "NotoNaskhArabic_500Medium",
    fontSize: 12,
    color: DS.textSecondary,
    marginTop: 4,
    textAlign: "right",
  },
  statusRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "flex-start",
    gap: 8,
    marginBottom: 12,
    alignSelf: "stretch",
  },
  statusPill: {
    flexGrow: 1,
    flexBasis: "45%",
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
    backgroundColor: CHIP_IDLE_BG,
    borderColor: CHIP_IDLE_BORDER,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 36,
  },
  statusPillFull: {
    flexBasis: "100%",
  },
  statusPillInner: {
    width: "100%",
    alignItems: "center",
    justifyContent: "center",
  },
  statusPillText: {
    fontFamily: "NotoNaskhArabic_500Medium",
    fontSize: 12,
    lineHeight: 17,
    alignSelf: "center",
    maxWidth: "100%",
  },
  statusPillTextCentered: {
    textAlign: "center",
    writingDirection: "rtl",
  },
  statusPillNeutral: {
    backgroundColor: CHIP_IDLE_BG,
    borderColor: CHIP_IDLE_BORDER,
  },
  statusPillTextNeutral: {
    color: DS.textSecondary,
  },
  statusPillDone: {
    backgroundColor: "#e8f5e9",
    borderColor: "#c8e6c9",
  },
  statusPillTextDone: {
    color: "#2e7d32",
  },
  statusPillPending: {
    backgroundColor: CHIP_IDLE_BG,
    borderColor: CHIP_IDLE_BORDER,
  },
  statusPillTextPending: {
    color: "#e65100",
  },
  statusPillAttention: {
    backgroundColor: CHIP_IDLE_BG,
    borderColor: CHIP_IDLE_BORDER,
  },
  statusPillTextAttention: {
    color: "#333333",
    fontFamily: "NotoNaskhArabic_600SemiBold",
  },
  collapsibleDetails: {
    marginTop: 4,
  },
  detailsToggle: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 14,
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: SALES_CARD_BORDER,
    marginBottom: 10,
    ...SALES_CARD_SHADOW,
  },
  detailsToggleContent: {
    flex: 1,
    direction: "ltr",
    alignItems: "flex-end",
    alignSelf: "stretch",
  },
  detailsToggleText: {
    fontFamily: "NotoNaskhArabic_600SemiBold",
    fontSize: 14,
    color: DS.textPrimary,
    textAlign: "right",
    writingDirection: "rtl",
    width: "100%",
  },
  bookingLink: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 8,
    paddingVertical: 8,
    paddingHorizontal: 12,
    backgroundColor: SUBTLE_FILL,
    borderRadius: 8,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: SUBTLE_BORDER,
  },
  bookingLinkText: {
    fontFamily: "NotoNaskhArabic_500Medium",
    fontSize: 13,
    color: DS.textPrimary,
    flexShrink: 1,
    flexWrap: "wrap",
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    backgroundColor: CHIP_IDLE_BG,
    borderWidth: 1,
    borderColor: CHIP_IDLE_BORDER,
  },
  statusBadgePaid: {
    backgroundColor: "#e8f4ff",
    borderWidth: 1,
    borderColor: "#b3d9ff",
  },
  statusText: {
    fontFamily: "NotoNaskhArabic_500Medium",
    fontSize: 12,
    color: NEUTRAL_ICON,
  },
  statusTextPaid: {
    color: "#2e7d32",
  },
  paymentBadgePartial: {
    backgroundColor: "#fff8e1",
    borderWidth: 1,
    borderColor: "#ffcc80",
  },
  paymentTextPartial: {
    color: "#e65100",
  },
  paymentBadgeDue: {
    backgroundColor: "#ffebee",
    borderWidth: 1,
    borderColor: "#ef9a9a",
  },
  paymentTextDue: {
    color: "#c62828",
  },
  orderStatusBadgesRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "flex-end",
    alignItems: "center",
    gap: 6,
    maxWidth: 200,
  },
  paymentStatusBadge: {},
  pricingRollupBadgeOk: {
    backgroundColor: "#e8f5e9",
    borderWidth: 1,
    borderColor: "#a5d6a7",
  },
  pricingRollupBadgeAttention: {
    backgroundColor: "#fff8e1",
    borderWidth: 1,
    borderColor: "#ffcc80",
  },
  pricingRollupBadgeNeutral: {
    backgroundColor: "#f5f5f5",
    borderWidth: 1,
    borderColor: "#f5f5f5",
  },
  pricingRollupTextOk: {
    color: "#1b5e20",
  },
  pricingRollupTextAttention: {
    color: "#e65100",
  },
  paidPricingNote: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    marginBottom: 10,
    padding: 10,
    backgroundColor: "#fafafa",
    borderRadius: 8,
    borderWidth: 1,
    borderColor: SALES_CARD_BORDER,
  },
  paidPricingNoteText: {
    flex: 1,
    fontFamily: "NotoNaskhArabic_400Regular",
    fontSize: 12,
    color: DS.textSecondary,
    textAlign: "right",
    lineHeight: 18,
  },
  saleItemStatusHint: {
    fontFamily: "NotoNaskhArabic_400Regular",
    fontSize: 11,
    color: DS.textTertiary,
    marginTop: 3,
    textAlign: "right",
    writingDirection: "rtl",
    width: "100%",
  },
  saleItemStatusHintAttention: {
    color: "#e65100",
    fontFamily: "NotoNaskhArabic_500Medium",
  },
  linePricingChipRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    marginTop: 4,
  },
  linePricingChip: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    alignSelf: "flex-end",
  },
  linePricingChipTitle: {
    fontFamily: "NotoNaskhArabic_500Medium",
    fontSize: 11,
  },
  linePricingChipWarning: {
    backgroundColor: "#fff3e0",
    borderWidth: 1,
    borderColor: "#ffb74d",
  },
  linePricingChipTitleWarning: {
    color: "#e65100",
  },
  linePricingChipTitleInfo: {
    color: "#1565c0",
  },
  linePricingChipTitleSuccess: {
    color: "#1b5e20",
  },
  linePricingChipTitleMuted: {
    color: "#616161",
  },
  linePricingChipInfo: {
    backgroundColor: "#e3f2fd",
    borderWidth: 1,
    borderColor: "#90caf9",
  },
  linePricingChipSuccess: {
    backgroundColor: "#e8f5e9",
    borderWidth: 1,
    borderColor: "#a5d6a7",
  },
  linePricingChipMuted: {
    backgroundColor: "#f5f5f5",
    borderWidth: 1,
    borderColor: "#e0e0e0",
  },
  saleItems: {
    marginBottom: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: "#f0f0f0",
  },
  saleItemsEmbedded: {
    gap: 0,
    alignSelf: "stretch",
    width: "100%",
  },
  saleItemRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    direction: "ltr",
    alignSelf: "stretch",
    gap: 12,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "#ececec",
  },
  saleItemRowLast: {
    borderBottomWidth: 0,
    paddingBottom: 0,
  },
  saleItemPriceAmount: {
    fontFamily: "NotoNaskhArabic_600SemiBold",
    fontSize: 14,
    color: DS.textPrimary,
  },
  saleItemPriceRow: {
    alignSelf: "flex-start",
    flexShrink: 0,
  },
  saleItemTextCol: {
    flex: 1,
    direction: "ltr",
    alignItems: "flex-end",
    alignSelf: "stretch",
    gap: 2,
  },
  saleItemMeta: {
    fontFamily: "NotoNaskhArabic_400Regular",
    fontSize: 11,
    color: "#888",
    marginTop: 2,
    textAlign: "right",
    writingDirection: "rtl",
    width: "100%",
  },
  saleItemName: {
    fontFamily: "NotoNaskhArabic_600SemiBold",
    fontSize: 14,
    color: "#333",
    textAlign: "right",
    writingDirection: "rtl",
    width: "100%",
  },
  saleItemPrice: {
    fontFamily: "NotoNaskhArabic_500Medium",
    fontSize: 13,
    color: "#666",
    marginRight: 8,
  },
  orderDetailsRoot: {
    gap: 10,
    marginTop: 4,
    alignSelf: "stretch",
  },
  orderDetailCard: {
    backgroundColor: "#fff",
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: SALES_CARD_BORDER,
    alignSelf: "stretch",
    ...SALES_CARD_SHADOW,
  },
  orderDetailSectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-start",
    alignSelf: "stretch",
    gap: 8,
    marginBottom: 8,
  },
  orderDetailSectionTitle: {
    fontFamily: "NotoNaskhArabic_700Bold",
    fontSize: 15,
    color: DS.textPrimary,
    textAlign: "right",
  },
  orderDetailRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-start",
    alignSelf: "stretch",
    gap: 12,
    paddingVertical: 11,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "#ececec",
  },
  orderDetailRowLast: {
    borderBottomWidth: 0,
    paddingBottom: 0,
  },
  orderDetailLabel: {
    fontFamily: "NotoNaskhArabic_400Regular",
    fontSize: 13,
    color: DS.textSecondary,
    textAlign: "right",
    flexShrink: 0,
  },
  orderDetailValue: {
    fontFamily: "NotoNaskhArabic_600SemiBold",
    fontSize: 14,
    color: DS.textPrimary,
    textAlign: "right",
    writingDirection: "rtl",
  },
  orderDetailValueWrap: {
    flexShrink: 1,
    alignItems: "flex-end",
    alignSelf: "flex-start",
  },
  orderDetailValueHighlight: {
    fontFamily: "NotoNaskhArabic_700Bold",
    fontSize: 15,
  },
  orderDetailValueDanger: {
    color: "#c62828",
  },
  orderDetailValueSuccess: {
    color: "#2e7d32",
  },
  orderDetailValueMuted: {
    color: DS.textSecondary,
  },
  orderDetailSubsection: {
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: "#ececec",
    alignSelf: "stretch",
    width: "100%",
  },
  orderDetailSubsectionTitleWrap: {
    width: "100%",
    direction: "ltr",
    alignItems: "flex-end",
    alignSelf: "stretch",
    marginBottom: 6,
  },
  orderDetailSubsectionTitle: {
    fontFamily: "NotoNaskhArabic_600SemiBold",
    fontSize: 12,
    color: DS.textSecondary,
    textAlign: "right",
    writingDirection: "rtl",
    width: "100%",
    letterSpacing: 0.2,
  },
  orderFinancialBar: {
    flexDirection: "row",
    alignItems: "stretch",
    backgroundColor: "#fafafa",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#f0f0f0",
    marginBottom: 4,
    overflow: "hidden",
  },
  orderFinancialMetric: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 12,
    paddingHorizontal: 8,
    gap: 4,
  },
  orderFinancialDivider: {
    width: StyleSheet.hairlineWidth,
    backgroundColor: "#e8e8e8",
    marginVertical: 10,
  },
  orderFinancialLabel: {
    fontFamily: "NotoNaskhArabic_400Regular",
    fontSize: 11,
    color: DS.textSecondary,
    textAlign: "center",
    alignSelf: "stretch",
  },
  orderFinancialAmount: {
    fontFamily: "NotoNaskhArabic_700Bold",
    fontSize: 15,
    color: DS.textPrimary,
    textAlign: "center",
  },
  orderFinancialAmountRow: {
    alignSelf: "center",
    justifyContent: "center",
  },
  orderDetailNotice: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "flex-start",
    gap: 8,
    padding: 12,
    backgroundColor: "#fafafa",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: SALES_CARD_BORDER,
    alignSelf: "stretch",
  },
  orderDetailNoticeText: {
    flex: 1,
    fontFamily: "NotoNaskhArabic_400Regular",
    fontSize: 12,
    color: DS.textSecondary,
    textAlign: "right",
    lineHeight: 18,
  },
  orderBookingRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    direction: "ltr",
    gap: 10,
    paddingVertical: 10,
    paddingHorizontal: 12,
    backgroundColor: "#fafafa",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: SALES_CARD_BORDER,
    alignSelf: "stretch",
  },
  orderBookingTextCol: {
    flex: 1,
    gap: 2,
    direction: "ltr",
    alignItems: "flex-end",
    alignSelf: "stretch",
  },
  orderBookingLabel: {
    fontFamily: "NotoNaskhArabic_400Regular",
    fontSize: 11,
    color: DS.textSecondary,
    textAlign: "right",
    writingDirection: "rtl",
    width: "100%",
  },
  orderBookingValue: {
    fontFamily: "NotoNaskhArabic_500Medium",
    fontSize: 12,
    color: DS.textPrimary,
    textAlign: "right",
    writingDirection: "ltr",
    width: "100%",
  },
  ledgerCardCompact: {
    paddingVertical: 10,
    paddingHorizontal: 12,
    backgroundColor: "#fafafa",
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#f0f0f0",
    marginBottom: 8,
    alignItems: "stretch",
  },
  ledgerCardCompactOk: {
    backgroundColor: "#f1f8f1",
    borderColor: "#c8e6c9",
  },
  ledgerCardCompactPending: {
    backgroundColor: "#FFF8E6",
    borderColor: "#F0E0B0",
  },
  ledgerCardCompactSettlement: {
    backgroundColor: "#F3F0F8",
    borderColor: "#E0D8EC",
  },
  ledgerCardCompactTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    direction: "ltr",
    gap: 12,
    alignSelf: "stretch",
  },
  ledgerCardCompactTitle: {
    fontFamily: "NotoNaskhArabic_600SemiBold",
    fontSize: 13,
    color: DS.textPrimary,
    flex: 1,
    textAlign: "right",
    writingDirection: "rtl",
  },
  ledgerAmountRow: {
    alignSelf: "flex-start",
  },
  ledgerCardCompactAmount: {
    fontFamily: "NotoNaskhArabic_700Bold",
    fontSize: 14,
    color: DS.textPrimary,
  },
  ledgerCardCompactMetaWrap: {
    alignSelf: "stretch",
    direction: "ltr",
    alignItems: "flex-end",
    marginTop: 4,
  },
  ledgerCardCompactMeta: {
    fontFamily: "NotoNaskhArabic_400Regular",
    fontSize: 11,
    color: DS.textSecondary,
    textAlign: "right",
    writingDirection: "rtl",
    width: "100%",
  },
  ledgerCardCompactMetaOk: {
    fontFamily: "NotoNaskhArabic_400Regular",
    fontSize: 11,
    color: "#2e7d32",
    textAlign: "right",
    marginTop: 4,
  },
  ledgerEmptyRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-start",
    gap: 8,
    paddingVertical: 14,
    alignSelf: "stretch",
  },
  ledgerEmptyCompact: {
    fontFamily: "NotoNaskhArabic_400Regular",
    fontSize: 13,
    color: "#aaa",
    textAlign: "right",
  },
  cashConfirmCard: {
    gap: 12,
  },
  cashConfirmHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    direction: "ltr",
    gap: 12,
    alignSelf: "stretch",
  },
  cashConfirmHeaderText: {
    flex: 1,
    direction: "ltr",
    alignItems: "flex-end",
    alignSelf: "stretch",
  },
  cashConfirmAmount: {
    fontFamily: "NotoNaskhArabic_700Bold",
    fontSize: 16,
    color: DS.textPrimary,
    flexShrink: 0,
  },
  legacyOrderBanner: {
    marginBottom: 10,
    padding: 10,
    backgroundColor: "#f5f5f5",
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#f5f5f5",
  },
  legacyOrderBannerText: {
    fontFamily: "NotoNaskhArabic_400Regular",
    fontSize: 12,
    color: NEUTRAL_ICON,
    textAlign: "right",
    lineHeight: 18,
  },
  orderSummary: {
    marginTop: 4,
    marginBottom: 8,
    padding: 12,
    backgroundColor: "#fafafa",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: SALES_CARD_BORDER,
  },
  orderSummaryAccent: {
    color: "#c62828",
  },
  orderSummaryTitle: {
    fontFamily: "NotoNaskhArabic_700Bold",
    fontSize: 16,
    color: "#333333",
    marginBottom: 12,
  },
  orderSummaryRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  orderSummaryLabel: {
    fontFamily: "NotoNaskhArabic_500Medium",
    fontSize: 14,
    color: "#666",
    textAlign: "right",
  },
  orderSummaryValue: {
    fontFamily: "NotoNaskhArabic_600SemiBold",
    fontSize: 14,
    color: "#333",
    textAlign: "right",
  },
  orderSummaryTotal: {
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: NEUTRAL_BORDER,
    marginBottom: 4,
  },
  orderSummaryTotalLabel: {
    fontFamily: "NotoNaskhArabic_700Bold",
    fontSize: 16,
    color: "#333333",
  },
  orderSummaryTotalValue: {
    fontFamily: "NotoNaskhArabic_700Bold",
    fontSize: 18,
    color: DS.textPrimary,
  },
  orderSummaryOutstanding: {
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: SALES_CARD_BORDER,
    backgroundColor: "#fff",
    padding: 8,
    borderRadius: 8,
    marginBottom: 0,
  },
  orderSummaryOutstandingLabel: {
    fontFamily: "NotoNaskhArabic_700Bold",
    fontSize: 15,
    color: DS.textPrimary,
  },
  orderSummaryOutstandingValue: {
    fontFamily: "NotoNaskhArabic_700Bold",
    fontSize: 16,
    color: DS.primaryDark,
  },
  orderPaymentSubtitle: {
    fontFamily: "NotoNaskhArabic_700Bold",
    fontSize: 14,
    color: "#333333",
    marginTop: 12,
    marginBottom: 8,
    textAlign: "right",
  },
  orderPaymentOutstandingValue: {
    color: "#c62828",
    fontFamily: "NotoNaskhArabic_600SemiBold",
    fontSize: 14,
  },
  cashConfirmSection: {
    marginTop: 0,
    padding: 0,
    backgroundColor: "transparent",
    borderRadius: 0,
    borderWidth: 0,
    borderColor: "transparent",
  },
  cashConfirmTitle: {
    fontFamily: "NotoNaskhArabic_700Bold",
    fontSize: 14,
    color: DS.textPrimary,
    textAlign: "right",
    writingDirection: "rtl",
    width: "100%",
  },
  cashConfirmButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: ACCENT,
    paddingVertical: 12,
    borderRadius: 10,
  },
  cashConfirmButtonDisabled: {
    opacity: 0.7,
  },
  cashConfirmButtonText: {
    fontFamily: "NotoNaskhArabic_700Bold",
    fontSize: 15,
    color: "#fff",
  },
  ledgerHint: {
    fontFamily: "NotoNaskhArabic_400Regular",
    fontSize: 12,
    color: "#666",
    textAlign: "right",
    marginBottom: 10,
    lineHeight: 18,
  },
  ledgerCard: {
    marginBottom: 10,
    padding: 12,
    backgroundColor: "#fff",
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#f5f5f5",
  },
  ledgerCardCashDone: {
    borderColor: "#c8e6c9",
    backgroundColor: "#e8f5e9",
  },
  ledgerCardTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 8,
  },
  ledgerCardTitle: {
    fontFamily: "NotoNaskhArabic_700Bold",
    fontSize: 14,
    color: "#333333",
    flex: 1,
    textAlign: "right",
  },
  ledgerCardAmount: {
    fontFamily: "NotoNaskhArabic_700Bold",
    fontSize: 15,
    color: DS.textPrimary,
  },
  ledgerCardMeta: {
    fontFamily: "NotoNaskhArabic_400Regular",
    fontSize: 12,
    color: "#666",
    textAlign: "right",
    marginTop: 6,
  },
  ledgerEmpty: {
    fontFamily: "NotoNaskhArabic_400Regular",
    fontSize: 12,
    color: "#999",
    textAlign: "right",
    marginBottom: 8,
  },
  settlementButton: {
    marginTop: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: "#fff",
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: SALES_CARD_BORDER,
    ...SALES_CARD_SHADOW,
  },
  settlementButtonDisabled: {
    backgroundColor: "#e8e8ec",
    borderWidth: 0,
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 0,
  },
  settlementButtonText: {
    fontFamily: "NotoNaskhArabic_600SemiBold",
    fontSize: 14,
    color: DS.textPrimary,
  },
  settlementButtonTextDisabled: {
    color: "#9a9a9f",
  },
  settlementDisabledHint: {
    marginTop: 6,
    fontFamily: "NotoNaskhArabic_400Regular",
    fontSize: 12,
    color: DS.textSecondary,
    textAlign: "right",
    lineHeight: 18,
    alignSelf: "stretch",
  },
  settlementStatusBanner: {
    marginTop: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-start",
    gap: 6,
    backgroundColor: "#FFF8E6",
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  settlementStatusBannerText: {
    flex: 1,
    fontFamily: "NotoNaskhArabic_500Medium",
    fontSize: 12,
    color: "#7A5200",
    textAlign: "right",
    lineHeight: 17,
  },
  saleFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: "#f0f0f0",
  },
  saleFooterLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  salePaymentMethod: {
    fontFamily: "NotoNaskhArabic_500Medium",
    fontSize: 13,
    color: "#666",
    textAlign: "right",
  },
  saleEmployee: {
    fontFamily: "NotoNaskhArabic_500Medium",
    fontSize: 13,
    color: "#666",
    textAlign: "right",
  },
  toolbarIconBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: "#fff",
    justifyContent: "center",
    alignItems: "center",
    flexShrink: 0,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  toolbarIconBtnPressed: {
    opacity: 0.88,
    backgroundColor: "rgba(152, 132, 180, 0.15)",
  },
  addBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: ACCENT,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
  },
  addBtnText: {
    fontFamily: "NotoNaskhArabic_600SemiBold",
    fontSize: 14,
    color: "#fff",
  },
  logCard: {
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: SALES_CARD_BORDER,
    shadowColor: "#000",
    shadowOpacity: 0.05,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 4,
    elevation: 2,
  },
  logCardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 12,
  },
  logCardHeaderLeft: {
    flex: 1,
  },
  logCardClient: {
    fontFamily: "NotoNaskhArabic_700Bold",
    fontSize: 16,
    color: "#333333",
    marginBottom: 4,
    textAlign: "right",
  },
  logCardDate: {
    fontFamily: "NotoNaskhArabic_400Regular",
    fontSize: 12,
    color: "#666",
    textAlign: "right",
  },
  logCardHeaderRight: {
    alignItems: "flex-end",
    marginRight: 12,
  },
  logCardAmount: {
    fontFamily: "NotoNaskhArabic_700Bold",
    fontSize: 18,
    color: DS.textPrimary,
    marginBottom: 6,
    textAlign: "right",
  },
  logCardItems: {
    marginBottom: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: "#f0f0f0",
  },
  logCardItem: {
    marginBottom: 8,
  },
  logCardItemRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
  },
  logCardItemTextCol: {
    flex: 1,
    marginLeft: 8,
  },
  logCardItemName: {
    fontFamily: "NotoNaskhArabic_600SemiBold",
    fontSize: 14,
    color: "#333",
    marginBottom: 4,
    textAlign: "right",
  },
  logCardItemDetails: {
    fontFamily: "NotoNaskhArabic_400Regular",
    fontSize: 12,
    color: "#666",
    textAlign: "right",
  },
  logCardItemMeta: {
    fontFamily: "NotoNaskhArabic_400Regular",
    fontSize: 11,
    color: "#888",
    marginTop: 2,
    textAlign: "right",
  },
  logCardFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: "#f0f0f0",
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "flex-end",
  },
  modalContent: {
    backgroundColor: "#fff",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: "90%",
    paddingBottom: Platform.OS === "ios" ? 34 : 16,
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#f0f0f0",
  },
  modalTitle: {
    fontFamily: "NotoNaskhArabic_700Bold",
    fontSize: 20,
    color: "#333333",
    textAlign: "right",
  },
  modalCloseBtn: {
    padding: 4,
  },
  modalBody: {
    padding: 16,
  },
  modalFooter: {
    flexDirection: "row",
    gap: 12,
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: "#f0f0f0",
  },
  formSection: {
    marginBottom: 20,
  },
  formLabel: {
    fontFamily: "NotoNaskhArabic_600SemiBold",
    fontSize: 14,
    color: "#333333",
    marginBottom: 8,
    textAlign: "right",
  },
  clientSelectBtn: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 14,
    backgroundColor: NEUTRAL_BG,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#f5f5f5",
  },
  clientSelectText: {
    fontFamily: "NotoNaskhArabic_500Medium",
    fontSize: 14,
    color: "#333",
    textAlign: "right",
  },
  pickerContainer: {
    backgroundColor: NEUTRAL_BG,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#f5f5f5",
    overflow: "hidden",
  },
  picker: {
    width: "100%",
  },
  itemTypeSelector: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 12,
  },
  itemTypeBtn: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#f5f5f5",
    backgroundColor: "#fff",
    alignItems: "center",
  },
  itemTypeBtnActive: {
    backgroundColor: NEUTRAL_BG,
    borderColor: ACCENT,
  },
  itemTypeBtnText: {
    fontFamily: "NotoNaskhArabic_500Medium",
    fontSize: 14,
    color: "#666",
  },
  itemTypeBtnTextActive: {
    color: DS.textPrimary,
    fontFamily: "NotoNaskhArabic_600SemiBold",
  },
  servicePickerContainer: {
    backgroundColor: NEUTRAL_BG,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#f5f5f5",
    overflow: "hidden",
    marginBottom: 12,
  },
  itemInputRow: {
    flexDirection: "row",
    gap: 12,
    marginBottom: 12,
  },
  itemInputFull: {
    marginBottom: 12,
  },
  itemInput: {
    flex: 1,
  },
  inputLabel: {
    fontFamily: "NotoNaskhArabic_500Medium",
    fontSize: 12,
    color: "#666",
    marginBottom: 6,
    textAlign: "right",
  },
  input: {
    backgroundColor: NEUTRAL_BG,
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: "#f5f5f5",
    fontFamily: "NotoNaskhArabic_500Medium",
    fontSize: 14,
    color: "#333",
  },
  textArea: {
    minHeight: 80,
    textAlignVertical: "top",
  },
  addItemBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: ACCENT,
    paddingVertical: 12,
    borderRadius: 12,
    marginBottom: 12,
  },
  addItemBtnText: {
    fontFamily: "NotoNaskhArabic_600SemiBold",
    fontSize: 14,
    color: "#fff",
  },
  itemsList: {
    marginTop: 12,
    padding: 12,
    backgroundColor: NEUTRAL_BG,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#f5f5f5",
  },
  itemRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: NEUTRAL_BORDER,
  },
  itemRowLeft: {
    flex: 1,
  },
  itemRowName: {
    fontFamily: "NotoNaskhArabic_600SemiBold",
    fontSize: 14,
    color: "#333",
    marginBottom: 4,
    textAlign: "right",
  },
  itemRowDetails: {
    fontFamily: "NotoNaskhArabic_400Regular",
    fontSize: 12,
    color: "#666",
    textAlign: "right",
  },
  removeItemBtn: {
    padding: 4,
  },
  totalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 2,
    borderTopColor: NEUTRAL_BORDER,
  },
  totalLabel: {
    fontFamily: "NotoNaskhArabic_700Bold",
    fontSize: 16,
    color: "#333333",
  },
  totalValue: {
    fontFamily: "NotoNaskhArabic_700Bold",
    fontSize: 18,
    color: DS.textPrimary,
  },
  cancelBtn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#f5f5f5",
    backgroundColor: "#fff",
    alignItems: "center",
  },
  cancelBtnText: {
    fontFamily: "NotoNaskhArabic_600SemiBold",
    fontSize: 14,
    color: "#666",
  },
  saveBtn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 12,
    backgroundColor: ACCENT,
    alignItems: "center",
  },
  saveBtnText: {
    fontFamily: "NotoNaskhArabic_600SemiBold",
    fontSize: 14,
    color: "#fff",
  },
  searchRow: {
    marginBottom: 12,
  },
  searchInput: {
    backgroundColor: NEUTRAL_BG,
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: "#f5f5f5",
    fontFamily: "NotoNaskhArabic_500Medium",
    fontSize: 14,
    color: "#333",
  },
  dateRangeContainer: {
    marginBottom: 16,
    padding: 12,
    backgroundColor: NEUTRAL_BG,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#f5f5f5",
  },
  dateRangeLabel: {
    fontFamily: "NotoNaskhArabic_600SemiBold",
    fontSize: 14,
    color: "#333333",
    marginBottom: 8,
    textAlign: "right",
  },
  dateRangeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  dateBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    padding: 12,
    backgroundColor: "#fff",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#f5f5f5",
  },
  dateBtnText: {
    fontFamily: "NotoNaskhArabic_500Medium",
    fontSize: 14,
    color: "#333",
    textAlign: "right",
  },
  dateRangeSeparator: {
    fontFamily: "NotoNaskhArabic_600SemiBold",
    fontSize: 16,
    color: "#666",
    paddingHorizontal: 4,
  },
  clearDateBtn: {
    padding: 8,
  },
  datePickerOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "center",
    alignItems: "center",
  },
  datePickerContainer: {
    backgroundColor: "#fff",
    borderRadius: 20,
    width: Platform.OS === "ios" ? "90%" : "85%",
    maxWidth: 400,
    overflow: "hidden",
    shadowColor: "#000000", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.15, shadowRadius: 12, elevation: 8,
  },
  datePickerHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#f0f0f0",
    backgroundColor: NEUTRAL_BG,
  },
  datePickerHeaderLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  datePickerTitle: {
    fontFamily: "NotoNaskhArabic_700Bold",
    fontSize: 18,
    color: "#333333",
    textAlign: "right",
  },
  calendarToggle: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: ACCENT,
    borderRadius: 8,
  },
  calendarToggleText: {
    fontFamily: "NotoNaskhArabic_600SemiBold",
    fontSize: 14,
    color: "#fff",
  },
  datePickerCloseBtn: {
    padding: 4,
  },
  datePickerContent: {
    padding: Platform.OS === "ios" ? 0 : 16,
    alignItems: "center",
    justifyContent: "center",
  },
  datePicker: {
    width: "100%",
    height: Platform.OS === "ios" ? 350 : 200,
  },
  datePickerConfirmBtn: {
    width: "100%",
    padding: 16,
    backgroundColor: ACCENT,
    alignItems: "center",
    borderTopWidth: 1,
    borderTopColor: "#f0f0f0",
  },
  datePickerConfirmText: {
    fontFamily: "NotoNaskhArabic_600SemiBold",
    fontSize: 16,
    color: "#fff",
  },
  hijriCalendarContainer: {
    width: "100%",
    alignItems: "center",
  },
  hijriCalendarNote: {
    fontFamily: "NotoNaskhArabic_500Medium",
    fontSize: 14,
    color: "#666",
    textAlign: "center",
    marginBottom: 12,
    paddingHorizontal: 16,
  },
  hijriDateDisplay: {
    padding: 12,
    backgroundColor: NEUTRAL_BG,
    borderRadius: 12,
    marginBottom: 12,
    minWidth: 200,
    alignItems: "center",
  },
  hijriDateText: {
    fontFamily: "NotoNaskhArabic_600SemiBold",
    fontSize: 16,
    color: DS.textPrimary,
    textAlign: "center",
  },
  clientOption: {
    paddingVertical: 14,
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#f0f0f0",
    backgroundColor: "#fff",
  },
  clientOptionName: {
    fontFamily: "NotoNaskhArabic_600SemiBold",
    fontSize: 16,
    color: "#333",
    marginBottom: 4,
    textAlign: "right",
  },
  clientOptionPhone: {
    fontFamily: "NotoNaskhArabic_400Regular",
    fontSize: 12,
    color: "#666",
    textAlign: "right",
  },
  selectedOption: {
    backgroundColor: NEUTRAL_BG,
    borderWidth: 1,
    borderColor: "#f5f5f5",
  },
  itemNameDisplay: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 8,
    padding: 12,
    backgroundColor: NEUTRAL_BG,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#f5f5f5",
  },
  itemNameText: {
    fontFamily: "NotoNaskhArabic_600SemiBold",
    fontSize: 14,
    color: "#333",
    flex: 1,
    textAlign: "right",
  },
  clearItemBtn: {
    padding: 4,
  },
  newItemOption: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderWidth: 1,
    borderColor: "#f5f5f5",
    borderStyle: "dashed",
  },
});
