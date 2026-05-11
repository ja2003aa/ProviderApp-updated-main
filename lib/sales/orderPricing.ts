import {
  OrderItemFinalPriceStatus,
  type OrderItemFinalPriceStatusValue,
} from '../constants/orderItemFinalPrice';
import type {
  OrderItemPricingType,
  OrderPriceRollupStatus,
  SaleItem,
} from './types';

/**
 * Aggregated order-level pricing state from per-line `SaleItem` fields only.
 */
export function computeOrderPriceRollupStatus(items: SaleItem[]): OrderPriceRollupStatus {
  if (items.length === 0) return 'all_items_finalized';
  if (items.some((i) => i.needsFinalPrice)) return 'pending_final_prices';

  /** Line still needs platform/salon admin action on the order (excludes pure `finalized` / `not_needed`). */
  const needsAdminAttention = items.some(
    (i) =>
      i.finalPriceStatus === OrderItemFinalPriceStatus.AWAITING_ADMIN_DECISION ||
      i.finalPriceStatus === OrderItemFinalPriceStatus.PRICE_UPDATED
  );
  const hasFinalized = items.some(
    (i) => i.finalPriceStatus === OrderItemFinalPriceStatus.FINALIZED
  );
  const hasNotNeeded = items.some(
    (i) => i.finalPriceStatus === OrderItemFinalPriceStatus.NOT_NEEDED
  );

  if (needsAdminAttention && (hasFinalized || hasNotNeeded)) return 'mixed';
  if (needsAdminAttention) return 'awaiting_admin';

  const uniq = new Set(items.map((i) => i.finalPriceStatus));
  if (uniq.size > 1) return 'mixed';
  return 'all_items_finalized';
}

/**
 * Ensures every `SaleItem` has explicit final-pricing fields before persisting to Firestore.
 * Call this from any code path that writes `orders` (Provider `addSale`, tests, or copied logic).
 */
export function completeSaleItemsForOrderWrite(items: SaleItem[]): SaleItem[] {
  return items.map(completeOneSaleItemForWrite);
}

function completeOneSaleItemForWrite(item: SaleItem): SaleItem {
  const pricingType: OrderItemPricingType = item.pricingType;
  const finalPrice = item.finalPrice ?? null;
  const finalPriceUpdatedAt = item.finalPriceUpdatedAt ?? null;
  const finalPriceUpdatedBy = item.finalPriceUpdatedBy ?? null;

  if (pricingType === 'fixed') {
    return {
      ...item,
      needsFinalPrice: false,
      finalPrice,
      finalPriceStatus: item.finalPriceStatus ?? OrderItemFinalPriceStatus.NOT_NEEDED,
      finalPriceUpdatedAt,
      finalPriceUpdatedBy,
    };
  }

  let needsFinalPrice = item.needsFinalPrice;
  let finalPriceStatus: OrderItemFinalPriceStatusValue =
    item.finalPriceStatus ?? OrderItemFinalPriceStatus.NOT_NEEDED;

  if (
    finalPriceStatus === OrderItemFinalPriceStatus.AWAITING_ADMIN_DECISION ||
    finalPriceStatus === OrderItemFinalPriceStatus.PRICE_UPDATED ||
    finalPriceStatus === OrderItemFinalPriceStatus.FINALIZED
  ) {
    needsFinalPrice = false;
  } else if (needsFinalPrice === undefined) {
    needsFinalPrice = true;
  }

  return {
    ...item,
    needsFinalPrice: !!needsFinalPrice,
    finalPrice,
    finalPriceStatus,
    finalPriceUpdatedAt,
    finalPriceUpdatedBy,
  };
}
