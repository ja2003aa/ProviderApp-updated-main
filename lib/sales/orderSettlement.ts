import {
  doc,
  getDoc,
  serverTimestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { auth, db } from '../firebase';
import { OrderItemFinalPriceStatus } from '../constants/orderItemFinalPrice';
import { computeOrderPriceRollupStatus } from './orderPricing';
import { OFF_APP_PAYMENT_LABEL_AR } from './paymentLabels';
import {
  paymentAmountPatchFromTotals,
  resolveOrderPaymentAmounts,
} from './orderPaymentAmounts';
import {
  appendOrderLedgerEvent,
  appendOrderLedgerEventToBatch,
  grandTotalChangeNoteAr,
} from './orderLedger';
import { buildOrderRollupFields } from './reconcileOrderFromBookings';
import {
  computeSettlementDirection,
  roundMoney,
  settlementDirectionLabelAr,
} from './settlementHelpers';
import type {
  OrderRangeFinalPriceInput,
  SubmitOrderSettlementInput,
} from './settlementTypes';
import type { SaleItem } from './types';

type SettlementOrderDoc = {
  grandTotal?: number;
  total?: number;
  amountPaidTotal?: number;
  amountOutstanding?: number;
  outstandingTotal?: number;
  paymentStatus?: string;
  orderStatus?: string;
  paymentPlanType?: string;
  userId?: string;
  stylistId?: string;
  providerId?: string;
  items?: Array<Record<string, unknown>>;
  homeServiceFee?: number;
  subtotalExtras?: number;
  specExtraFeeTotal?: number;
  platformFee?: number;
  discountTotal?: number;
  discount?: number;
  taxTotal?: number;
  tax?: number;
  settlement?: unknown;
  settlementProposal?: unknown;
};

const EPS = 0.005;

function saleItemsFromOrderLines(items: Record<string, unknown>[]): SaleItem[] {
  return items.map((line, index) => {
    const pricingType =
      line.pricingType === 'range' || line.priceTypeSnapshot === 'range' ? 'range' : 'fixed';
    return {
      id: String(line.id ?? `line-${index}`),
      type: (line.type === 'product' ? 'product' : 'service') as SaleItem['type'],
      name: String(line.name ?? line.serviceNameSnapshot ?? line.serviceName ?? 'خدمة'),
      unitPrice: Number(line.unitPrice ?? line.price ?? 0),
      discount: Number(line.discount ?? 0),
      total: Number(line.total ?? 0),
      pricingType,
      needsFinalPrice: line.needsFinalPrice === true,
      finalPrice: line.finalPrice != null ? Number(line.finalPrice) : null,
      finalPriceStatus:
        (line.finalPriceStatus as SaleItem['finalPriceStatus']) ??
        OrderItemFinalPriceStatus.NOT_NEEDED,
      finalPriceUpdatedAt: null,
      finalPriceUpdatedBy:
        typeof line.finalPriceUpdatedBy === 'string' ? line.finalPriceUpdatedBy : null,
      bookingId: typeof line.bookingId === 'string' ? line.bookingId : null,
    };
  });
}

async function updateOrderLineFinalPriceDirect(
  orderId: string,
  lineId: string,
  finalPrice: number,
  updatedBy: string | null
): Promise<void> {
  const orderRef = doc(db, 'orders', orderId);
  const snap = await getDoc(orderRef);
  if (!snap.exists()) {
    throw new Error('الطلب غير موجود');
  }
  const order = { id: snap.id, ...snap.data() } as SettlementOrderDoc;
  const rawItems = Array.isArray(order.items) ? [...order.items] : [];
  const lineIdx = rawItems.findIndex((line) => String(line.id ?? '') === lineId);
  if (lineIdx < 0) {
    throw new Error('بند الخدمة غير موجود في الطلب');
  }

  const previousAmounts = resolveOrderPaymentAmounts(order);

  const line = { ...(rawItems[lineIdx] as Record<string, unknown>) };
  const nowIso = new Date().toISOString();
  line.unitPrice = finalPrice;
  line.total = finalPrice;
  line.baseUnitPriceSnapshot = finalPrice;
  line.needsFinalPrice = false;
  line.finalPrice = finalPrice;
  line.finalPriceStatus = OrderItemFinalPriceStatus.PRICE_UPDATED;
  line.finalPriceUpdatedAt = nowIso;
  line.finalPriceUpdatedBy = updatedBy;
  line.pricingType = line.pricingType || 'range';
  line.priceTypeSnapshot = line.priceTypeSnapshot || 'range';
  rawItems[lineIdx] = line;

  const rollupItems = saleItemsFromOrderLines(rawItems);
  const orderPriceRollupStatus = computeOrderPriceRollupStatus(rollupItems);
  const rollup = buildOrderRollupFields(rawItems, order, { orderPriceRollupStatus });

  const batch = writeBatch(db);
  batch.update(orderRef, {
    ...rollup,
    updatedAt: serverTimestamp(),
  });

  if (
    Math.abs(previousAmounts.grandTotal - rollup.grandTotal) > EPS ||
    Math.abs(previousAmounts.outstanding - rollup.amountOutstanding) > EPS
  ) {
    appendOrderLedgerEventToBatch(batch, {
      orderId,
      type: 'grand_total_updated',
      amount: 0,
      status: 'recorded',
      previousGrandTotal: previousAmounts.grandTotal,
      newGrandTotal: rollup.grandTotal,
      previousOutstanding: previousAmounts.outstanding,
      newOutstanding: rollup.amountOutstanding,
      note: grandTotalChangeNoteAr(
        previousAmounts.grandTotal,
        rollup.grandTotal,
        previousAmounts.outstanding,
        rollup.amountOutstanding
      ),
      userId: order.userId ?? null,
      stylistId: order.stylistId ?? null,
      providerId: order.providerId ?? null,
    });
  }

  await batch.commit();
}

/**
 * Save range final prices before opening the artist settlement modal.
 * Lines with `bookingId` sync through the booking; others update the order line directly.
 */
export async function saveOrderRangeFinalPrices(
  orderId: string,
  entries: OrderRangeFinalPriceInput[]
): Promise<void> {
  const id = orderId?.trim();
  if (!id) throw new Error('معرّف الطلب غير صالح');
  if (!entries.length) return;

  const updatedBy = auth.currentUser?.uid ?? null;

  for (const entry of entries) {
    const price = roundMoney(entry.finalPrice);
    if (!Number.isFinite(price) || price <= 0) {
      throw new Error('أدخلي سعراً نهائياً صحيحاً لكل خدمة بنطاق سعر');
    }
    const bookingId = entry.bookingId?.trim();
    if (bookingId) {
      const { updateBookingFinalPrice } = await import('../calendar/firebase');
      await updateBookingFinalPrice(bookingId, price);
      continue;
    }
    await updateOrderLineFinalPriceDirect(id, entry.lineId, price, updatedBy);
  }
}

export type SubmitOrderSettlementResult = {
  direction: 'decrease' | 'increase' | 'unchanged';
  appliedImmediately: boolean;
};

/**
 * Artist settlement — adjust outstanding amount after service (تسوية المبلغ).
 * - Decrease / unchanged: applied immediately on the order.
 * - Increase: stored as `settlementProposal` pending customer approval.
 */
export async function submitOrderSettlement(
  orderId: string,
  input: SubmitOrderSettlementInput
): Promise<SubmitOrderSettlementResult> {
  const id = orderId?.trim();
  if (!id) throw new Error('معرّف الطلب غير صالح');

  const proposedOutstanding = roundMoney(input.proposedOutstanding);
  if (!Number.isFinite(proposedOutstanding) || proposedOutstanding < 0) {
    throw new Error('المتبقي الجديد غير صالح');
  }

  const orderRef = doc(db, 'orders', orderId);
  const snap = await getDoc(orderRef);
  if (!snap.exists()) {
    throw new Error('الطلب غير موجود');
  }
  const order = { id: snap.id, ...snap.data() } as SettlementOrderDoc;

  const proposal = order.settlementProposal as { status?: string } | null | undefined;
  if (proposal?.status === 'pending_customer') {
    throw new Error('يوجد طلب تعديل مبلغ بانتظار موافقة العميلة');
  }

  const rawItems = Array.isArray(order.items) ? order.items : [];
  const rollupItems = saleItemsFromOrderLines(rawItems);
  if (rollupItems.some((item) => item.needsFinalPrice)) {
    throw new Error('ثبّتي السعر النهائي لخدمات النطاق قبل تسوية المبلغ');
  }

  const resolved = resolveOrderPaymentAmounts(order);
  const previousOutstanding = resolved.outstanding;
  const paid = resolved.paidAmount;
  const grandTotal = resolved.grandTotal;

  if (previousOutstanding <= EPS && paid > EPS && grandTotal - paid <= EPS) {
    throw new Error('الطلب مدفوع بالكامل — لا يمكن تسوية المبلغ');
  }

  const direction = computeSettlementDirection(previousOutstanding, proposedOutstanding);
  const reasonCodes = (input.reasonCodes ?? [])
    .map((c) => String(c).trim())
    .filter(Boolean);
  const legacySingle = input.reasonCode?.trim();
  if (legacySingle && !reasonCodes.includes(legacySingle)) {
    reasonCodes.push(legacySingle);
  }
  const reasonDetails = input.reasonDetails?.trim() || '';
  const legacyReason = input.reason?.trim() || null;

  if (direction === 'increase' || direction === 'decrease') {
    if (reasonCodes.length === 0) {
      throw new Error('اختاري سبباً واحداً على الأقل لتسوية المبلغ');
    }
  }
  if (!reasonDetails) {
    throw new Error('أدخلي تفاصيل تسوية المبلغ');
  }

  const updatedBy = auth.currentUser?.uid ?? null;
  const ts = serverTimestamp();
  const reasonPayload = {
    reasonCodes,
    reasonCode: reasonCodes[0] ?? null,
    reasonDetails,
    reason: legacyReason ?? reasonDetails,
  };

  if (direction === 'increase') {
    await updateDoc(orderRef, {
      settlementProposal: {
        proposedOutstanding,
        previousOutstanding,
        direction,
        ...reasonPayload,
        status: 'pending_customer',
        proposedAt: ts,
        proposedBy: updatedBy,
      },
      updatedAt: ts,
    });
    await appendOrderLedgerEvent({
      orderId: id,
      type: 'settlement_proposal',
      amount: proposedOutstanding,
      status: 'pending_customer',
      previousOutstanding,
      newOutstanding: proposedOutstanding,
      reasonDetails,
      note: `بانتظار موافقة العميلة — ${settlementDirectionLabelAr(direction)}`,
      userId: order.userId ?? null,
      stylistId: order.stylistId ?? null,
      providerId: order.providerId ?? null,
    });
    return { direction, appliedImmediately: false };
  }

  const newGrandTotal = roundMoney(paid + proposedOutstanding);
  const paymentPatch = paymentAmountPatchFromTotals(newGrandTotal, paid);

  await updateDoc(orderRef, {
    grandTotal: paymentPatch.grandTotal,
    total: paymentPatch.total,
    amountOutstanding: paymentPatch.amountOutstanding,
    outstandingTotal: paymentPatch.outstandingTotal,
    remainingAmountRequired: paymentPatch.remainingAmountRequired,
    paymentStatus: paymentPatch.paymentStatus,
    orderStatus: paymentPatch.orderStatus,
    settlement: {
      at: ts,
      by: updatedBy,
      ...reasonPayload,
      previousOutstanding,
      proposedOutstanding,
      direction,
      previousGrandTotal: grandTotal,
      newGrandTotal: paymentPatch.grandTotal,
    },
    settlementProposal: null,
    updatedAt: ts,
  });

  await appendOrderLedgerEvent({
    orderId: id,
    type: 'artist_settlement',
    amount: proposedOutstanding,
    status: 'applied',
    previousGrandTotal: grandTotal,
    newGrandTotal: paymentPatch.grandTotal,
    previousOutstanding,
    newOutstanding: proposedOutstanding,
    reasonDetails,
    note: `تسوية المبلغ — ${settlementDirectionLabelAr(direction)}`,
    userId: order.userId ?? null,
    stylistId: order.stylistId ?? null,
    providerId: order.providerId ?? null,
  });

  return { direction, appliedImmediately: true };
}

export function assertCanConfirmRemainingCash(order: SettlementOrderDoc): void {
  const proposal = order.settlementProposal as { status?: string } | null | undefined;
  if (proposal?.status === 'pending_customer') {
    throw new Error(
      `بانتظار موافقة العميلة على المبلغ المقترح قبل تسجيل ${OFF_APP_PAYMENT_LABEL_AR}`
    );
  }

  const rawItems = Array.isArray(order.items) ? order.items : [];
  const rollupItems = saleItemsFromOrderLines(rawItems);
  if (rollupItems.some((item) => item.needsFinalPrice)) {
    throw new Error(`ثبّتي السعر النهائي قبل تسجيل ${OFF_APP_PAYMENT_LABEL_AR}`);
  }
}
