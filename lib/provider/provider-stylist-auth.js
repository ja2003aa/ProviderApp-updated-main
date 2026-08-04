"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.normalizeToE164 = normalizeToE164;
exports.findStylistForProviderAuth = findStylistForProviderAuth;
exports.ensureProviderUserBridge = ensureProviderUserBridge;
exports.createStylistForNewRegistration = createStylistForNewRegistration;
exports.getPostAuthRouteForAccountStatus = getPostAuthRouteForAccountStatus;
exports.markStylistWhatsappOpened = markStylistWhatsappOpened;
exports.buildActivationWhatsappMessage = buildActivationWhatsappMessage;
const firestore_1 = require("firebase/firestore");
const firebase_1 = require("../firebase");
const STYLISTS = 'stylists';
const USERS = 'users';
function normalizeToE164(raw) {
    const t = raw.trim().replace(/\s/g, '');
    if (t.startsWith('+'))
        return t;
    if (t.startsWith('00'))
        return `+${t.slice(2)}`;
    return t;
}
/**
 * After phone OTP: stylists/{uid} first, then linkedPhoneUid, then authPhoneNumber (dev fallback).
 */
async function findStylistForProviderAuth(authUid, phoneE164) {
    const directRef = (0, firestore_1.doc)(firebase_1.db, STYLISTS, authUid);
    const directSnap = await (0, firestore_1.getDoc)(directRef);
    if (directSnap.exists()) {
        const d = directSnap.data();
        return {
            stylistId: authUid,
            accountStatus: d.accountStatus,
            ownerName: d.ownerName,
            name: d.name,
            email: d.email,
            phone: d.phone,
        };
    }
    const linkedQ = (0, firestore_1.query)((0, firestore_1.collection)(firebase_1.db, STYLISTS), (0, firestore_1.where)('linkedPhoneUid', '==', authUid), (0, firestore_1.limit)(5));
    const linkedSnap = await (0, firestore_1.getDocs)(linkedQ);
    if (!linkedSnap.empty) {
        const docSnap = linkedSnap.docs[0];
        const d = docSnap.data();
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
        const phoneQ = (0, firestore_1.query)((0, firestore_1.collection)(firebase_1.db, STYLISTS), (0, firestore_1.where)('authPhoneNumber', '==', phoneE164), (0, firestore_1.limit)(5));
        const phoneSnap = await (0, firestore_1.getDocs)(phoneQ);
        if (!phoneSnap.empty) {
            const docSnap = phoneSnap.docs[0];
            const d = docSnap.data();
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
    return null;
}
/**
 * Merge a minimal users/{authUid} doc so the rest of the provider app and rules see stylistId.
 */
async function ensureProviderUserBridge(authUid, resolved, authPhone) {
    const name = resolved.ownerName || resolved.name || '';
    const bridge = {
        role: 'admin',
        stylistId: resolved.stylistId,
        phone: authPhone || resolved.phone || '',
        name,
        email: resolved.email || '',
        isActive: true,
        mustChangePassword: false,
        updatedAt: (0, firestore_1.serverTimestamp)(),
    };
    if (typeof resolved.accountStatus === 'string') {
        bridge.accountStatus = resolved.accountStatus;
    }
    await (0, firestore_1.setDoc)((0, firestore_1.doc)(firebase_1.db, USERS, authUid), bridge, { merge: true });
}
async function createStylistForNewRegistration(authUid, input, phoneE164) {
    const stylistRef = (0, firestore_1.doc)(firebase_1.db, STYLISTS, authUid);
    const existing = await (0, firestore_1.getDoc)(stylistRef);
    if (existing.exists()) {
        const err = new Error('BUSINESS_ALREADY_EXISTS');
        throw err;
    }
    await (0, firestore_1.setDoc)(stylistRef, {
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
            status: 'not_started',
            planId: null,
            paymentMethodStatus: 'not_added',
            defaultPaymentMethodId: null,
            paidAt: null,
            subscriptionStartsOn: 'go_live',
            currentPeriodStartAt: null,
            currentPeriodEndAt: null,
            nextBillingAt: null,
            lastPaymentId: null,
        },
        team: [
            {
                id: authUid,
                name: input.businessType === 'freelancer' ? input.ownerName : input.businessName,
                role: 'صاحبة الحساب',
                employeeRole: 'admin',
            }
        ],
        createdAt: (0, firestore_1.serverTimestamp)(),
        updatedAt: (0, firestore_1.serverTimestamp)(),
    });
    await (0, firestore_1.setDoc)((0, firestore_1.doc)(firebase_1.db, USERS, authUid), {
        role: 'admin',
        stylistId: authUid,
        phone: phoneE164,
        name: input.ownerName,
        email: '',
        isActive: true,
        mustChangePassword: false,
        accountStatus: 'waiting_documents',
        createdAt: (0, firestore_1.serverTimestamp)(),
        updatedAt: (0, firestore_1.serverTimestamp)(),
    }, { merge: true });
}
/** Placeholder for next step: route by onboarding / legal / billing state. */
function getPostAuthRouteForAccountStatus(_accountStatus) {
    return '/home';
}
/**
 * Stamp the moment the provider tapped the "send documents on WhatsApp" CTA.
 * Keeps `accountStatus` and `isLive` untouched — admin verification happens later.
 */
async function markStylistWhatsappOpened(stylistId) {
    const stylistRef = (0, firestore_1.doc)(firebase_1.db, STYLISTS, stylistId);
    await (0, firestore_1.updateDoc)(stylistRef, {
        'legal.whatsappOpenedAt': (0, firestore_1.serverTimestamp)(),
        updatedAt: (0, firestore_1.serverTimestamp)(),
    });
}
/**
 * Build the prefilled Arabic WhatsApp message a provider sends to the
 * activation desk. Caller is responsible for URL-encoding when composing the
 * deep link.
 */
function buildActivationWhatsappMessage(ctx) {
    const lines = [
        'السلام عليكم، أرغب في تفعيل حساب نشاطي التجاري وإرسال المستندات الرسمية.',
        '',
        'معلومات النشاط:',
        `• رقم النشاط: ${ctx.stylistId}`,
    ];
    if (ctx.businessName)
        lines.push(`• الاسم التجاري: ${ctx.businessName}`);
    if (ctx.ownerName)
        lines.push(`• اسم المالك: ${ctx.ownerName}`);
    if (ctx.businessType)
        lines.push(`• نوع النشاط: ${ctx.businessType}`);
    if (ctx.city)
        lines.push(`• المدينة: ${ctx.city}`);
    lines.push('', 'سأقوم بإرفاق المستندات في هذه المحادثة. شكراً لكم.');
    return lines.join('\n');
}
