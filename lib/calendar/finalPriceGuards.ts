import { FinalPriceStatus } from '../constants/finalPriceStatus';
import { OrderItemFinalPriceStatus } from '../constants/orderItemFinalPrice';

export const FINAL_PRICE_LOCKED_MESSAGE =
  'تم تثبيت السعر النهائي مسبقاً ولا يمكن تعديله.';

/** True when stylist/artist must not enter or change final price again. */
export function isArtistFinalPriceLocked(
  finalPriceStatus?: string | null,
  finalPrice?: number | null
): boolean {
  const s = String(finalPriceStatus ?? '').trim().toLowerCase();
  if (
    s === FinalPriceStatus.PRICE_UPDATED ||
    s === FinalPriceStatus.FINAL_PRICE_DONE_BY_ADMIN ||
    s === OrderItemFinalPriceStatus.FINALIZED ||
    s === 'finalized'
  ) {
    return true;
  }
  if (typeof finalPrice === 'number' && Number.isFinite(finalPrice) && finalPrice > 0) {
    return true;
  }
  return false;
}
