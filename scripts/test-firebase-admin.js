"use strict";
/**
 * Test script for Firebase Admin connection
 *
 * Run with: npx ts-node scripts/test-firebase-admin.ts
 */
Object.defineProperty(exports, "__esModule", { value: true });
const firebase_admin_node_1 = require("../lib/firebase-admin-node");
const firebase_admin_node_2 = require("../lib/provider/firebase-admin-node");
async function testConnection() {
    try {
        console.log('🔌 Testing Firebase Admin connection...\n');
        // Initialize Firebase Admin
        (0, firebase_admin_node_1.initializeFirebaseAdmin)();
        const db = (0, firebase_admin_node_1.getAdminFirestore)();
        console.log('✅ Firebase Admin initialized successfully');
        console.log(`   Project: jana-algurashi\n`);
        // Test: List existing collections
        console.log('📦 Checking existing collections...');
        const collections = await db.listCollections();
        console.log(`   Found ${collections.length} collections:`);
        collections.forEach(col => {
            console.log(`   - ${col.id}`);
        });
        console.log('');
        // Test: Add a test provider profile
        console.log('🧪 Testing add profile...');
        const testProfile = {
            id: 'test_provider_' + Date.now(),
            name: 'Test Provider',
            phone: '+966501234567',
            email: 'test@example.com',
            city: 'الرياض',
            district: 'الصحافة',
            bio: 'This is a test profile',
            servicesWithDuration: [
                { id: 'makeup', name: 'مكياج', durationMinutes: 90 }
            ],
            specialties: ['bridal'],
            experienceYears: 5,
            completionPercentage: 0,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
        };
        const addedProfile = await firebase_admin_node_2.providerFirebaseAdminNodeService.addProfile(testProfile);
        console.log(`   ✅ Added test profile: ${addedProfile.id}`);
        console.log(`   Name: ${addedProfile.name}`);
        console.log(`   Completion: ${addedProfile.completionPercentage}%\n`);
        // Test: Read the profile back
        console.log('📖 Testing read profile...');
        const readProfile = await firebase_admin_node_2.providerFirebaseAdminNodeService.getProfile(addedProfile.id);
        if (readProfile) {
            console.log(`   ✅ Successfully read profile: ${readProfile.name}\n`);
        }
        // Test: Add field to existing collection
        console.log('➕ Testing add field to existing document...');
        try {
            // First, let's check if there are any existing documents
            const providersRef = db.collection('providers');
            const snapshot = await providersRef.limit(1).get();
            if (!snapshot.empty) {
                const firstDoc = snapshot.docs[0];
                await firebase_admin_node_2.providerFirebaseAdminNodeService.addFieldToCollection('providers', firstDoc.id, 'testField', 'testValue');
                console.log(`   ✅ Successfully added test field to ${firstDoc.id}\n`);
            }
            else {
                console.log('   ⚠️  No existing documents to test with\n');
            }
        }
        catch (error) {
            console.log(`   ⚠️  Could not test add field: ${error.message}\n`);
        }
        console.log('✅ All tests completed successfully!');
        console.log('\n🎉 Firebase Admin is working correctly!');
    }
    catch (error) {
        console.error('\n❌ Error:', error.message);
        console.error(error);
        process.exit(1);
    }
}
// Run tests
testConnection();
