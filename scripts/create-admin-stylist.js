"use strict";
/**
 * Script to create admin stylist document in Firestore
 *
 * This script creates a new stylist document for the admin user
 * WITHOUT overwriting any existing stylists.
 *
 * Usage:
 * 1. Get the Firebase Auth UID for admin@yourdomain.com from Firebase Console
 * 2. Run: npx ts-node scripts/create-admin-stylist.ts <firebaseAuthUID>
 *
 * Or update the ADMIN_UID constant below with the UID
 */
Object.defineProperty(exports, "__esModule", { value: true });
const app_1 = require("firebase/app");
const firestore_1 = require("firebase/firestore");
const firebaseConfig = {
    apiKey: "AIzaSyAY03nMGyJn2jZM8hbmNjMWFXzI5j6BBS0",
    authDomain: "jana-algurashi.firebaseapp.com",
    projectId: "jana-algurashi",
    storageBucket: "jana-algurashi.appspot.com",
    messagingSenderId: "176206536841",
    appId: "1:176206536841:web:bd10179a8f1ad03000e658"
};
const app = (0, app_1.initializeApp)(firebaseConfig);
const db = (0, firestore_1.getFirestore)(app);
const STYLISTS_COLLECTION = 'stylists';
// Admin email from Firebase Auth
const ADMIN_EMAIL = 'admin@yourdomain.com';
// You can either:
// 1. Get the UID from Firebase Console → Authentication → Users → admin@yourdomain.com
// 2. Or pass it as command line argument: npx ts-node scripts/create-admin-stylist.ts <UID>
const ADMIN_UID = process.argv[2] || ''; // Will be set from command line or you can hardcode it
async function createAdminStylist() {
    if (!ADMIN_UID) {
        console.error('❌ Error: Firebase Auth UID is required!');
        console.log('\n📋 How to get the UID:');
        console.log('1. Go to Firebase Console → Authentication → Users');
        console.log('2. Find the user: admin@yourdomain.com');
        console.log('3. Copy the User UID');
        console.log('4. Run: npx ts-node scripts/create-admin-stylist.ts <UID>');
        console.log('\nOr update ADMIN_UID in the script file.');
        process.exit(1);
    }
    try {
        console.log('🔍 Checking if stylist document already exists...');
        // Use the UID as the document ID (or you can use a different ID like "admin_stylist")
        const stylistId = ADMIN_UID; // Using UID as document ID
        const stylistRef = (0, firestore_1.doc)(db, STYLISTS_COLLECTION, stylistId);
        const existingSnap = await (0, firestore_1.getDoc)(stylistRef);
        if (existingSnap.exists()) {
            console.error(`❌ Error: Stylist document with ID "${stylistId}" already exists!`);
            console.log('✅ Existing data will NOT be overwritten.');
            console.log('\nIf you want to update it, use the app\'s profile edit feature.');
            process.exit(1);
        }
        console.log('✅ Document does not exist. Creating new stylist document...\n');
        // Prepare Firestore document
        const stylistData = {
            id: stylistId,
            name: 'مديرة النظام', // Admin in Arabic
            phone: '+966501234567', // Default phone - should be updated
            email: ADMIN_EMAIL,
            userId: ADMIN_UID,
            authUserId: ADMIN_UID,
            services: [],
            servicesWithDuration: [],
            specialties: [],
            experienceYears: null,
            certifications: [],
            portfolioImages: [],
            workingHours: {},
            priceRange: { min: null, max: null },
            socialMedia: {
                instagram: null,
                tiktok: null,
                snapchat: null,
            },
            completionPercentage: 0,
            createdAt: (0, firestore_1.serverTimestamp)(),
            updatedAt: (0, firestore_1.serverTimestamp)(),
        };
        // Only add optional fields if they have values (Firestore doesn't accept undefined)
        // These fields will be added when user edits profile in the app
        // Create the document
        await (0, firestore_1.setDoc)(stylistRef, stylistData);
        console.log('✅ Successfully created admin stylist document!');
        console.log(`\n📝 Document ID: ${stylistId}`);
        console.log(`📧 Email: ${ADMIN_EMAIL}`);
        console.log(`🔑 Auth UID: ${ADMIN_UID}`);
        console.log('\n🎉 You can now:');
        console.log('1. Open the app');
        console.log('2. Log in with: admin@yourdomain.com / 123456');
        console.log('3. Edit your profile information');
        console.log('4. Changes will be saved to Firestore!\n');
    }
    catch (error) {
        console.error('❌ Error creating admin stylist:', error.message);
        console.error(error);
        process.exit(1);
    }
}
createAdminStylist();
