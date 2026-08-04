/**
 * One-time migration: move public stylists.coords into stylists/{id}/private/location
 * and remove coords from the public stylist document.
 *
 * Usage (with Firebase Admin credentials):
 *   npx ts-node scripts/migrate-studio-location-private.ts
 */

import * as admin from 'firebase-admin';

if (!admin.apps.length) {
  admin.initializeApp();
}

const db = admin.firestore();

async function migrate() {
  const snap = await db.collection('stylists').get();
  let migrated = 0;
  let skipped = 0;

  for (const docSnap of snap.docs) {
    const data = docSnap.data();
    const coords = data.coords;
    const hasCoords =
      coords &&
      typeof coords.latitude === 'number' &&
      typeof coords.longitude === 'number';

    const privateRef = docSnap.ref.collection('private').doc('location');
    const privateSnap = await privateRef.get();

    if (!hasCoords) {
      skipped += 1;
      continue;
    }

    if (privateSnap.exists && privateSnap.data()?.coords) {
      await docSnap.ref.update({ coords: admin.firestore.FieldValue.delete() });
      migrated += 1;
      continue;
    }

    await privateRef.set(
      {
        coords: {
          latitude: coords.latitude,
          longitude: coords.longitude,
        },
        address: typeof data.address === 'string' ? data.address : null,
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      },
      { merge: true }
    );

    await docSnap.ref.update({ coords: admin.firestore.FieldValue.delete() });
    migrated += 1;
    console.log(`Migrated stylist ${docSnap.id}`);
  }

  console.log(`Done. migrated=${migrated} skipped=${skipped} total=${snap.size}`);
}

migrate().catch((error) => {
  console.error(error);
  process.exit(1);
});
