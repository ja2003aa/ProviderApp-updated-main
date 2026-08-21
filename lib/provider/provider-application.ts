import {
  collection,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import { db } from '../firebase';
import { fetchPlatformSettings, PLATFORM_SETTING_MESSAGES } from '../platform/platformSettings';
import { isValidSaudiMobileE164 } from '../auth/normalizePhone';
import { findStylistIdByReferralCode } from '../referral/firebase';
import { isValidReferralCodeFormat, normalizeReferralCodeInput } from '../referral/referralCode';

const STYLISTS = 'stylists';
const APPLICATIONS = 'providerApplications';

export type SubmitProviderApplicationResult = 'submitted' | 'already_pending';

function applicationDocId(phoneE164: string): string {
  return phoneE164.replace(/^\+/, '');
}

export async function findActivatedStylistByPhone(
  phoneE164: string
): Promise<{ stylistId: string } | null> {
  if (!isValidSaudiMobileE164(phoneE164)) return null;

  const byPhone = query(
    collection(db, STYLISTS),
    where('phone', '==', phoneE164),
    limit(1)
  );
  const phoneSnap = await getDocs(byPhone);
  if (!phoneSnap.empty) {
    return { stylistId: phoneSnap.docs[0].id };
  }

  const byAuthPhone = query(
    collection(db, STYLISTS),
    where('authPhoneNumber', '==', phoneE164),
    limit(1)
  );
  const authPhoneSnap = await getDocs(byAuthPhone);
  if (!authPhoneSnap.empty) {
    return { stylistId: authPhoneSnap.docs[0].id };
  }

  return null;
}

export type SubmitProviderApplicationOptions = {
  referralCode?: string | null;
};

export async function validateReferralCodeForApplication(
  rawCode: string
): Promise<{ valid: true; code: string; referrerStylistId: string } | { valid: false }> {
  const code = normalizeReferralCodeInput(rawCode);
  if (!code) {
    return { valid: false };
  }
  if (!isValidReferralCodeFormat(code)) {
    return { valid: false };
  }
  const referrerStylistId = await findStylistIdByReferralCode(code);
  if (!referrerStylistId) {
    return { valid: false };
  }
  return { valid: true, code, referrerStylistId };
}

export async function submitProviderApplication(
  phoneE164: string,
  options: SubmitProviderApplicationOptions = {}
): Promise<SubmitProviderApplicationResult> {
  if (!isValidSaudiMobileE164(phoneE164)) {
    throw new Error('INVALID_PHONE');
  }

  const settings = await fetchPlatformSettings();
  if (settings.disableProviderRegistration) {
    throw new Error(PLATFORM_SETTING_MESSAGES.providerRegistration);
  }

  const docId = applicationDocId(phoneE164);
  let referralPayload: Record<string, string> = {};

  const rawReferral = options.referralCode?.trim();
  if (rawReferral) {
    const validation = await validateReferralCodeForApplication(rawReferral);
    if (!validation.valid) {
      throw new Error('INVALID_REFERRAL_CODE');
    }
    referralPayload = {
      referralCode: validation.code,
      referrerStylistId: validation.referrerStylistId,
    };
  }

  try {
    await setDoc(doc(db, APPLICATIONS, docId), {
      phone: phoneE164,
      status: 'pending_contact',
      source: 'provider_app',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      ...referralPayload,
    });
    return 'submitted';
  } catch (e: any) {
    if (e?.code !== 'permission-denied') {
      throw e;
    }
    try {
      await setDoc(
        doc(db, APPLICATIONS, docId),
        {
          phone: phoneE164,
          status: 'pending_contact',
          source: 'provider_app',
          updatedAt: serverTimestamp(),
          ...referralPayload,
        },
        { merge: true },
      );
      return 'already_pending';
    } catch {
      throw e;
    }
  }
}
