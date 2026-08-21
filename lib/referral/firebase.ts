import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db } from '../firebase';
import {
  generateReferralCodeCandidate,
  isValidReferralCodeFormat,
  normalizeReferralCodeInput,
} from './referralCode';
import { buildReferralShareMessage, getProviderReferralShareUrl } from './referralLink';
import {
  DEFAULT_REFERRAL_STATS,
  type ReferralStats,
  type StylistReferralSummary,
} from './types';

const STYLISTS = 'stylists';
const MAX_CODE_ATTEMPTS = 8;

function parseReferralStats(raw: unknown): ReferralStats {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_REFERRAL_STATS };
  }

  const data = raw as Record<string, unknown>;
  return {
    total: typeof data.total === 'number' ? data.total : 0,
    pending: typeof data.pending === 'number' ? data.pending : 0,
    rewarded: typeof data.rewarded === 'number' ? data.rewarded : 0,
    creditMonths: typeof data.creditMonths === 'number' ? data.creditMonths : 0,
  };
}

async function isReferralCodeTaken(code: string, excludeStylistId?: string): Promise<boolean> {
  const q = query(collection(db, STYLISTS), where('referralCode', '==', code), limit(1));
  const snap = await getDocs(q);
  if (snap.empty) return false;
  if (!excludeStylistId) return true;
  return snap.docs[0].id !== excludeStylistId;
}

export async function findStylistIdByReferralCode(
  rawCode: string
): Promise<string | null> {
  const code = normalizeReferralCodeInput(rawCode);
  if (!isValidReferralCodeFormat(code)) return null;

  const q = query(collection(db, STYLISTS), where('referralCode', '==', code), limit(1));
  const snap = await getDocs(q);
  if (snap.empty) return null;
  return snap.docs[0].id;
}

export async function ensureStylistReferralCode(stylistId: string): Promise<string> {
  const stylistRef = doc(db, STYLISTS, stylistId);
  const stylistSnap = await getDoc(stylistRef);

  if (!stylistSnap.exists()) {
    throw new Error('STYLIST_NOT_FOUND');
  }

  const data = stylistSnap.data();
  const existing = typeof data.referralCode === 'string' ? data.referralCode.trim() : '';
  if (existing) {
    return existing.toUpperCase();
  }

  const stylistName = typeof data.name === 'string' ? data.name : undefined;

  for (let attempt = 0; attempt < MAX_CODE_ATTEMPTS; attempt += 1) {
    const candidate = generateReferralCodeCandidate(stylistName);
    const taken = await isReferralCodeTaken(candidate, stylistId);
    if (taken) continue;

    await updateDoc(stylistRef, {
      referralCode: candidate,
    });
    return candidate;
  }

  throw new Error('REFERRAL_CODE_GENERATION_FAILED');
}

export async function getStylistReferralSummary(
  stylistId: string
): Promise<StylistReferralSummary> {
  const referralCode = await ensureStylistReferralCode(stylistId);
  const stylistSnap = await getDoc(doc(db, STYLISTS, stylistId));
  const stats = parseReferralStats(stylistSnap.data()?.referralStats);

  return {
    referralCode,
    shareUrl: getProviderReferralShareUrl(referralCode),
    stats,
  };
}

export { buildReferralShareMessage, getProviderReferralShareUrl };
