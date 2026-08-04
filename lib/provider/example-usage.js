"use strict";
/**
 * مثال على استخدام Firebase service لربط معلومات الملف الشخصي
 *
 * هذا الملف يوضح كيفية:
 * 1. ربط ProviderProfile مع User
 * 2. جلب معلومات الخبيرة في تطبيق العميلات
 * 3. تحديث الملف الشخصي
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.createProviderProfileExample = createProviderProfileExample;
exports.getExpertInfoForClientApp = getExpertInfoForClientApp;
exports.updateProviderProfileExample = updateProviderProfileExample;
exports.linkClientToProvider = linkClientToProvider;
exports.getAllExpertsForClientApp = getAllExpertsForClientApp;
const firebase_1 = require("./firebase");
// ============================================
// مثال 1: إنشاء ملف شخصي للخبيرة عند التسجيل
// ============================================
async function createProviderProfileExample(userId, employeeId, initialData) {
    try {
        const profile = {
            id: employeeId, // استخدام employeeId كمعرف
            name: initialData.name || '',
            phone: initialData.phone || '',
            email: initialData.email || null,
            city: initialData.city || null,
            district: initialData.district || null,
            address: initialData.address || null,
            bio: initialData.bio || null,
            profileImage: initialData.profileImage || null,
            services: initialData.services || [],
            servicesWithDuration: initialData.servicesWithDuration || [],
            specialties: initialData.specialties || [],
            experienceYears: initialData.experienceYears ?? null,
            certifications: initialData.certifications || [],
            portfolioImages: initialData.portfolioImages || [],
            workingHours: initialData.workingHours || {},
            priceRange: initialData.priceRange || { min: null, max: null },
            socialMedia: initialData.socialMedia || {
                instagram: null,
                tiktok: null,
                snapchat: null,
            },
            bankAccount: initialData.bankAccount || null,
            completionPercentage: 0,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
        };
        // حفظ الملف الشخصي مع ربطه بـ userId
        const savedProfile = await firebase_1.providerFirebaseService.saveProfile(profile, userId);
        console.log('Provider profile created:', savedProfile);
        return savedProfile;
    }
    catch (error) {
        console.error('Error creating provider profile:', error);
        throw error;
    }
}
// ============================================
// مثال 2: جلب معلومات الخبيرة في تطبيق العميلات
// ============================================
async function getExpertInfoForClientApp(employeeId) {
    try {
        // جلب معلومات الخبيرة باستخدام employeeId
        const provider = await firebase_1.providerFirebaseService.getProfileByEmployeeId(employeeId);
        if (!provider) {
            throw new Error('Provider not found');
        }
        // إرجاع المعلومات المطلوبة للتطبيق
        return {
            id: provider.id,
            name: provider.name,
            profileImage: provider.profileImage,
            bio: provider.bio,
            services: provider.servicesWithDuration,
            specialties: provider.specialties,
            experienceYears: provider.experienceYears,
            certifications: provider.certifications,
            portfolioImages: provider.portfolioImages,
            workingHours: provider.workingHours,
            priceRange: provider.priceRange,
            socialMedia: provider.socialMedia,
            phone: provider.phone,
        };
    }
    catch (error) {
        console.error('Error getting expert info:', error);
        throw error;
    }
}
// ============================================
// مثال 3: تحديث الملف الشخصي
// ============================================
async function updateProviderProfileExample(providerId, updates) {
    try {
        const updated = await firebase_1.providerFirebaseService.updateProfile(providerId, updates);
        console.log('Profile updated:', updated);
        return updated;
    }
    catch (error) {
        console.error('Error updating profile:', error);
        throw error;
    }
}
// ============================================
// مثال 4: ربط ClientProfile مع ProviderProfile
// ============================================
async function linkClientToProvider(clientId, employeeId) {
    try {
        // التحقق من وجود الخبيرة
        const provider = await firebase_1.providerFirebaseService.getProfileByEmployeeId(employeeId);
        if (!provider) {
            throw new Error('Provider not found');
        }
        // في تطبيقك، قم بتحديث ClientProfile.employeeId
        // مثال:
        // await updateClient(clientId, { employeeId });
        console.log(`Client ${clientId} linked to provider ${employeeId}`);
        return provider;
    }
    catch (error) {
        console.error('Error linking client to provider:', error);
        throw error;
    }
}
// ============================================
// مثال 5: جلب جميع الخبيرات (للعرض في تطبيق العميلات)
// ============================================
async function getAllExpertsForClientApp() {
    try {
        const providers = await firebase_1.providerFirebaseService.getAllProviders();
        // إرجاع المعلومات المطلوبة فقط (بدون معلومات حساسة)
        return providers.map(provider => ({
            id: provider.id,
            name: provider.name,
            profileImage: provider.profileImage,
            bio: provider.bio,
            services: provider.servicesWithDuration,
            specialties: provider.specialties,
            experienceYears: provider.experienceYears,
            portfolioImages: provider.portfolioImages,
            priceRange: provider.priceRange,
            socialMedia: provider.socialMedia,
            // لا نعيد phone أو bankAccount أو معلومات حساسة أخرى
        }));
    }
    catch (error) {
        console.error('Error getting all experts:', error);
        throw error;
    }
}
// ============================================
// مثال 6: استخدام في React Component (تطبيق العميلات)
// ============================================
/*
import React, { useEffect, useState } from 'react';
import { getExpertInfoForClientApp } from './example-usage';

function ExpertCard({ employeeId }: { employeeId: string }) {
  const [expert, setExpert] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadExpert() {
      try {
        const data = await getExpertInfoForClientApp(employeeId);
        setExpert(data);
      } catch (error) {
        console.error('Error loading expert:', error);
      } finally {
        setLoading(false);
      }
    }
    
    loadExpert();
  }, [employeeId]);

  if (loading) return <Text>جاري التحميل...</Text>;
  if (!expert) return <Text>الخبيرة غير موجودة</Text>;

  return (
    <View>
      <Image source={{ uri: expert.profileImage }} />
      <Text>{expert.name}</Text>
      <Text>{expert.bio}</Text>
      <Text>خبرة: {expert.experienceYears} سنوات</Text>
      <ServicesList services={expert.services} />
      <Portfolio images={expert.portfolioImages} />
      <PriceRange range={expert.priceRange} />
      <SocialMedia links={expert.socialMedia} />
    </View>
  );
}
*/
