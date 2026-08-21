import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  serverTimestamp,
  updateDoc,
} from 'firebase/firestore';
import { db } from '../firebase';
import {
  normalizePromoCodeInput,
  type PromoCodeEditorPayload,
  type StylistPromoCode,
} from './stylistPromoCodeModel';

function promoCodesCollection(stylistId: string) {
  return collection(db, 'stylists', stylistId, 'promoCodes');
}

function promoCodeDoc(stylistId: string, codeId: string) {
  return doc(db, 'stylists', stylistId, 'promoCodes', codeId);
}

function normalizeOptionalNumber(value: unknown): number | null {
  if (value == null || value === '') return null;
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return null;
  if (parsed === 0) return 0;
  return parsed > 0 ? parsed : null;
}

function normalizePromoPayload(input: PromoCodeEditorPayload) {
  const discountType = input.discountType === 'amount' ? 'amount' : 'percent';
  const value = Number(input.value);

  if (!Number.isFinite(value) || value <= 0) {
    throw new Error('أدخلي قيمة خصم صحيحة أكبر من صفر.');
  }

  if (discountType === 'percent' && value > 80) {
    throw new Error('الحد الأقصى للخصم النسبي هو 80%.');
  }

  const code = normalizePromoCodeInput(input.code);
  if (!code) {
    throw new Error('أدخلي كود الخصم.');
  }

  return {
    code,
    discountType,
    value: discountType === 'amount' ? Math.round(value * 100) / 100 : Math.round(value),
    isActive: input.isActive !== false,
    label: String(input.label || '').trim() || null,
    minOrderTotal: normalizeOptionalNumber(input.minOrderTotal),
    maxUsesPerUser: (() => {
      const parsed = normalizeOptionalNumber(input.maxUsesPerUser);
      if (parsed === 0) return 0;
      if (parsed != null && parsed > 0) return parsed;
      return 1;
    })(),
    maxTotalUses: normalizeOptionalNumber(input.maxTotalUses),
    startAt: input.startAt || null,
    endAt: input.endAt || null,
  };
}

export function subscribeStylistPromoCodes(
  stylistId: string,
  onChange: (items: StylistPromoCode[]) => void,
  onError?: (error: Error) => void
) {
  if (!stylistId) {
    onChange([]);
    return () => {};
  }

  return onSnapshot(
    promoCodesCollection(stylistId),
    (snapshot) => {
      const items = snapshot.docs.map((item) => ({
        id: item.id,
        ...(item.data() as Omit<StylistPromoCode, 'id'>),
      }));

      items.sort((left, right) => {
        const leftTime = left.createdAt?.toMillis?.() || 0;
        const rightTime = right.createdAt?.toMillis?.() || 0;
        return rightTime - leftTime;
      });

      onChange(items);
    },
    (error) => onError?.(error as Error)
  );
}

export async function createStylistPromoCode(stylistId: string, input: PromoCodeEditorPayload) {
  if (!stylistId) {
    throw new Error('تعذر تحديد حساب الصالون.');
  }

  const payload = normalizePromoPayload(input);

  const docRef = await addDoc(promoCodesCollection(stylistId), {
    ...payload,
    usageCount: 0,
    lastUsedAt: null,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  return docRef.id;
}

export async function updateStylistPromoCode(
  stylistId: string,
  codeId: string,
  input: PromoCodeEditorPayload
) {
  if (!stylistId || !codeId) {
    throw new Error('تعذر تحديث كود الخصم.');
  }

  const payload = normalizePromoPayload(input);

  await updateDoc(promoCodeDoc(stylistId, codeId), {
    ...payload,
    updatedAt: serverTimestamp(),
  });
}

export async function setStylistPromoCodeActive(
  stylistId: string,
  codeId: string,
  isActive: boolean
) {
  if (!stylistId || !codeId) {
    throw new Error('تعذر تحديث حالة الكود.');
  }

  await updateDoc(promoCodeDoc(stylistId, codeId), {
    isActive: isActive === true,
    updatedAt: serverTimestamp(),
  });
}

export async function deleteStylistPromoCode(
  stylistId: string,
  codeId: string,
  usageCount = 0
) {
  if (!stylistId || !codeId) {
    throw new Error('تعذر حذف كود الخصم.');
  }

  if (Number(usageCount) > 0) {
    throw new Error('لا يمكن حذف كود تم استخدامه. يمكنك إيقافه بدلاً من ذلك.');
  }

  await deleteDoc(promoCodeDoc(stylistId, codeId));
}
