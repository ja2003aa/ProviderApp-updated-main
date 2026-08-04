"use strict";
/**
 * Example: Add Provider Profile to Firebase
 *
 * Run with: npx ts-node scripts/add-provider-example.ts
 */
Object.defineProperty(exports, "__esModule", { value: true });
const firebase_admin_node_1 = require("../lib/firebase-admin-node");
const firebase_admin_node_2 = require("../lib/provider/firebase-admin-node");
async function addProviderExample() {
    try {
        console.log('🚀 Starting provider addition...\n');
        // Initialize Firebase Admin
        (0, firebase_admin_node_1.initializeFirebaseAdmin)();
        // Create provider profile
        const profile = {
            id: 'provider_1',
            name: 'نورة العتيبي',
            phone: '+966501234567',
            email: 'nora@example.com',
            city: 'الرياض',
            district: 'الصحافة',
            address: 'شارع الملك فهد، حي الصحافة',
            bio: 'خبيرة مكياج محترفة بخبرة 5 سنوات في مجال التجميل. متخصصة في مكياج العرائس والمناسبات.',
            profileImage: null, // يمكن إضافة رابط الصورة لاحقاً
            servicesWithDuration: [
                { id: 'makeup', name: 'مكياج', durationMinutes: 90 },
                { id: 'hair', name: 'شعر', durationMinutes: 120 },
                { id: 'nails', name: 'أظافر', durationMinutes: 60 }
            ],
            specialties: ['bridal', 'evening', 'party'],
            experienceYears: 5,
            certifications: [
                'شهادة المكياج المتقدم',
                'شهادة التجميل الاحترافي'
            ],
            portfolioImages: [], // يمكن إضافة روابط الصور لاحقاً
            workingHours: {
                monday: { start: '09:00', end: '18:00', available: true },
                tuesday: { start: '09:00', end: '18:00', available: true },
                wednesday: { start: '09:00', end: '18:00', available: true },
                thursday: { start: '09:00', end: '18:00', available: true },
                friday: { start: '14:00', end: '22:00', available: true },
                saturday: { start: '09:00', end: '18:00', available: true },
                sunday: { start: '09:00', end: '18:00', available: false }
            },
            priceRange: {
                min: 200,
                max: 500
            },
            socialMedia: {
                instagram: '@nora_makeup',
                tiktok: '@nora_makeup',
                snapchat: null
            },
            bankAccount: null, // معلومات حساسة - لا نضيفها هنا
            completionPercentage: 0,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
        };
        // Add profile (won't overwrite if exists)
        console.log('➕ Adding provider profile...');
        const added = await firebase_admin_node_2.providerFirebaseAdminNodeService.addProfile(profile, 'user_123');
        console.log('\n✅ Profile added successfully!');
        console.log(`   ID: ${added.id}`);
        console.log(`   Name: ${added.name}`);
        console.log(`   Completion: ${added.completionPercentage}%`);
        console.log(`   Services: ${added.servicesWithDuration?.length || 0}`);
        console.log(`   Specialties: ${added.specialties?.join(', ') || 'None'}`);
        // Verify by reading back
        console.log('\n📖 Verifying by reading back...');
        const readProfile = await firebase_admin_node_2.providerFirebaseAdminNodeService.getProfile(added.id);
        if (readProfile) {
            console.log('✅ Profile verified successfully!');
            console.log(`   Name: ${readProfile.name}`);
            console.log(`   Phone: ${readProfile.phone}`);
            console.log(`   City: ${readProfile.city}`);
        }
        console.log('\n🎉 Done!');
    }
    catch (error) {
        console.error('\n❌ Error:', error.message);
        if (error.stack) {
            console.error(error.stack);
        }
        process.exit(1);
    }
}
// Run
addProviderExample();
