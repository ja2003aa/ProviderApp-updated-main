/**
 * One-time: open all booking chats + copy canonical messages to sibling chat docs.
 * Run: node scripts/migrate-booking-chats-sync.js
 */

const { initializeFirebaseAdmin, getAdminFirestore } = require('../lib/firebase-admin-node');
const { Timestamp } = require('firebase-admin/firestore');

const OPEN_UNTIL = Timestamp.fromDate(new Date('2099-12-31T23:59:59.000Z'));

function buildClientChatId(stylistId, userId) {
  return `client_${stylistId}_${userId}`;
}

async function main() {
  initializeFirebaseAdmin();
  const db = getAdminFirestore();

  const all = await db.collection('bookingChats').get();
  const groups = new Map();

  all.forEach((d) => {
    const data = d.data();
    const stylistId = data.stylistId;
    const userId = data.userId;
    if (!stylistId || !userId) return;
    const key = `${stylistId}::${userId}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push({ id: d.id, data });
  });

  console.log('Conversation groups:', groups.size);

  for (const [key, chats] of groups.entries()) {
    const [stylistId, userId] = key.split('::');
    const canonicalId = buildClientChatId(stylistId, userId);

    const canonical = chats.find((c) => c.id === canonicalId);
    if (!canonical) {
      console.log('Skip (no canonical yet):', key);
      continue;
    }

    const canonMsgs = await db.collection('bookingChats').doc(canonicalId).collection('messages').get();
    console.log(`\n${key} | chats: ${chats.length} | canonical msgs: ${canonMsgs.size}`);

    for (const chat of chats) {
      await db
        .collection('bookingChats')
        .doc(chat.id)
        .set(
          {
            expiresAt: OPEN_UNTIL,
            hiddenForUser: false,
            ...(chat.id === canonicalId
              ? { hiddenForAdmin: false }
              : { mergedIntoChatId: canonicalId }),
          },
          { merge: true }
        );

      if (chat.id === canonicalId || canonMsgs.empty) continue;

      let batch = db.batch();
      let ops = 0;
      for (const msgDoc of canonMsgs.docs) {
        batch.set(
          db.collection('bookingChats').doc(chat.id).collection('messages').doc(msgDoc.id),
          msgDoc.data(),
          { merge: true }
        );
        ops += 1;
        if (ops >= 400) {
          await batch.commit();
          batch = db.batch();
          ops = 0;
        }
      }
      if (ops > 0) await batch.commit();

      const canonData = canonical.data;
      await db.collection('bookingChats').doc(chat.id).set(
        {
          lastMessageText: canonData.lastMessageText || null,
          lastMessageType: canonData.lastMessageType || null,
          lastMessageAt: canonData.lastMessageAt || null,
          lastMessageSenderRole: canonData.lastMessageSenderRole || null,
          unreadForUser: canonData.unreadForUser || 0,
          unreadForAdmin: canonData.unreadForAdmin || 0,
        },
        { merge: true }
      );
    }
  }

  console.log('\nDone.');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
