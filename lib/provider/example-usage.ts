/**
 * مثال على استخدام Firebase service لربط معلومات الملف الشخصي
 * 
 * هذا الملف يوضح كيفية:
 * 1. ربط ProviderProfile مع User
 * 2. جلب معلومات الخبيرة في تطبيق العميلات
 * 3. تحديث الملف الشخصي
 */

import { providerFirebaseService } from './firebase';
import type { ProviderProfile } from './types';

// ============================================
// مثال 1: إنشاء ملف شخصي للخبيرة عند التسجيل
// ============================================

export async function createProviderProfileExample(
  userId: string,
  employeeId: string,
  initialData: Partial<ProviderProfile>
) {
  try {
    const profile: ProviderProfile = {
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
    const savedProfile = await providerFirebaseService.saveProfile(profile, userId);
    
    console.log('Provider profile created:', savedProfile);
    return savedProfile;
  } catch (error) {
    console.error('Error creating provider profile:', error);
    throw error;
  }
}

// ============================================
// مثال 2: جلب معلومات الخبيرة في تطبيق العميلات
// ============================================

export async function getExpertInfoForClientApp(employeeId: string) {
  try {
    // جلب معلومات الخبيرة باستخدام employeeId
    const provider = await providerFirebaseService.getProfileByEmployeeId(employeeId);
    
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
  } catch (error) {
    console.error('Error getting expert info:', error);
    throw error;
  }
}

// ============================================
// مثال 3: تحديث الملف الشخصي
// ============================================

export async function updateProviderProfileExample(
  providerId: string,
  updates: Partial<ProviderProfile>
) {
  try {
    const updated = await providerFirebaseService.updateProfile(providerId, updates);
    console.log('Profile updated:', updated);
    return updated;
  } catch (error) {
    console.error('Error updating profile:', error);
    throw error;
  }
}

// ============================================
// مثال 4: ربط ClientProfile مع ProviderProfile
// ============================================

export async function linkClientToProvider(
  clientId: string,
  employeeId: string
) {
  try {
    // التحقق من وجود الخبيرة
    const provider = await providerFirebaseService.getProfileByEmployeeId(employeeId);
    
    if (!provider) {
      throw new Error('Provider not found');
    }

    // في تطبيقك، قم بتحديث ClientProfile.employeeId
    // مثال:
    // await updateClient(clientId, { employeeId });
    
    console.log(`Client ${clientId} linked to provider ${employeeId}`);
    return provider;
  } catch (error) {
    console.error('Error linking client to provider:', error);
    throw error;
  }
}

// ============================================
// مثال 5: جلب جميع الخبيرات (للعرض في تطبيق العميلات)
// ============================================

export async function getAllExpertsForClientApp() {
  try {
    const providers = await providerFirebaseService.getAllProviders();
    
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
  } catch (error) {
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


