import type { CalendarEvent } from '../../types/calendar';
import { isArtistFinalPriceLocked } from './finalPriceGuards';

export function isRangePriceEvent(event: Pick<CalendarEvent, 'priceTypeSnapshot'>): boolean {
  return event.priceTypeSnapshot === 'range';
}

/** Range booking that still needs stylist to enter final price. */
export function eventNeedsFinalPrice(
  event: Pick<CalendarEvent, 'priceTypeSnapshot' | 'finalPriceStatus' | 'finalPrice'>
): boolean {
  if (!isRangePriceEvent(event)) {
    return false;
  }
  return !isArtistFinalPriceLocked(event.finalPriceStatus, event.finalPrice);
}

export function canShowFinalPriceAction(
  event: Pick<CalendarEvent, 'priceTypeSnapshot'>
): boolean {
  return isRangePriceEvent(event);
}
