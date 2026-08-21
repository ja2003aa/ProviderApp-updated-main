"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.getSalonPushTokens = getSalonPushTokens;
exports.debugSalonPushTokenLookup = debugSalonPushTokenLookup;
exports.sendExpoPushMessages = sendExpoPushMessages;
exports.sendChatPushForMessage = sendChatPushForMessage;
exports.isSalonStaffForStylist = isSalonStaffForStylist;
const firestore_1 = require("firebase-admin/firestore");
const functions = __importStar(require("firebase-functions/v1"));
const CHAT_PUSH_DEDUP = 'chatPushDedup';
const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';
function isValidExpoPushToken(token) {
    return typeof token === 'string' && token.startsWith('ExponentPushToken[');
}
function previewForMessage(type, text) {
    if (type === 'image')
        return 'صورة';
    if (type === 'audio')
        return 'رسالة صوتية';
    return (text || '').trim().slice(0, 120) || 'رسالة جديدة';
}
async function claimPushDedup(db, messageId) {
    const dedupRef = db.collection(CHAT_PUSH_DEDUP).doc(messageId);
    return db.runTransaction(async (tx) => {
        const snap = await tx.get(dedupRef);
        if (snap.exists)
            return false;
        tx.set(dedupRef, {
            createdAt: firestore_1.FieldValue.serverTimestamp(),
        });
        return true;
    });
}
const SALON_PUSH_TOKENS = 'salonPushTokens';
async function getSalonPushTokens(db, stylistId, excludeUserId) {
    const tokens = new Set();
    const addToken = (token) => {
        if (isValidExpoPushToken(token))
            tokens.add(token);
    };
    const salonPushSnap = await db.collection(SALON_PUSH_TOKENS).doc(stylistId).get();
    if (salonPushSnap.exists) {
        const pushData = salonPushSnap.data() || {};
        addToken(pushData.expoPushToken);
        const tokenMap = pushData.tokens;
        if (tokenMap && typeof tokenMap === 'object') {
            for (const value of Object.values(tokenMap)) {
                addToken(value);
            }
        }
    }
    const staffSnap = await db.collection('users').where('stylistId', '==', stylistId).get();
    for (const docSnap of staffSnap.docs) {
        if (excludeUserId && docSnap.id === excludeUserId)
            continue;
        addToken(docSnap.data().expoPushToken);
    }
    if (!excludeUserId || excludeUserId !== stylistId) {
        const ownerSnap = await db.collection('users').doc(stylistId).get();
        if (ownerSnap.exists) {
            addToken(ownerSnap.data()?.expoPushToken);
        }
    }
    const stylistSnap = await db.collection('stylists').doc(stylistId).get();
    if (stylistSnap.exists) {
        const stylistData = stylistSnap.data() || {};
        addToken(stylistData.expoPushToken);
        const ownerUid = String(stylistData.ownerUid || stylistData.ownerId || '').trim();
        if (ownerUid) {
            const ownerUserSnap = await db.collection('users').doc(ownerUid).get();
            if (ownerUserSnap.exists) {
                addToken(ownerUserSnap.data()?.expoPushToken);
            }
        }
        const team = Array.isArray(stylistData.team) ? stylistData.team : [];
        for (const member of team) {
            if (!member || typeof member !== 'object')
                continue;
            const firebaseUid = String(member.firebaseUid ||
                member.uid ||
                '').trim();
            if (!firebaseUid || firebaseUid === excludeUserId)
                continue;
            const memberSnap = await db.collection('users').doc(firebaseUid).get();
            if (memberSnap.exists) {
                addToken(memberSnap.data()?.expoPushToken);
            }
        }
    }
    return [...tokens];
}
async function debugSalonPushTokenLookup(db, stylistId) {
    const salonPushSnap = await db.collection(SALON_PUSH_TOKENS).doc(stylistId).get();
    const staffSnap = await db.collection('users').where('stylistId', '==', stylistId).get();
    const ownerSnap = await db.collection('users').doc(stylistId).get();
    const stylistSnap = await db.collection('stylists').doc(stylistId).get();
    const stylistData = stylistSnap.exists ? stylistSnap.data() || {} : {};
    const ownerUid = String(stylistData.ownerUid || stylistData.ownerId || '').trim();
    let ownerUserToken = false;
    if (ownerUid) {
        const ownerUserSnap = await db.collection('users').doc(ownerUid).get();
        ownerUserToken = isValidExpoPushToken(ownerUserSnap.data()?.expoPushToken);
    }
    const staffWithToken = staffSnap.docs.filter((docSnap) => isValidExpoPushToken(docSnap.data().expoPushToken)).length;
    return {
        stylistId,
        salonPushTokensDoc: salonPushSnap.exists,
        salonPushTokenValid: isValidExpoPushToken(salonPushSnap.data()?.expoPushToken),
        staffCount: staffSnap.size,
        staffWithToken,
        ownerDocExists: ownerSnap.exists,
        ownerDocTokenValid: isValidExpoPushToken(ownerSnap.data()?.expoPushToken),
        stylistDocExists: stylistSnap.exists,
        stylistDocTokenValid: isValidExpoPushToken(stylistData.expoPushToken),
        ownerUid: ownerUid || null,
        ownerUserTokenValid: ownerUserToken,
    };
}
async function getClientPushToken(db, userId) {
    const snap = await db.collection('users').doc(userId).get();
    const token = snap.data()?.expoPushToken;
    return isValidExpoPushToken(token) ? token : null;
}
async function sendExpoPushMessages(tokens, payload) {
    if (!tokens.length) {
        functions.logger.info('[chatPush] no recipient tokens');
        return;
    }
    const accessToken = process.env.EXPO_ACCESS_TOKEN;
    const messages = tokens.map((to) => ({
        to,
        sound: 'default',
        title: payload.title,
        body: payload.body,
        data: payload.data,
        ...(payload.channelId ? { channelId: payload.channelId } : {}),
    }));
    const response = await fetch(EXPO_PUSH_URL, {
        method: 'POST',
        headers: {
            Accept: 'application/json',
            'Accept-encoding': 'gzip, deflate',
            'Content-Type': 'application/json',
            ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
        },
        body: JSON.stringify(messages),
    });
    if (!response.ok) {
        const text = await response.text();
        throw new Error(`Expo push failed (${response.status}): ${text}`);
    }
    const result = (await response.json());
    const errors = (result.data || []).filter((item) => item.status === 'error');
    if (errors.length) {
        functions.logger.warn('[chatPush] expo push ticket errors', errors);
    }
}
async function sendChatPushForMessage(db, input) {
    const shouldSend = await claimPushDedup(db, input.messageId);
    if (!shouldSend) {
        functions.logger.info('[chatPush] duplicate skipped', { messageId: input.messageId });
        return { sent: false, recipientCount: 0 };
    }
    const preview = previewForMessage(input.messageType, input.messageText);
    const clientName = (input.clientName || 'عميلة').trim() || 'عميلة';
    const chatRouteId = input.chatId;
    let tokens = [];
    let title = '';
    const body = preview;
    if (input.senderRole === 'client') {
        title = `رسالة من ${clientName}`;
        tokens = await getSalonPushTokens(db, input.stylistId, input.senderId || input.userId);
    }
    else {
        title = 'رسالة من الصالون';
        const clientToken = await getClientPushToken(db, input.userId);
        if (clientToken)
            tokens = [clientToken];
    }
    if (!tokens.length) {
        functions.logger.info('[chatPush] no tokens for recipients', {
            senderRole: input.senderRole,
            stylistId: input.stylistId,
            userId: input.userId,
        });
        return { sent: false, recipientCount: 0 };
    }
    const pushType = input.senderRole === 'client' ? 'chat_message' : 'booking_chat';
    await sendExpoPushMessages(tokens, {
        title,
        body,
        data: {
            type: pushType,
            chatId: chatRouteId,
            bookingId: chatRouteId,
            messageId: input.messageId,
            stylistId: input.stylistId,
            userId: input.userId,
        },
    });
    return { sent: true, recipientCount: tokens.length };
}
async function isSalonStaffForStylist(db, uid, stylistId) {
    const userSnap = await db.collection('users').doc(uid).get();
    if (!userSnap.exists)
        return uid === stylistId;
    const data = userSnap.data() || {};
    return data.stylistId === stylistId || uid === stylistId;
}
//# sourceMappingURL=chatPush.js.map