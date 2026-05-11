import React, { useEffect, useState, useMemo } from "react";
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
import { Ionicons } from "@expo/vector-icons";
import { BarChart } from "react-native-chart-kit";
import { Dimensions } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Picker } from "@react-native-picker/picker";
import DateTimePicker from "@react-native-community/datetimepicker";
import {
  salesFirebaseApi as salesApi,
  summarizeSalesList,
  dailyTotalsFromSalesList,
  subscribeOrderPaymentsForOrder,
  type OrderPaymentLedgerEntry,
} from "../../lib/sales/firebase";
import { clientsApi } from "../../lib/clients/mock";
import { inventoryApi } from "../../lib/inventory/mock";
import type { Sale, SalesPeriod, SalesSummary, SaleItem, PaymentMethod, OrderPriceRollupStatus } from "../../lib/sales/types";
import { OrderItemFinalPriceStatus } from "../../lib/constants/orderItemFinalPrice";
import { useLocalSearchParams, useRouter } from "expo-router";
import type { ClientProfile } from "../../lib/clients/types";
import type { Product } from "../../lib/inventory/types";
import { normalizeArabicDigits } from "../../lib/arabicDigits";
import moment from "moment-hijri";
import { useAuth } from "../../context/AuthContext";
import { usePermissions } from "../../hooks/usePermissions";
import { AppHeader } from "../../components/ui";
import { DesignSystem } from "../../utils/designSystem";

const ACCENT = DesignSystem.colors.primary;

// Helper to format currency
const formatCurrency = (amount: number): string => {
  return `${amount.toLocaleString("en-US")} ر.س`;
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

// Helper to get payment method label
const getPaymentMethodLabel = (method: string): string => {
  switch (method) {
    case "cash":
      return "نقدي";
    case "card":
      return "بطاقة";
    case "transfer":
      return "تحويل";
    default:
      return "أخرى";
  }
};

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
      return "لم يحضر";
    default:
      return "—";
  }
};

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
    return "بانتظار تأكيد النقد";
  }

  if (o > 0.005) {
    if (paid > 0.005 && o < total - 0.005) {
      return "مدفوع جزئياً";
    }
    return "غير مكتمل الدفع";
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

/** Order-level pricing rollup (from items[]), not payment — shown next to payment badge */
function orderPriceRollupLabelAr(rollup?: OrderPriceRollupStatus): string {
  switch (rollup) {
    case "all_items_finalized":
      return "التسعير: مكتمل";
    case "pending_final_prices":
      return "التسعير: يحتاج تثبيت سعر";
    case "awaiting_admin":
      return "التسعير: بانتظار الإدارة";
    case "mixed":
      return "التسعير: حالات مختلطة";
    default:
      return "التسعير: —";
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
        subtitle: item.finalPrice != null ? formatCurrency(item.finalPrice) : null,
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
  if (raw === "deposit_then_remaining") return "عربون ثم المتبقي";
  return raw;
}

function formatSettlementMethodAr(raw: string | null | undefined): string {
  if (raw == null || raw === "") return "—";
  const s = raw.toLowerCase();
  if (s === "cash") return "نقدي";
  if (s === "card") return "بطاقة";
  if (s === "transfer") return "تحويل";
  return raw;
}

function footerPaymentLabel(sale: Sale): string {
  const o = sale.outstandingTotal ?? 0;
  if (sale.orderPaymentPlanType === "deposit_then_remaining") {
    const parts: string[] = ["عربون عبر المنصة"];
    if (o > 0.005 && sale.orderRemainingSettlementMethod) {
      parts.push(`متبقي: ${formatSettlementMethodAr(sale.orderRemainingSettlementMethod)}`);
    }
    return parts.join(" · ");
  }
  if (o > 0.005 && sale.orderRemainingSettlementMethod) {
    return formatSettlementMethodAr(sale.orderRemainingSettlementMethod);
  }
  return getPaymentMethodLabel(sale.paymentMethod);
}

function ledgerTypeLabelAr(type: string): string {
  const t = type.toLowerCase();
  if (t === "deposit") return "عربون (دفع إلكتروني)";
  if (t === "remaining_cash") return "المتبقي نقداً";
  return `دفعة (${type})`;
}

function ledgerGatewayAr(gateway: string | null | undefined): string {
  if (gateway == null || gateway === "") return "";
  const g = gateway.toLowerCase();
  if (g === "moyasar") return "مويسر";
  if (g === "cash") return "نقدي";
  return gateway;
}

function ledgerSucceededAr(entry: OrderPaymentLedgerEntry): string {
  const s = entry.status?.toLowerCase();
  if (s === "succeeded" || s === "paid") return "تم الدفع";
  return entry.status ?? "—";
}

type OrderPaymentDetailsProps = {
  sale: Sale;
  onConfirmRemainingCash?: (orderId: string) => void;
  cashConfirmingOrderId?: string | null;
};

function OrderPaymentDetailsSection({
  sale,
  onConfirmRemainingCash,
  cashConfirmingOrderId,
}: OrderPaymentDetailsProps) {
  const [ledger, setLedger] = useState<OrderPaymentLedgerEntry[]>([]);

  useEffect(() => {
    const unsub = subscribeOrderPaymentsForOrder(sale.id, setLedger);
    return () => unsub();
  }, [sale.id]);

  const outstanding = sale.outstandingTotal ?? 0;
  const hasConfirmedCashLedger = ledger.some(
    (e) => e.type.toLowerCase() === "remaining_cash" && e.status?.toLowerCase() === "succeeded"
  );
  const showCashConfirm =
    String(sale.orderRemainingSettlementMethod ?? "").toLowerCase() === "cash" &&
    outstanding > 0.005 &&
    !hasConfirmedCashLedger;

  const depositEntries = ledger.filter((e) => e.type.toLowerCase() === "deposit");
  const remainingCashEntries = ledger.filter((e) => e.type.toLowerCase() === "remaining_cash");
  const otherEntries = ledger.filter(
    (e) => !["deposit", "remaining_cash"].includes(e.type.toLowerCase())
  );

  return (
    <View style={styles.orderSummary}>
      <Text style={styles.orderSummaryTitle}>تفاصيل الطلب</Text>
      <View style={styles.orderSummaryRow}>
        <Text style={styles.orderSummaryLabel}>المجموع الفرعي:</Text>
        <Text style={styles.orderSummaryValue}>{formatCurrency(sale.subtotal)}</Text>
      </View>
      {sale.extraFee != null && sale.extraFee > 0 && (
        <View style={styles.orderSummaryRow}>
          <Text style={styles.orderSummaryLabel}>الرسوم الإضافية:</Text>
          <Text style={[styles.orderSummaryValue, { color: ACCENT }]}>{formatCurrency(sale.extraFee)}</Text>
        </View>
      )}
      {sale.discount != null && sale.discount > 0 && (
        <View style={styles.orderSummaryRow}>
          <Text style={styles.orderSummaryLabel}>الخصم:</Text>
          <Text style={[styles.orderSummaryValue, { color: "#2e7d32" }]}>-{formatCurrency(sale.discount)}</Text>
        </View>
      )}
      {sale.tax != null && sale.tax > 0 && (
        <View style={styles.orderSummaryRow}>
          <Text style={styles.orderSummaryLabel}>الضريبة:</Text>
          <Text style={styles.orderSummaryValue}>{formatCurrency(sale.tax)}</Text>
        </View>
      )}

      <Text style={styles.orderPaymentSubtitle}>ملخص الدفع (مستند الطلب)</Text>
      <View style={styles.orderSummaryRow}>
        <Text style={styles.orderSummaryLabel}>الإجمالي:</Text>
        <Text style={styles.orderSummaryTotalValue}>{formatCurrency(sale.total)}</Text>
      </View>
      <View style={styles.orderSummaryRow}>
        <Text style={styles.orderSummaryLabel}>إجمالي المدفوع:</Text>
        <Text style={[styles.orderSummaryValue, { color: "#2e7d32" }]}>
          {formatCurrency(sale.paidAmount ?? 0)}
        </Text>
      </View>
      <View style={styles.orderSummaryRow}>
        <Text style={styles.orderSummaryLabel}>المتبقي:</Text>
        <Text
          style={[
            styles.orderSummaryValue,
            outstanding > 0.005 ? styles.orderPaymentOutstandingValue : undefined,
          ]}
        >
          {formatCurrency(outstanding)}
        </Text>
      </View>
      <View style={styles.orderSummaryRow}>
        <Text style={styles.orderSummaryLabel}>حالة الدفع:</Text>
        <Text style={styles.orderSummaryValue}>{formatOrderPaymentStatusAr(sale.orderPaymentStatus)}</Text>
      </View>
      <View style={styles.orderSummaryRow}>
        <Text style={styles.orderSummaryLabel}>خطة الدفع:</Text>
        <Text style={styles.orderSummaryValue}>{formatPaymentPlanTypeAr(sale.orderPaymentPlanType)}</Text>
      </View>
      <View style={styles.orderSummaryRow}>
        <Text style={styles.orderSummaryLabel}>تسوية المتبقي:</Text>
        <Text style={styles.orderSummaryValue}>{formatSettlementMethodAr(sale.orderRemainingSettlementMethod)}</Text>
      </View>

      <Text style={styles.orderPaymentSubtitle}>الدفعات (سجل منفصل)</Text>
      <Text style={styles.ledgerHint}>
        يظهر هنا كل دفعة على حدة: العربون عبر المنصة أولاً، ثم المتبقي نقداً بعد تأكيدك فقط.
      </Text>

      {depositEntries.map((e) => (
        <View key={e.id} style={styles.ledgerCard}>
          <View style={styles.ledgerCardTop}>
            <Text style={styles.ledgerCardTitle}>{ledgerTypeLabelAr(e.type)}</Text>
            <Text style={styles.ledgerCardAmount}>{formatCurrency(e.amount)}</Text>
          </View>
          {(e.gateway || e.status) && (
            <Text style={styles.ledgerCardMeta}>
              {[ledgerGatewayAr(e.gateway), ledgerSucceededAr(e)].filter(Boolean).join(" · ")}
            </Text>
          )}
        </View>
      ))}

      {remainingCashEntries.map((e) => (
        <View key={e.id} style={[styles.ledgerCard, styles.ledgerCardCashDone]}>
          <View style={styles.ledgerCardTop}>
            <Text style={styles.ledgerCardTitle}>{ledgerTypeLabelAr(e.type)}</Text>
            <Text style={styles.ledgerCardAmount}>{formatCurrency(e.amount)}</Text>
          </View>
          <Text style={styles.ledgerCardMeta}>تم تأكيد الاستلام · نقدي</Text>
        </View>
      ))}

      {otherEntries.map((e) => (
        <View key={e.id} style={styles.ledgerCard}>
          <View style={styles.ledgerCardTop}>
            <Text style={styles.ledgerCardTitle}>{ledgerTypeLabelAr(e.type)}</Text>
            <Text style={styles.ledgerCardAmount}>{formatCurrency(e.amount)}</Text>
          </View>
        </View>
      ))}

      {ledger.length === 0 && (
        <Text style={styles.ledgerEmpty}>لا توجد مستندات دفع مرتبطة بعد، أو جارٍ التحميل…</Text>
      )}

      {showCashConfirm && (
        <View style={styles.cashConfirmSection}>
          <View style={styles.ledgerCardTop}>
            <View style={{ flex: 1, paddingLeft: 8 }}>
              <Text style={styles.cashConfirmTitle}>المتبقي نقداً (لم يُسجَّل بعد)</Text>
              <Text style={styles.cashConfirmHint}>
                الضغط أدناه يسجّل دفعة نقدية منفصلة ويُكمل الدفع — لا يُحتسب قبل التأكيد.
              </Text>
            </View>
            <Text style={styles.ledgerCardAmount}>{formatCurrency(outstanding)}</Text>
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
              <Text style={styles.cashConfirmButtonText}>تأكيد استلام النقد</Text>
            )}
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

export default function SalesScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ orderId?: string; bookingId?: string }>();
  const linkedOrderId = typeof params.orderId === "string" ? params.orderId : null;
  const linkedBookingId = typeof params.bookingId === "string" ? params.bookingId : null;
  const [cashConfirmingOrderId, setCashConfirmingOrderId] = useState<string | null>(null);
  const [fontsLoaded] = useFonts({
    NotoNaskhArabic_400Regular,
    NotoNaskhArabic_500Medium,
    NotoNaskhArabic_600SemiBold,
    NotoNaskhArabic_700Bold,
  });

  const [period, setPeriod] = useState<SalesPeriod>("today");
  const [sales, setSales] = useState<Sale[]>([]);
  const [summary, setSummary] = useState<SalesSummary | null>(null);
  const [dailySales, setDailySales] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [salesLogOpen, setSalesLogOpen] = useState(false);

  useEffect(() => {
    setLoading(true);
    const unsubscribe = salesApi.subscribeToOrders(
      (nextSales) => {
        setSales(nextSales);
        setSummary(summarizeSalesList(nextSales));
        setDailySales(dailyTotalsFromSalesList(nextSales));
        setLoading(false);
      },
      period
    );
    return () => unsubscribe();
  }, [period]);

  useEffect(() => {
    if (linkedOrderId || linkedBookingId) {
      setSalesLogOpen(true);
    }
  }, [linkedOrderId, linkedBookingId]);

  const handleConfirmRemainingCash = async (orderId: string) => {
    setCashConfirmingOrderId(orderId);
    try {
      await salesApi.confirmRemainingCashReceived(orderId);
      Alert.alert("تم", "تم تأكيد استلام المبلغ النقدي وتسجيل الدفع.");
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : String(e);
      Alert.alert("تعذر التأكيد", msg);
    } finally {
      setCashConfirmingOrderId(null);
    }
  };

  if (!fontsLoaded || loading) {
  return (
      <SafeAreaView style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={ACCENT} />
      </SafeAreaView>
    );
  }

  // Prepare chart data
  const chartData = (() => {
    const days = Object.keys(dailySales).sort();
    if (days.length === 0) {
      return {
        labels: ["لا توجد بيانات"],
        datasets: [{ data: [0] }],
      };
    }
    
    // For today/week/month, show last 7 days or available days
    const last7Days = days.slice(-7);
    return {
      labels: last7Days.map((d) => {
        const date = new Date(d);
        const dayNames = ["أحد", "اثن", "ثلث", "أرب", "خمس", "جمع", "سبت"];
        return dayNames[date.getDay()];
      }),
      datasets: [
        {
          data: last7Days.map((d) => dailySales[d] || 0),
        },
      ],
    };
  })();

  return (
    <SafeAreaView style={styles.container} edges={['left', 'right']}>
      <AppHeader />
      <View style={styles.header}>
        <View style={styles.headerRow}>
          <Text style={styles.title}>المبيعات</Text>
          <View style={styles.headerActions}>
            <TouchableOpacity style={styles.logBtn} onPress={() => setSalesLogOpen(true)}>
              <Ionicons name="document-text-outline" size={20} color={ACCENT} />
            </TouchableOpacity>
    </View>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {/* Period Filter */}
        <View style={styles.filterContainer}>
          <TouchableOpacity
            style={[styles.filterBtn, period === "today" && styles.filterBtnActive]}
            onPress={() => setPeriod("today")}
          >
            <Text style={[styles.filterBtnText, period === "today" && styles.filterBtnTextActive]}>
              اليوم
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.filterBtn, period === "thisWeek" && styles.filterBtnActive]}
            onPress={() => setPeriod("thisWeek")}
          >
            <Text style={[styles.filterBtnText, period === "thisWeek" && styles.filterBtnTextActive]}>
              هذا الأسبوع
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.filterBtn, period === "thisMonth" && styles.filterBtnActive]}
            onPress={() => setPeriod("thisMonth")}
          >
            <Text style={[styles.filterBtnText, period === "thisMonth" && styles.filterBtnTextActive]}>
              هذا الشهر
            </Text>
          </TouchableOpacity>
        </View>

        {/* Summary Cards */}
        {summary && (
          <View style={styles.summaryCards}>
            <View style={styles.summaryCard}>
              <Text style={styles.summaryCardLabel}>إجمالي المبيعات</Text>
              <Text style={styles.summaryCardValue}>{formatCurrency(summary.totalSales)}</Text>
            </View>
            <View style={styles.summaryCard}>
              <Text style={styles.summaryCardLabel}>عدد الحجوزات</Text>
              <Text style={styles.summaryCardValue}>{summary.totalTransactions}</Text>
            </View>
            <View style={styles.summaryCard}>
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
              <BarChart
                data={chartData}
                width={Dimensions.get("window").width - 64}
                height={220}
                fromZero
                showValuesOnTopOfBars
                chartConfig={{
                  backgroundGradientFrom: "#fff",
                  backgroundGradientTo: "#fff",
                  decimalPlaces: 0,
                  barPercentage: 0.6,
                  color: (opacity = 1) => ACCENT,
                  labelColor: (opacity = 1) => `rgba(0, 0, 0, ${opacity})`,
                  propsForLabels: {
                    fontFamily: "NotoNaskhArabic_500Medium",
                    fontSize: 11,
                  },
                  propsForBackgroundLines: {
                    strokeDasharray: "",
                    stroke: "rgba(152, 132, 180, 0.5)",
                  },
                  propsForVerticalLabels: {
                    fontFamily: "NotoNaskhArabic_500Medium",
                    fontSize: 11,
                    color: "#666",
                  },
                  propsForHorizontalLabels: {
                    fontFamily: "NotoNaskhArabic_500Medium",
                    fontSize: 11,
                    color: "#666",
                  },
                }}
                style={styles.chartStyle}
              />
            </View>
          </View>
        )}

        {/* Sales List */}
        <View style={styles.salesListContainer}>
          <Text style={styles.sectionTitle}>تفصيل المبيعات</Text>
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
              renderItem={({ item }) => {
                const rollupTone = orderPriceRollupTone(item.orderPriceRollupStatus);
                const payKind = paymentBadgeKind(item);
                return (
                <View style={styles.saleCard}>
                  <View style={styles.saleCardHeader}>
                    <View style={styles.saleCardHeaderLeft}>
                      <Text style={styles.saleClientName}>{item.clientName || "عميلة"}</Text>
                      <Text style={styles.saleDate}>
                        {formatDate(item.date)} • {formatTime(item.createdAt)}
                      </Text>
                    </View>
                    <View style={styles.saleCardHeaderRight}>
                      <View style={{ alignItems: "flex-end", marginBottom: 4 }}>
                        <Text style={styles.saleAmount}>{formatCurrency(item.total)}</Text>
                        {item.outstandingTotal && item.outstandingTotal > 0 && (
                          <Text style={styles.outstandingAmount}>
                            المتبقي: {formatCurrency(item.outstandingTotal)}
                          </Text>
                        )}
                      </View>
                      <View style={styles.orderStatusBadgesRow}>
                        <View
                          style={[
                            styles.statusBadge,
                            styles.paymentStatusBadge,
                            payKind === "paid_green" && styles.statusBadgePaid,
                            payKind === "partial" && styles.paymentBadgePartial,
                            payKind === "due" && styles.paymentBadgeDue,
                          ]}
                        >
                          <Text
                            style={[
                              styles.statusText,
                              payKind === "paid_green" && styles.statusTextPaid,
                              payKind === "partial" && styles.paymentTextPartial,
                              payKind === "due" && styles.paymentTextDue,
                            ]}
                          >
                            دفع: {paymentStatusSuffix(item)}
                          </Text>
                        </View>
                        <View
                          style={[
                            styles.statusBadge,
                            rollupTone === "ok" && styles.pricingRollupBadgeOk,
                            rollupTone === "attention" && styles.pricingRollupBadgeAttention,
                            rollupTone === "neutral" && styles.pricingRollupBadgeNeutral,
                          ]}
                        >
                          <Text
                            style={[
                              styles.statusText,
                              rollupTone === "ok" && styles.pricingRollupTextOk,
                              rollupTone === "attention" && styles.pricingRollupTextAttention,
                            ]}
                          >
                            {orderPriceRollupLabelAr(item.orderPriceRollupStatus)}
                          </Text>
                        </View>
                      </View>
                    </View>
                  </View>

                  {showPaidPricingMismatchNote(item) && (
                    <View style={styles.paidPricingNote}>
                      <Ionicons name="information-circle-outline" size={16} color="#856404" />
                      <Text style={styles.paidPricingNoteText}>
                        تم استلام الدفع على الطلب، بينما اعتماد السعر النهائي لبعض الخدمات لا يزال قيد المراجعة.
                      </Text>
                    </View>
                  )}
                  
                  {item.bookingId && (
                    <TouchableOpacity
                      style={styles.bookingLink}
                      onPress={() => router.push('/calendar')}
                    >
                      <Ionicons name="calendar-outline" size={16} color={ACCENT} />
                      <Text style={styles.bookingLinkText}>
                        رقم الحجز: {item.bookingId.substring(0, 8)}...
                      </Text>
                      <Ionicons name="chevron-forward" size={16} color={ACCENT} />
                    </TouchableOpacity>
                  )}
                  
                  <View style={styles.saleItems}>
                    {item.items.map((saleItem) => {
                      const chip = linePricingChip(saleItem);
                      const chipStyle =
                        chip.tone === "warning"
                          ? styles.linePricingChipWarning
                          : chip.tone === "info"
                            ? styles.linePricingChipInfo
                            : chip.tone === "success"
                              ? styles.linePricingChipSuccess
                              : styles.linePricingChipMuted;
                      const chipTitleStyle =
                        chip.tone === "warning"
                          ? styles.linePricingChipTitleWarning
                          : chip.tone === "info"
                            ? styles.linePricingChipTitleInfo
                            : chip.tone === "success"
                              ? styles.linePricingChipTitleSuccess
                              : styles.linePricingChipTitleMuted;
                      return (
                        <View key={saleItem.id} style={styles.saleItem}>
                          <View style={styles.saleItemTextCol}>
                            <Text style={styles.saleItemName}>{saleItem.name}</Text>
                            <View style={styles.linePricingChipRow}>
                              <View style={[styles.linePricingChip, chipStyle]}>
                                <Text style={[styles.linePricingChipTitle, chipTitleStyle]}>
                                  {chip.title}
                                </Text>
                              </View>
                            </View>
                            {chip.subtitle ? (
                              <Text style={styles.saleItemMeta}>{chip.subtitle}</Text>
                            ) : null}
                          </View>
                          <Text style={styles.saleItemPrice}>{formatCurrency(saleItem.total)}</Text>
                        </View>
                      );
                    })}
                  </View>
                  
                  <OrderPaymentDetailsSection
                    sale={item}
                    onConfirmRemainingCash={handleConfirmRemainingCash}
                    cashConfirmingOrderId={cashConfirmingOrderId}
                  />

                  <View style={styles.saleFooter}>
                    <View style={styles.saleFooterLeft}>
                      <Ionicons name="card-outline" size={14} color="#666" />
                      <Text style={styles.salePaymentMethod}>{footerPaymentLabel(item)}</Text>
                    </View>
                    {item.employeeName && (
                      <Text style={styles.saleEmployee}>{item.employeeName}</Text>
                    )}
                  </View>
                </View>
                );
              }}
            />
          )}
        </View>
      </ScrollView>

      {/* Sales Log Modal */}
      <SalesLogModal
        visible={salesLogOpen}
        onClose={() => setSalesLogOpen(false)}
        initialOrderId={linkedOrderId}
        initialBookingId={linkedBookingId}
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
}: {
  visible: boolean;
  onClose: () => void;
  initialOrderId?: string | null;
  initialBookingId?: string | null;
}) {
  const router = useRouter();
  const [cashConfirmingOrderId, setCashConfirmingOrderId] = useState<string | null>(null);
  const [allSales, setAllSales] = useState<Sale[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [startDate, setStartDate] = useState<Date | null>(null);
  const [endDate, setEndDate] = useState<Date | null>(null);
  const [showStartPicker, setShowStartPicker] = useState(false);
  const [showEndPicker, setShowEndPicker] = useState(false);
  const [calendarType, setCalendarType] = useState<"hijri" | "gregorian">("gregorian");

  useEffect(() => {
    if (!visible) {
      return;
    }
    setSearch("");
    setStartDate(null);
    setEndDate(null);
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
      Alert.alert("تم", "تم تأكيد استلام المبلغ النقدي وتسجيل الدفع.");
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
    if (!date) return "اختر التاريخ";
    
    if (calendarType === "hijri") {
      const hijriDate = gregorianToHijri(date);
      const hijriMonthNames = [
        "محرم", "صفر", "ربيع الأول", "ربيع الثاني", "جمادى الأولى", "جمادى الثانية",
        "رجب", "شعبان", "رمضان", "شوال", "ذو القعدة", "ذو الحجة"
      ];
      return `${hijriDate.day} ${hijriMonthNames[hijriDate.month - 1]} ${hijriDate.year}`;
    } else {
      return formatDate(date.toISOString().split("T")[0]);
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

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.modalOverlay}>
        <View style={styles.modalContent}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>سجل المبيعات</Text>
            <TouchableOpacity onPress={onClose} style={styles.modalCloseBtn}>
              <Ionicons name="close" size={24} color="#666" />
            </TouchableOpacity>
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
                {filteredSales.map((sale) => {
                  const rollupTone = orderPriceRollupTone(sale.orderPriceRollupStatus);
                  const payKind = paymentBadgeKind(sale);
                  return (
                  <View key={sale.id} style={styles.logCard}>
                    <View style={styles.logCardHeader}>
                      <View style={styles.logCardHeaderLeft}>
                        <Text style={styles.logCardClient}>{sale.clientName || "عميلة"}</Text>
                        <Text style={styles.logCardDate}>
                          {formatDate(sale.date)} • {formatTime(sale.createdAt)}
                        </Text>
                      </View>
                      <View style={styles.logCardHeaderRight}>
                        <View style={{ alignItems: "flex-end", marginBottom: 4 }}>
                          <Text style={styles.logCardAmount}>{formatCurrency(sale.total)}</Text>
                          {sale.outstandingTotal && sale.outstandingTotal > 0 && (
                            <Text style={styles.outstandingAmount}>
                              المتبقي: {formatCurrency(sale.outstandingTotal)}
                            </Text>
                          )}
                        </View>
                        <View style={styles.orderStatusBadgesRow}>
                          <View
                            style={[
                              styles.statusBadge,
                              styles.paymentStatusBadge,
                              payKind === "paid_green" && styles.statusBadgePaid,
                              payKind === "partial" && styles.paymentBadgePartial,
                              payKind === "due" && styles.paymentBadgeDue,
                            ]}
                          >
                            <Text
                              style={[
                                styles.statusText,
                                payKind === "paid_green" && styles.statusTextPaid,
                                payKind === "partial" && styles.paymentTextPartial,
                                payKind === "due" && styles.paymentTextDue,
                              ]}
                            >
                              دفع: {paymentStatusSuffix(sale)}
                            </Text>
                          </View>
                          <View
                            style={[
                              styles.statusBadge,
                              rollupTone === "ok" && styles.pricingRollupBadgeOk,
                              rollupTone === "attention" && styles.pricingRollupBadgeAttention,
                              rollupTone === "neutral" && styles.pricingRollupBadgeNeutral,
                            ]}
                          >
                            <Text
                              style={[
                                styles.statusText,
                                rollupTone === "ok" && styles.pricingRollupTextOk,
                                rollupTone === "attention" && styles.pricingRollupTextAttention,
                              ]}
                            >
                              {orderPriceRollupLabelAr(sale.orderPriceRollupStatus)}
                            </Text>
                          </View>
                        </View>
                      </View>
                    </View>

                    {showPaidPricingMismatchNote(sale) && (
                      <View style={styles.paidPricingNote}>
                        <Ionicons name="information-circle-outline" size={16} color="#856404" />
                        <Text style={styles.paidPricingNoteText}>
                          تم استلام الدفع على الطلب، بينما اعتماد السعر النهائي لبعض الخدمات لا يزال قيد المراجعة.
                        </Text>
                      </View>
                    )}

                    {sale.bookingId && (
                      <TouchableOpacity
                        style={styles.bookingLink}
                        onPress={() => router.push('/calendar')}
                      >
                        <Ionicons name="calendar-outline" size={16} color={ACCENT} />
                        <Text style={styles.bookingLinkText}>
                          رقم الحجز: {sale.bookingId.substring(0, 8)}...
                        </Text>
                        <Ionicons name="chevron-forward" size={16} color={ACCENT} />
                      </TouchableOpacity>
                    )}

                    <View style={styles.logCardItems}>
                      {sale.items.map((line) => {
                        const chip = linePricingChip(line);
                        const chipStyle =
                          chip.tone === "warning"
                            ? styles.linePricingChipWarning
                            : chip.tone === "info"
                              ? styles.linePricingChipInfo
                              : chip.tone === "success"
                                ? styles.linePricingChipSuccess
                                : styles.linePricingChipMuted;
                        const chipTitleStyle =
                          chip.tone === "warning"
                            ? styles.linePricingChipTitleWarning
                            : chip.tone === "info"
                              ? styles.linePricingChipTitleInfo
                              : chip.tone === "success"
                                ? styles.linePricingChipTitleSuccess
                                : styles.linePricingChipTitleMuted;
                        return (
                          <View key={line.id} style={styles.logCardItem}>
                            <View style={styles.logCardItemRow}>
                              <View style={styles.logCardItemTextCol}>
                                <Text style={styles.logCardItemName}>{line.name}</Text>
                                <View style={styles.linePricingChipRow}>
                                  <View style={[styles.linePricingChip, chipStyle]}>
                                    <Text style={[styles.linePricingChipTitle, chipTitleStyle]}>
                                      {chip.title}
                                    </Text>
                                  </View>
                                </View>
                                {chip.subtitle ? (
                                  <Text style={styles.logCardItemMeta}>{chip.subtitle}</Text>
                                ) : null}
                              </View>
                              <Text style={styles.logCardItemDetails}>{formatCurrency(line.total)}</Text>
                            </View>
                          </View>
                        );
                      })}
                    </View>

                    <OrderPaymentDetailsSection
                      sale={sale}
                      onConfirmRemainingCash={handleConfirmRemainingCash}
                      cashConfirmingOrderId={cashConfirmingOrderId}
                    />

                    <View style={styles.logCardFooter}>
                      <View style={styles.saleFooterLeft}>
                        <Ionicons name="card-outline" size={14} color="#666" />
                        <Text style={styles.salePaymentMethod}>{footerPaymentLabel(sale)}</Text>
                      </View>
                      {sale.employeeName && (
                        <Text style={styles.saleEmployee}>{sale.employeeName}</Text>
                      )}
                    </View>
                  </View>
                  );
                })}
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
                  <Text style={styles.datePickerTitle}>اختر تاريخ البداية</Text>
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
                      التقويم الهجري: اختر التاريخ من التقويم أدناه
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
                      textColor="#1f153b"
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
                    textColor="#1f153b"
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
                  <Text style={styles.datePickerTitle}>اختر تاريخ النهاية</Text>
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
                      التقويم الهجري: اختر التاريخ من التقويم أدناه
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
                      textColor="#1f153b"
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
                    textColor="#1f153b"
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
  const currentEmployeeId = user?.employeeId || "1";
  
  const [selectedClient, setSelectedClient] = useState<ClientProfile | null>(null);
  const [clientPickerOpen, setClientPickerOpen] = useState(false);
  const [clients, setClients] = useState<ClientProfile[]>([]);
  const [clientSearch, setClientSearch] = useState("");
  const [items, setItems] = useState<SaleItem[]>([]);
  const [itemType, setItemType] = useState<"service" | "product">("service");
  const [itemName, setItemName] = useState("");
  const [itemPrice, setItemPrice] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("cash");
  const [employeeId, setEmployeeId] = useState(isExpert ? currentEmployeeId : "1");
  const [employeePickerOpen, setEmployeePickerOpen] = useState(false);
  const [itemPickerOpen, setItemPickerOpen] = useState(false);
  const [itemSearch, setItemSearch] = useState("");
  const [notes, setNotes] = useState("");
  const [products, setProducts] = useState<Product[]>([]);

  const sampleEmployees = [
    { id: "1", name: "فاطمة أحمد" },
    { id: "2", name: "مريم علي" },
    { id: "3", name: "نورا محمد" },
    { id: "4", name: "سارة خالد" },
  ];

  const sampleServices = [
    "مكياج العروس",
    "مكياج مساء",
    "مكياج يومي",
    "تصفيف الشعر",
    "قص وتصفيف",
    "صبغة شعر",
    "مناكير",
    "بيديكور",
    "مكياج + شعر",
    "علاج بشرة",
  ];

  useEffect(() => {
    if (visible) {
      clientsApi.listClients({}).then(setClients);
      inventoryApi.listProducts({ kind: "retail" }).then((prods) => {
        console.log("Products loaded:", prods.length);
        setProducts(prods);
      });
      // Set employeeId based on user role
      if (isExpert && currentEmployeeId) {
        setEmployeeId(currentEmployeeId);
      } else {
        setEmployeeId("1");
      }
    } else {
      // Reset form when modal closes
      setSelectedClient(null);
      setItems([]);
      setItemName("");
      setItemPrice("");
      setPaymentMethod("cash");
      setEmployeeId(isExpert && currentEmployeeId ? currentEmployeeId : "1");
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
      type: itemType,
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
      employeeName: sampleEmployees.find((e) => e.id === employeeId)?.name,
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
                    {selectedClient ? selectedClient.name : "اختر العميلة (اختياري)"}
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
                    {sampleEmployees.find((e) => e.id === employeeId)?.name || "اختر الخبيرة"}
                  </Text>
                  <Ionicons name="chevron-forward" size={20} color="#666" />
                </TouchableOpacity>
              </View>

              {/* Items */}
              <View style={styles.formSection}>
                <Text style={styles.formLabel}>العناصر</Text>
                <View style={styles.itemTypeSelector}>
                  <TouchableOpacity
                    style={[
                      styles.itemTypeBtn,
                      itemType === "service" && styles.itemTypeBtnActive,
                    ]}
                    onPress={() => setItemType("service")}
                  >
                    <Text
                      style={[
                        styles.itemTypeBtnText,
                        itemType === "service" && styles.itemTypeBtnTextActive,
                      ]}
                    >
                      خدمة
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[
                      styles.itemTypeBtn,
                      itemType === "product" && styles.itemTypeBtnActive,
                    ]}
                    onPress={() => setItemType("product")}
                  >
                    <Text
                      style={[
                        styles.itemTypeBtnText,
                        itemType === "product" && styles.itemTypeBtnTextActive,
                      ]}
                    >
                      منتج
                    </Text>
                  </TouchableOpacity>
                </View>

                <TouchableOpacity
                  style={styles.clientSelectBtn}
                  onPress={() => setItemPickerOpen(true)}
                >
                  <Text style={styles.clientSelectText}>
                    {itemName || (itemType === "service" ? "اختر الخدمة" : "اختر المنتج")}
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
                    <Picker.Item label="نقدي" value="cash" />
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
                  placeholder="أضف ملاحظات..."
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
                {sampleEmployees.map((emp) => (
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
                      <Ionicons name="checkmark-circle" size={20} color={ACCENT} />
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
              <Text style={styles.modalTitle}>
                {itemType === "service" ? "اختيار الخدمة" : "اختيار المنتج"}
              </Text>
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
                placeholder={itemType === "service" ? "ابحث عن خدمة أو أدخل اسم جديد" : "ابحث عن منتج أو أدخل اسم جديد"}
                value={itemSearch}
                onChangeText={(text) => setItemSearch(normalizeArabicDigits(text))}
                textAlign="right"
              />
              
              {itemType === "service" ? (
                <>
                  {(() => {
                    const filtered = sampleServices.filter(
                      (s) => !itemSearch || s.toLowerCase().includes(itemSearch.toLowerCase())
                    );
                    console.log("Services count:", sampleServices.length, "Filtered:", filtered.length, "Search:", itemSearch);
                    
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
                            <Ionicons name="add-circle-outline" size={20} color={ACCENT} />
                            <Text style={styles.clientOptionName}>إضافة "{itemSearch}" كخدمة جديدة</Text>
                          </Pressable>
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
                              console.log("Selected service:", service);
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
                            <Ionicons name="add-circle-outline" size={20} color={ACCENT} />
                            <Text style={styles.clientOptionName}>إضافة "{itemSearch}" كخدمة جديدة</Text>
                          </Pressable>
                        )}
                      </ScrollView>
                    );
                  })()}
                </>
              ) : (
                <>
                  {(() => {
                    const filtered = products.filter(
                      (p) => !itemSearch || p.name.toLowerCase().includes(itemSearch.toLowerCase())
                    );
                    console.log("Products count:", products.length, "Filtered:", filtered.length, "Search:", itemSearch);
                    
                    if (products.length === 0) {
                      return (
                        <View style={{ padding: 20, alignItems: "center" }}>
                          <Text style={styles.emptyText}>لا توجد منتجات متاحة</Text>
                        </View>
                      );
                    }
                    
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
                            <Ionicons name="add-circle-outline" size={20} color={ACCENT} />
                            <Text style={styles.clientOptionName}>إضافة "{itemSearch}" كمنتج جديد</Text>
                          </Pressable>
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
                        {filtered.map((product) => (
                          <Pressable
                            key={product.id}
                            onPress={() => {
                              console.log("Selected product:", product.name);
                              setItemName(product.name);
                              if (product.salePrice) {
                                setItemPrice(product.salePrice.toString());
                              }
                              setItemPickerOpen(false);
                              setItemSearch("");
                            }}
                            style={styles.clientOption}
                          >
                            <View style={{ flex: 1 }}>
                              <Text style={styles.clientOptionName}>{product.name}</Text>
                              {product.salePrice && (
                                <Text style={styles.clientOptionPhone}>
                                  السعر: {formatCurrency(product.salePrice)}
                                </Text>
                              )}
                            </View>
                          </Pressable>
                        ))}
                        {itemSearch && 
                         !filtered.some((p) => p.name.toLowerCase() === itemSearch.toLowerCase()) && (
                          <Pressable
                            onPress={() => {
                              setItemName(itemSearch);
                              setItemPickerOpen(false);
                              setItemSearch("");
                            }}
                            style={[styles.clientOption, styles.newItemOption, { marginTop: 8 }]}
                          >
                            <Ionicons name="add-circle-outline" size={20} color={ACCENT} />
                            <Text style={styles.clientOptionName}>إضافة "{itemSearch}" كمنتج جديد</Text>
                          </Pressable>
                        )}
                      </ScrollView>
                    );
                  })()}
                </>
              )}
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#fff",
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#fff",
  },
  header: {
    paddingHorizontal: 16,
    paddingVertical: 16,
    backgroundColor: "#fff",
    borderBottomWidth: 1,
    borderBottomColor: "#f0eff7",
  },
  title: {
    fontFamily: "NotoNaskhArabic_700Bold",
    fontSize: 22,
    color: "#241b49",
  },
  content: {
    padding: 16,
    paddingBottom: 32,
  },
  filterContainer: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 20,
  },
  filterBtn: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(152, 132, 180, 0.5)",
    backgroundColor: "#fff",
    alignItems: "center",
  },
  filterBtnActive: {
    backgroundColor: ACCENT,
    borderColor: ACCENT,
  },
  filterBtnText: {
    fontFamily: "NotoNaskhArabic_500Medium",
    fontSize: 14,
    color: "#666",
  },
  filterBtnTextActive: {
    color: "#fff",
    fontFamily: "NotoNaskhArabic_600SemiBold",
  },
  summaryCards: {
    flexDirection: "row",
    gap: 12,
    marginBottom: 20,
  },
  summaryCard: {
    flex: 1,
    backgroundColor: "#fff",
    borderRadius: 18,
    padding: 16,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#f0eff7",
    shadowColor: "#000",
    shadowOpacity: 0.08,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 10,
    elevation: 3,
  },
  summaryCardLabel: {
    fontFamily: "NotoNaskhArabic_400Regular",
    fontSize: 13,
    color: "#666",
    marginBottom: 8,
  },
  summaryCardValue: {
    fontFamily: "NotoNaskhArabic_700Bold",
    fontSize: 20,
    color: "#1f153b",
  },
  chartCard: {
    backgroundColor: "#fff",
    borderRadius: 18,
    padding: 16,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: "#f0eff7",
    shadowColor: "#000",
    shadowOpacity: 0.08,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 10,
    elevation: 3,
  },
  chartTitle: {
    fontFamily: "NotoNaskhArabic_700Bold",
    fontSize: 18,
    color: "#1f153b",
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
  sectionTitle: {
    fontFamily: "NotoNaskhArabic_700Bold",
    fontSize: 18,
    color: "#1f153b",
    marginBottom: 16,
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
  saleCard: {
    backgroundColor: "#fff",
    borderRadius: 18,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: "#f0eff7",
    shadowColor: "#000",
    shadowOpacity: 0.08,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 10,
    elevation: 3,
  },
  saleCardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 12,
  },
  saleCardHeaderLeft: {
    flex: 1,
  },
  saleClientName: {
    fontFamily: "NotoNaskhArabic_700Bold",
    fontSize: 18,
    color: "#1f153b",
    marginBottom: 4,
  },
  saleDate: {
    fontFamily: "NotoNaskhArabic_500Medium",
    fontSize: 13,
    color: "#666",
  },
  saleCardHeaderRight: {
    alignItems: "flex-end",
    marginRight: 12,
  },
  saleAmount: {
    fontFamily: "NotoNaskhArabic_700Bold",
    fontSize: 20,
    color: ACCENT,
    marginBottom: 4,
  },
  outstandingAmount: {
    fontFamily: "NotoNaskhArabic_500Medium",
    fontSize: 14,
    color: "#ff6b6b",
    marginTop: 2,
  },
  bookingLink: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 12,
    backgroundColor: "rgba(152, 132, 180, 0.1)",
    borderRadius: 8,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "rgba(152, 132, 180, 0.3)",
  },
  bookingLinkText: {
    fontFamily: "NotoNaskhArabic_500Medium",
    fontSize: 13,
    color: ACCENT,
    flex: 1,
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    backgroundColor: "rgba(152, 132, 180, 0.5)",
  },
  statusBadgePaid: {
    backgroundColor: "#e8f4ff",
    borderWidth: 1,
    borderColor: "#b3d9ff",
  },
  statusText: {
    fontFamily: "NotoNaskhArabic_500Medium",
    fontSize: 12,
    color: "#5a43b8",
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
    backgroundColor: "rgba(152, 132, 180, 0.12)",
    borderWidth: 1,
    borderColor: "rgba(152, 132, 180, 0.35)",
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
    backgroundColor: "#fff8e1",
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#ffe082",
  },
  paidPricingNoteText: {
    flex: 1,
    fontFamily: "NotoNaskhArabic_400Regular",
    fontSize: 12,
    color: "#5d4037",
    textAlign: "right",
    lineHeight: 18,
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
    borderTopColor: "#f0eff7",
  },
  saleItem: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 8,
  },
  saleItemTextCol: {
    flex: 1,
    marginLeft: 8,
  },
  saleItemMeta: {
    fontFamily: "NotoNaskhArabic_400Regular",
    fontSize: 11,
    color: "#888",
    marginTop: 2,
    textAlign: "right",
  },
  saleItemName: {
    fontFamily: "NotoNaskhArabic_600SemiBold",
    fontSize: 14,
    color: "#333",
    flex: 1,
  },
  saleItemPrice: {
    fontFamily: "NotoNaskhArabic_500Medium",
    fontSize: 13,
    color: "#666",
    marginRight: 8,
  },
  legacyOrderBanner: {
    marginBottom: 10,
    padding: 10,
    backgroundColor: "rgba(152, 132, 180, 0.12)",
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "rgba(152, 132, 180, 0.35)",
  },
  legacyOrderBannerText: {
    fontFamily: "NotoNaskhArabic_400Regular",
    fontSize: 12,
    color: "#5c4d78",
    textAlign: "right",
    lineHeight: 18,
  },
  orderSummary: {
    marginTop: 12,
    marginBottom: 12,
    padding: 12,
    backgroundColor: "rgba(152, 132, 180, 0.05)",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(152, 132, 180, 0.2)",
  },
  orderSummaryTitle: {
    fontFamily: "NotoNaskhArabic_700Bold",
    fontSize: 16,
    color: "#1f153b",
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
    textAlign: "left",
  },
  orderSummaryTotal: {
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: "rgba(152, 132, 180, 0.3)",
    marginBottom: 4,
  },
  orderSummaryTotalLabel: {
    fontFamily: "NotoNaskhArabic_700Bold",
    fontSize: 16,
    color: "#1f153b",
  },
  orderSummaryTotalValue: {
    fontFamily: "NotoNaskhArabic_700Bold",
    fontSize: 18,
    color: ACCENT,
  },
  orderSummaryOutstanding: {
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: "#ff6b6b",
    backgroundColor: "rgba(255, 107, 107, 0.1)",
    padding: 8,
    borderRadius: 8,
    marginBottom: 0,
  },
  orderSummaryOutstandingLabel: {
    fontFamily: "NotoNaskhArabic_700Bold",
    fontSize: 15,
    color: "#ff6b6b",
  },
  orderSummaryOutstandingValue: {
    fontFamily: "NotoNaskhArabic_700Bold",
    fontSize: 17,
    color: "#ff6b6b",
  },
  orderPaymentSubtitle: {
    fontFamily: "NotoNaskhArabic_700Bold",
    fontSize: 14,
    color: "#1f153b",
    marginTop: 12,
    marginBottom: 8,
    textAlign: "right",
  },
  orderPaymentOutstandingValue: {
    color: "#c62828",
    fontFamily: "NotoNaskhArabic_700Bold",
    fontSize: 14,
  },
  cashConfirmSection: {
    marginTop: 14,
    padding: 12,
    backgroundColor: "rgba(46, 125, 50, 0.08)",
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "rgba(46, 125, 50, 0.35)",
  },
  cashConfirmTitle: {
    fontFamily: "NotoNaskhArabic_700Bold",
    fontSize: 14,
    color: "#1b5e20",
    textAlign: "right",
    marginBottom: 6,
  },
  cashConfirmAmount: {
    fontFamily: "NotoNaskhArabic_500Medium",
    fontSize: 13,
    color: "#333",
    textAlign: "right",
    marginBottom: 10,
  },
  cashConfirmButton: {
    backgroundColor: "#2e7d32",
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: "center",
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
    borderColor: "rgba(152, 132, 180, 0.25)",
  },
  ledgerCardCashDone: {
    borderColor: "rgba(46, 125, 50, 0.45)",
    backgroundColor: "rgba(46, 125, 50, 0.06)",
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
    color: "#1f153b",
    flex: 1,
    textAlign: "right",
  },
  ledgerCardAmount: {
    fontFamily: "NotoNaskhArabic_700Bold",
    fontSize: 15,
    color: ACCENT,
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
  cashConfirmHint: {
    fontFamily: "NotoNaskhArabic_400Regular",
    fontSize: 12,
    color: "#555",
    textAlign: "right",
    marginTop: 4,
    lineHeight: 17,
  },
  saleFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: "#f0eff7",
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
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  headerActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  logBtn: {
    padding: 8,
    borderRadius: 12,
    backgroundColor: "rgba(152, 132, 180, 0.5)",
    borderWidth: 1,
    borderColor: "rgba(152, 132, 180, 0.5)",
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
    borderColor: "#f0eff7",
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
    color: "#1f153b",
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
    color: ACCENT,
    marginBottom: 6,
    textAlign: "right",
  },
  logCardItems: {
    marginBottom: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: "#f0eff7",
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
    borderTopColor: "#f0eff7",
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
    borderBottomColor: "#f0eff7",
  },
  modalTitle: {
    fontFamily: "NotoNaskhArabic_700Bold",
    fontSize: 20,
    color: "#1f153b",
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
    borderTopColor: "#f0eff7",
  },
  formSection: {
    marginBottom: 20,
  },
  formLabel: {
    fontFamily: "NotoNaskhArabic_600SemiBold",
    fontSize: 14,
    color: "#1f153b",
    marginBottom: 8,
    textAlign: "right",
  },
  clientSelectBtn: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 14,
    backgroundColor: "rgba(152, 132, 180, 0.5)",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(152, 132, 180, 0.5)",
  },
  clientSelectText: {
    fontFamily: "NotoNaskhArabic_500Medium",
    fontSize: 14,
    color: "#333",
    textAlign: "right",
  },
  pickerContainer: {
    backgroundColor: "rgba(152, 132, 180, 0.5)",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(152, 132, 180, 0.5)",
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
    borderColor: "rgba(152, 132, 180, 0.5)",
    backgroundColor: "#fff",
    alignItems: "center",
  },
  itemTypeBtnActive: {
    backgroundColor: ACCENT,
    borderColor: ACCENT,
  },
  itemTypeBtnText: {
    fontFamily: "NotoNaskhArabic_500Medium",
    fontSize: 14,
    color: "#666",
  },
  itemTypeBtnTextActive: {
    color: "#fff",
    fontFamily: "NotoNaskhArabic_600SemiBold",
  },
  servicePickerContainer: {
    backgroundColor: "rgba(152, 132, 180, 0.5)",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(152, 132, 180, 0.5)",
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
    backgroundColor: "rgba(152, 132, 180, 0.5)",
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: "rgba(152, 132, 180, 0.5)",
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
    backgroundColor: "rgba(152, 132, 180, 0.5)",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(152, 132, 180, 0.5)",
  },
  itemRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(152, 132, 180, 0.5)",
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
    borderTopColor: ACCENT,
  },
  totalLabel: {
    fontFamily: "NotoNaskhArabic_700Bold",
    fontSize: 16,
    color: "#1f153b",
  },
  totalValue: {
    fontFamily: "NotoNaskhArabic_700Bold",
    fontSize: 18,
    color: ACCENT,
  },
  cancelBtn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(152, 132, 180, 0.5)",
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
    backgroundColor: "rgba(152, 132, 180, 0.5)",
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: "rgba(152, 132, 180, 0.5)",
    fontFamily: "NotoNaskhArabic_500Medium",
    fontSize: 14,
    color: "#333",
  },
  dateRangeContainer: {
    marginBottom: 16,
    padding: 12,
    backgroundColor: "rgba(152, 132, 180, 0.5)",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(152, 132, 180, 0.5)",
  },
  dateRangeLabel: {
    fontFamily: "NotoNaskhArabic_600SemiBold",
    fontSize: 14,
    color: "#1f153b",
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
    borderColor: "rgba(152, 132, 180, 0.5)",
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
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  datePickerHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#f0eff7",
    backgroundColor: "rgba(152, 132, 180, 0.5)",
  },
  datePickerHeaderLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  datePickerTitle: {
    fontFamily: "NotoNaskhArabic_700Bold",
    fontSize: 18,
    color: "#1f153b",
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
    borderTopColor: "#f0eff7",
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
    backgroundColor: "rgba(152, 132, 180, 0.5)",
    borderRadius: 12,
    marginBottom: 12,
    minWidth: 200,
    alignItems: "center",
  },
  hijriDateText: {
    fontFamily: "NotoNaskhArabic_600SemiBold",
    fontSize: 16,
    color: ACCENT,
    textAlign: "center",
  },
  clientOption: {
    paddingVertical: 14,
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#f0eff7",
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
    backgroundColor: "rgba(152, 132, 180, 0.5)",
    borderWidth: 1,
    borderColor: ACCENT,
  },
  itemNameDisplay: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 8,
    padding: 12,
    backgroundColor: "rgba(152, 132, 180, 0.5)",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(152, 132, 180, 0.5)",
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
    borderColor: ACCENT,
    borderStyle: "dashed",
  },
});
