import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type DocumentData,
} from 'firebase/firestore';
import { db } from '../firebase';
import { providerAppRegistrationPatch } from './provider-app-profile';
import { buildProviderProfileWrite } from '../user/userProfileSchema';
import {
  getActiveProviderAuthAttemptId,
  traceProviderAuthEvent,
} from '../auth/provider-auth-trace';

const STYLISTS = 'stylists';
const USERS = 'users';

export type ResolvedStylist = {
  stylistId: string;
  accountStatus?: string;
  ownerName?: string;
  name?: string;
  email?: string;
  phone?: string;
};

export function normalizeToE164(raw: string): string {
  const t = raw.trim().replace(/\s/g, '');
  if (t.startsWith('+')) return t;
  if (t.startsWith('00')) return `+${t.slice(2)}`;
  return t;
}

/**
 * After phone OTP: stylists/{uid} first, then linkedPhoneUid, then authPhoneNumber / phone.
 */
export async function findStylistForProviderAuth(
  authUid: string,
  phoneE164?: string | null
): Promise<ResolvedStylist | null> {
  const attemptId = getActiveProviderAuthAttemptId();
  traceProviderAuthEvent('PROVIDER_MAPPING_DIRECT_LOOKUP_STARTED', { uid: authUid }, attemptId);
  const directRef = doc(db, STYLISTS, authUid);
  const directSnap = await getDoc(directRef);
  if (directSnap.exists()) {
    const d = directSnap.data();
    traceProviderAuthEvent(
      'PROVIDER_MAPPING_DIRECT_LOOKUP_MATCHED',
      { uid: authUid, stylistId: authUid },
      attemptId
    );
    return {
      stylistId: authUid,
      accountStatus: d.accountStatus,
      ownerName: d.ownerName,
      name: d.name,
      email: d.email,
      phone: d.phone,
    };
  }

  const linkedQ = query(
    collection(db, STYLISTS),
    where('linkedPhoneUid', '==', authUid),
    limit(5)
  );
  const linkedSnap = await getDocs(linkedQ);
  if (!linkedSnap.empty) {
    const docSnap = linkedSnap.docs[0];
    const d = docSnap.data();
    traceProviderAuthEvent(
      'PROVIDER_MAPPING_LINKED_UID_MATCHED',
      {
        uid: authUid,
        stylistId: docSnap.id,
        matchCount: linkedSnap.size,
        duplicateMatch: linkedSnap.size > 1,
      },
      attemptId
    );
    return {
      stylistId: docSnap.id,
      accountStatus: d.accountStatus,
      ownerName: d.ownerName,
      name: d.name,
      email: d.email,
      phone: d.phone,
    };
  }

  if (phoneE164) {
    const byAuthPhone = query(
      collection(db, STYLISTS),
      where('authPhoneNumber', '==', phoneE164),
      limit(5)
    );
    const authPhoneSnap = await getDocs(byAuthPhone);
    if (!authPhoneSnap.empty) {
      const docSnap = authPhoneSnap.docs[0];
      const d = docSnap.data();
      traceProviderAuthEvent(
        'PROVIDER_MAPPING_AUTH_PHONE_MATCHED',
        {
          uid: authUid,
          phone: phoneE164,
          stylistId: docSnap.id,
          matchCount: authPhoneSnap.size,
          duplicateMatch: authPhoneSnap.size > 1,
        },
        attemptId
      );
      return {
        stylistId: docSnap.id,
        accountStatus: d.accountStatus,
        ownerName: d.ownerName,
        name: d.name,
        email: d.email,
        phone: d.phone,
      };
    }

    // Match pre-OTP lookup: some stylists only store `phone`.
    const byPhone = query(
      collection(db, STYLISTS),
      where('phone', '==', phoneE164),
      limit(5)
    );
    const phoneSnap = await getDocs(byPhone);
    if (!phoneSnap.empty) {
      const docSnap = phoneSnap.docs[0];
      const d = docSnap.data();
      traceProviderAuthEvent(
        'PROVIDER_MAPPING_PHONE_MATCHED',
        {
          uid: authUid,
          phone: phoneE164,
          stylistId: docSnap.id,
          matchCount: phoneSnap.size,
          duplicateMatch: phoneSnap.size > 1,
        },
        attemptId
      );
      return {
        stylistId: docSnap.id,
        accountStatus: d.accountStatus,
        ownerName: d.ownerName,
        name: d.name,
        email: d.email,
        phone: d.phone,
      };
    }
  }

  traceProviderAuthEvent(
    'PROVIDER_MAPPING_NO_MATCH',
    { uid: authUid, phone: phoneE164 || null },
    attemptId
  );
  return null;
}

/**
 * Write provider identity under users/{authUid}.providerProfile only.
 * Client identity lives in clientProfile and is never touched here.
 */
export async function ensureProviderUserBridge(
  authUid: string,
  resolved: ResolvedStylist,
  authPhone?: string | null
): Promise<void> {
  const attemptId = getActiveProviderAuthAttemptId();
  const name = resolved.ownerName || resolved.name || '';
  const providerPatch = {
    role: 'admin' as const,
    stylistId: resolved.stylistId,
    phone: authPhone || resolved.phone || '',
    name,
    email: resolved.email || '',
    isActive: true,
    mustChangePassword: false,
    ...providerAppRegistrationPatch(resolved.stylistId),
  };
  if (typeof resolved.accountStatus === 'string') {
    (providerPatch as Record<string, unknown>).accountStatus = resolved.accountStatus;
  }
  await setDoc(
    doc(db, USERS, authUid),
    {
      // Nested identity (new split)
      ...buildProviderProfileWrite(providerPatch),
      // Top-level mirrors — keep salon rules / legacy readers working during rollout
      stylistId: resolved.stylistId,
      role: 'admin',
      phone: authPhone || resolved.phone || '',
      name,
      email: resolved.email || '',
      isActive: true,
      mustChangePassword: false,
      ...(typeof resolved.accountStatus === 'string'
        ? { accountStatus: resolved.accountStatus }
        : {}),
    } as DocumentData,
    { merge: true }
  );
  traceProviderAuthEvent(
    'PROVIDER_BRIDGE_PERSISTED',
    { uid: authUid, stylistId: resolved.stylistId, phone: authPhone || resolved.phone || null },
    attemptId
  );
}

export type NewStylistRegistrationInput = {
  ownerName: string;
  businessName: string;
  businessType: string;
  city: string;
};

export async function createStylistForNewRegistration(
  authUid: string,
  input: NewStylistRegistrationInput,
  phoneE164: string
): Promise<void> {
  const stylistRef = doc(db, STYLISTS, authUid);
  const existing = await getDoc(stylistRef);
  if (existing.exists()) {
    const err = new Error('BUSINESS_ALREADY_EXISTS');
    throw err;
  }

  await setDoc(stylistRef, {
    ownerUid: authUid,
    ownerName: input.ownerName,
    name: input.businessName,
    businessType: input.businessType,
    city: input.city,
    phone: phoneE164,

    accountStatus: 'waiting_documents',
    isLive: false,

    legal: {
      status: 'waiting_documents',
      lastApprovedDocumentId: null,
      lastApprovedDocumentUrl: null,
      nearestExpiryAt: null,
      expiryStatus: 'not_available',
      whatsappOpenedAt: null,
    },

    billing: {
      // Lightweight summary only — lifecycle lives in stylistSubscriptions (server).
      // Legacy stylists without this field are treated as not_started by readers.
      status: 'not_started',
      planId: null,
      subscriptionId: null,
      paymentMethodStatus: 'not_added',
      defaultPaymentMethodId: null,
      paidAt: null,
      subscriptionStartsOn: 'go_live',
      currentPeriodStartAt: null,
      currentPeriodEndAt: null,
      nextBillingAt: null,
      gracePeriodEndsAt: null,
      lastPaymentId: null,
      billingMode: 'standard',
      autoRenew: true,
      cancelAtPeriodEnd: false,
      cancelledAt: null,
      retryCount: 0,
    },

    team: [
      {
        id: authUid,
        name: input.businessType === 'freelancer' ? input.ownerName : input.businessName,
        role: 'صاحبة الحساب',
        employeeRole: 'admin',
      }
    ],

    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  await setDoc(
    doc(db, USERS, authUid),
    buildProviderProfileWrite({
      role: 'admin',
      stylistId: authUid,
      phone: phoneE164,
      name: input.ownerName,
      email: '',
      isActive: true,
      mustChangePassword: false,
      accountStatus: 'waiting_documents',
      ...providerAppRegistrationPatch(authUid),
    }) as DocumentData,
    { merge: true }
  );
}

/** Placeholder for next step: route by onboarding / legal / billing state. */
export function getPostAuthRouteForAccountStatus(_accountStatus: string | undefined): '/home' {
  return '/home';
}

/**
 * Stamp the moment the provider tapped the "send documents on WhatsApp" CTA.
 * Keeps `accountStatus` and `isLive` untouched — admin verification happens later.
 */
export async function markStylistWhatsappOpened(stylistId: string): Promise<void> {
  const stylistRef = doc(db, STYLISTS, stylistId);
  await updateDoc(stylistRef, {
    'legal.whatsappOpenedAt': serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}

export type ActivationWhatsappContext = {
  stylistId: string;
  ownerName?: string;
  businessName?: string;
  businessType?: string;
  city?: string;
};

/**
 * Build the prefilled Arabic WhatsApp message a provider sends to the
 * activation desk. Caller is responsible for URL-encoding when composing the
 * deep link.
 */
export function buildActivationWhatsappMessage(ctx: ActivationWhatsappContext): string {
  const lines = [
    'السلام عليكم، أرغب في تفعيل حساب نشاطي التجاري وإرسال المستندات الرسمية.',
    '',
    'معلومات النشاط:',
    `• رقم النشاط: ${ctx.stylistId}`,
  ];
  if (ctx.businessName) lines.push(`• الاسم التجاري: ${ctx.businessName}`);
  if (ctx.ownerName) lines.push(`• اسم المالك: ${ctx.ownerName}`);
  if (ctx.businessType) lines.push(`• نوع النشاط: ${ctx.businessType}`);
  if (ctx.city) lines.push(`• المدينة: ${ctx.city}`);
  lines.push('', 'سأقوم بإرفاق المستندات في هذه المحادثة. شكراً لكم.');
  return lines.join('\n');
}
