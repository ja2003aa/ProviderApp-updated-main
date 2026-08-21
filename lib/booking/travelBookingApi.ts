import { getFunctions, httpsCallable } from 'firebase/functions';

export type TravelBookingDecision = 'approve' | 'reject';

/**
 * Payload aligned with the published callable.
 * `action` is sent as an alias of `decision` for server compatibility.
 */
export type RespondToTravelBookingRequestParams = {
  orderId: string;
  decision: TravelBookingDecision;
  action: TravelBookingDecision;
  travelFee?: number;
  depositAmount?: number;
};

export type RespondToTravelBookingRequestResult = {
  ok?: boolean;
  orderId?: string;
  [key: string]: unknown;
};

function asFiniteNumber(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim()) {
    const n = Number(value);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

/**
 * Sole client entry for travel approve/reject.
 * Server recalculates totals, sets deposit deadline, and notifies the client.
 * Region: us-central1 (same as other provider callables).
 */
export async function respondToTravelBookingRequest(
  orderId: string,
  decision: TravelBookingDecision,
  pricing?: { travelFee?: number; depositAmount?: number }
): Promise<RespondToTravelBookingRequestResult> {
  const trimmed = String(orderId || '').trim();
  if (!trimmed) {
    throw new Error('معرّف الطلب مفقود');
  }

  const payload: RespondToTravelBookingRequestParams = {
    orderId: trimmed,
    decision,
    action: decision,
  };

  if (decision === 'approve') {
    const travelFee = asFiniteNumber(pricing?.travelFee ?? 0);
    const depositAmount = asFiniteNumber(pricing?.depositAmount);
    if (travelFee == null || travelFee < 0) {
      throw Object.assign(new Error('رسوم السفر غير صالحة'), {
        code: 'functions/invalid-argument',
      });
    }
    if (depositAmount == null || depositAmount <= 0) {
      throw Object.assign(new Error('مبلغ العربون يجب أن يكون أكبر من صفر'), {
        code: 'functions/invalid-argument',
      });
    }
    payload.travelFee = travelFee;
    payload.depositAmount = depositAmount;
  }

  const callable = httpsCallable<
    RespondToTravelBookingRequestParams,
    RespondToTravelBookingRequestResult
  >(getFunctions(undefined, 'us-central1'), 'respondToTravelBookingRequest');

  const result = await callable(payload);
  return result.data ?? { ok: true, orderId: trimmed };
}

export function travelBookingCallableErrorMessage(error: unknown): string {
  const code =
    error && typeof error === 'object' && 'code' in error
      ? String((error as { code?: string }).code || '')
      : '';
  const message =
    error && typeof error === 'object' && 'message' in error
      ? String((error as { message?: string }).message || '')
      : '';
  const details =
    error && typeof error === 'object' && 'details' in error
      ? (error as { details?: unknown }).details
      : undefined;
  const detailsText =
    typeof details === 'string'
      ? details
      : details && typeof details === 'object' && details !== null && 'message' in details
        ? String((details as { message?: unknown }).message || '')
        : '';

  // Prefer the server's own Arabic/English message when present (strip Firebase prefix).
  const cleanedMessage = message
    .replace(/^Firebase:\s*/i, '')
    .replace(/\s*\(functions\/[a-z-]+\)\.?\s*$/i, '')
    .trim();

  if (code.includes('not-found') || /not-found/i.test(message)) {
    return 'خدمة الموافقة على السفر غير منشورة. أعد نشر دوال تطبيق العميلات.';
  }
  if (code.includes('failed-precondition') || /failed-precondition/i.test(message)) {
    return cleanedMessage || 'هذا الطلب لم يعد بانتظار الموافقة.';
  }
  if (code.includes('deadline-exceeded') || /deadline-exceeded/i.test(message)) {
    return cleanedMessage || 'انتهت مهلة الرد على طلب السفر (8 ساعات).';
  }
  if (code.includes('permission-denied') || /permission-denied/i.test(message)) {
    return cleanedMessage || 'ليس لديكِ صلاحية للرد على هذا الطلب.';
  }
  if (code.includes('unauthenticated') || /unauthenticated/i.test(message)) {
    return cleanedMessage || 'يلزم تسجيل الدخول للرد على طلب السفر.';
  }
  if (code.includes('invalid-argument') || /invalid-argument/i.test(message)) {
    return (
      detailsText ||
      cleanedMessage ||
      'تحققي من مبلغ العربون (يجب أن يكون أكبر من صفر ولا يتجاوز الإجمالي).'
    );
  }
  if (cleanedMessage) return cleanedMessage;
  return 'تعذّر إرسال الرد. حاولي مرة أخرى.';
}
