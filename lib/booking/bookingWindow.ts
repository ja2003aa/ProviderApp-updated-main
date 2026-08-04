/**
 * Shared booking window rules (min notice + max period).
 * Customer app should enforce these; provider manual bookings may bypass min notice.
 */

import { addMonths, addDays, startOfDay, format } from 'date-fns';
import { ar } from 'date-fns/locale';
import type { ProviderProfile } from '../provider/types';

export type BookingWindowProfile = Pick<
  ProviderProfile,
  | 'maxBookingPeriodType'
  | 'maxBookingMonths'
  | 'maxBookingDate'
  | 'minBookingNoticeType'
  | 'minBookingNoticeValue'
>;

export interface BookingWindowOptions {
  /** Provider manual bookings skip minimum notice */
  bypassMinNotice?: boolean;
  now?: Date;
}

export const MIN_NOTICE_HOUR_OPTIONS = [1, 2, 3, 4, 6, 12, 24] as const;
export const MIN_NOTICE_DAY_OPTIONS = [1, 2, 3, 7, 14] as const;

export function hasMinBookingNotice(
  profile: BookingWindowProfile | null | undefined
): boolean {
  if (!profile?.minBookingNoticeType || !profile.minBookingNoticeValue) return false;
  return profile.minBookingNoticeValue > 0;
}

/** Latest calendar date clients may book (end of day). */
export function getMaxBookingDate(
  profile: BookingWindowProfile | null | undefined,
  now: Date = new Date()
): Date | null {
  if (!profile?.maxBookingPeriodType) return null;

  if (profile.maxBookingPeriodType === 'months' && profile.maxBookingMonths) {
    const maxDate = addMonths(now, profile.maxBookingMonths);
    maxDate.setHours(23, 59, 59, 999);
    return maxDate;
  }

  if (profile.maxBookingPeriodType === 'custom' && profile.maxBookingDate) {
    const customDate = new Date(`${profile.maxBookingDate}T00:00:00`);
    customDate.setHours(23, 59, 59, 999);
    return customDate;
  }

  return null;
}

/**
 * Earliest moment a client may book.
 * - hours: rolling from now
 * - days: start of calendar day (today + N days)
 */
export function getEarliestBookableTime(
  profile: BookingWindowProfile | null | undefined,
  now: Date = new Date()
): Date | null {
  if (!hasMinBookingNotice(profile)) return null;

  const value = profile!.minBookingNoticeValue!;
  if (profile!.minBookingNoticeType === 'hours') {
    return new Date(now.getTime() + value * 60 * 60 * 1000);
  }

  if (profile!.minBookingNoticeType === 'days') {
    return addDays(startOfDay(now), value);
  }

  return null;
}

/** True when the whole calendar day is before the earliest bookable day/time. */
export function isDateBeforeMinNotice(
  date: Date,
  profile: BookingWindowProfile | null | undefined,
  options: BookingWindowOptions = {}
): boolean {
  if (options.bypassMinNotice || !hasMinBookingNotice(profile)) return false;

  const earliest = getEarliestBookableTime(profile, options.now);
  if (!earliest) return false;

  const dateOnly = startOfDay(date);

  if (profile!.minBookingNoticeType === 'days') {
    return dateOnly < startOfDay(earliest);
  }

  const endOfDate = new Date(dateOnly);
  endOfDate.setHours(23, 59, 59, 999);
  return endOfDate < earliest;
}

/** True when slot start is earlier than allowed minimum notice. */
export function isSlotBeforeMinNotice(
  slotStart: Date,
  profile: BookingWindowProfile | null | undefined,
  options: BookingWindowOptions = {}
): boolean {
  if (options.bypassMinNotice || !hasMinBookingNotice(profile)) return false;

  const earliest = getEarliestBookableTime(profile, options.now);
  if (!earliest) return false;

  return slotStart < earliest;
}

export function getMinNoticeSummary(
  profile: BookingWindowProfile | null | undefined
): string {
  if (!hasMinBookingNotice(profile)) return 'بدون حد أدنى';

  const v = profile!.minBookingNoticeValue!;
  if (profile!.minBookingNoticeType === 'hours') {
    if (v === 1) return 'ساعة واحدة على الأقل';
    if (v === 2) return 'ساعتين على الأقل';
    return `${v} ساعات على الأقل`;
  }

  if (v === 1) return 'يوم واحد على الأقل';
  if (v === 2) return 'يومين على الأقل';
  return `${v} أيام على الأقل`;
}

export function getMinNoticeBlockReason(
  profile: BookingWindowProfile | null | undefined
): string {
  if (!hasMinBookingNotice(profile)) return '';

  const v = profile!.minBookingNoticeValue!;
  if (profile!.minBookingNoticeType === 'hours') {
    if (v === 1) return 'يجب الحجز قبل الموعد بساعة واحدة على الأقل';
    if (v === 2) return 'يجب الحجز قبل الموعد بساعتين على الأقل';
    return `يجب الحجز قبل الموعد بـ ${v} ساعات على الأقل`;
  }

  const earliest = getEarliestBookableTime(profile);
  if (earliest) {
    return `لا يمكن الحجز قبل ${format(earliest, 'EEEE، d MMMM yyyy', { locale: ar })}`;
  }

  if (v === 1) return 'يجب الحجز قبل الموعد بيوم واحد على الأقل';
  if (v === 2) return 'يجب الحجز قبل الموعد بيومين على الأقل';
  return `يجب الحجز قبل الموعد بـ ${v} أيام على الأقل`;
}
