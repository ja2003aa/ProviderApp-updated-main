# ملخص ربط معلومات الملف الشخصي مع Firebase

## الملفات التي تم إنشاؤها

### 1. ملفات التوثيق

#### `FIREBASE_PROFILE_INTEGRATION.md`
- يوضح بنية البيانات الكاملة
- يشرح العلاقات بين `ProviderProfile` و `User` و `ClientProfile`
- يوضح الحقول المهمة للتطبيق الثاني (العميلات)

#### `FIREBASE_SETUP_GUIDE.md`
- دليل خطوة بخطوة لإعداد Firebase
- كيفية إنشاء Collections والفهارس
- أمثلة على الاستخدام
- استكشاف الأخطاء

#### `PROFILE_FIREBASE_SUMMARY.md` (هذا الملف)
- ملخص شامل لكل ما تم إنشاؤه

### 2. ملفات الكود

#### `lib/provider/firebase.ts`
خدمة Firebase الكاملة لعمليات `ProviderProfile`:
- `getProfile(providerId)` - جلب ملف شخصي
- `getProfileByUserId(userId)` - جلب ملف شخصي عبر معرف المستخدم
- `getProfileByEmployeeId(employeeId)` - جلب ملف شخصي عبر معرف الموظفة
- `saveProfile(profile, userId?)` - حفظ ملف شخصي جديد
- `updateProfile(providerId, updates)` - تحديث ملف شخصي
- `getAllProviders()` - جلب جميع الخبيرات

#### `lib/provider/completion.ts`
- دالة `calculateCompletion(profile)` لحساب نسبة اكتمال الملف الشخصي

#### `lib/provider/example-usage.ts`
- أمثلة عملية على كيفية استخدام الخدمة
- أمثلة للربط بين البيانات
- مثال React Component

### 3. ملفات الإعداد

#### `firestore.rules` (تم التحديث)
- قواعد أمان محدثة لدعم:
  - `providers` collection
  - `users` collection
  - `clients` collection
- صلاحيات للخبيرات والمديرات والعميلات

## بنية البيانات

### ProviderProfile (الملف الشخصي)

```typescript
{
  id: string;                    // معرف فريد (يستخدم employeeId)
  name: string;                  // الاسم
  phone: string;                 // رقم الجوال
  email?: string | null;         // البريد الإلكتروني
  city?: string | null;          // المدينة
  district?: string | null;       // الحي
  address?: string | null;        // العنوان
  bio?: string | null;           // السيرة الذاتية
  profileImage?: string | null;   // صورة الملف الشخصي
  servicesWithDuration?: ServiceWithDuration[]; // الخدمات
  specialties?: string[];        // التخصصات
  experienceYears?: number | null; // سنوات الخبرة
  certifications?: string[];      // الشهادات
  portfolioImages?: string[];    // معرض الصور
  workingHours?: {...};          // ساعات العمل
  priceRange?: {...};            // نطاق الأسعار
  socialMedia?: {...};           // وسائل التواصل
  bankAccount?: {...};           // معلومات الحساب البنكي
  completionPercentage: number;  // نسبة الاكتمال
  createdAt: string;             // تاريخ الإنشاء
  updatedAt: string;             // تاريخ التحديث
}
```

## الربط بين البيانات

### العلاقات:

1. **User ↔ ProviderProfile**
   ```
   User.employeeId = ProviderProfile.id
   ProviderProfile.userId = User.id
   ```

2. **ClientProfile ↔ ProviderProfile**
   ```
   ClientProfile.employeeId = ProviderProfile.id
   ```

## كيفية الاستخدام

### في تطبيق الخبيرات (Provider App):

```typescript
import { providerFirebaseService } from './lib/provider/firebase';

// جلب الملف الشخصي
const profile = await providerFirebaseService.getProfile(providerId);

// تحديث الملف الشخصي
await providerFirebaseService.updateProfile(providerId, {
  bio: 'سيرة ذاتية محدثة',
  portfolioImages: ['url1', 'url2'],
});
```

### في تطبيق العميلات (Client App):

```typescript
import { providerFirebaseService } from './lib/provider/firebase';

// جلب معلومات الخبيرة
const expert = await providerFirebaseService.getProfileByEmployeeId(employeeId);

// عرض المعلومات
<ExpertCard>
  <Image source={{ uri: expert.profileImage }} />
  <Text>{expert.name}</Text>
  <Text>{expert.bio}</Text>
  <Text>خبرة: {expert.experienceYears} سنوات</Text>
  <ServicesList services={expert.servicesWithDuration} />
  <Portfolio images={expert.portfolioImages} />
  <WorkingHours hours={expert.workingHours} />
  <PriceRange range={expert.priceRange} />
  <SocialMedia links={expert.socialMedia} />
</ExpertCard>
```

## الحقول المهمة للتطبيق الثاني

الحقول التي يجب أن تظهر في تطبيق العميلات:

### معلومات أساسية:
- ✅ `name` - الاسم
- ✅ `profileImage` - الصورة
- ✅ `bio` - السيرة الذاتية

### معلومات مهنية:
- ✅ `servicesWithDuration` - الخدمات المتاحة
- ✅ `specialties` - التخصصات
- ✅ `experienceYears` - سنوات الخبرة
- ✅ `certifications` - الشهادات

### معرض الأعمال:
- ✅ `portfolioImages` - معرض الصور

### التوفر:
- ✅ `workingHours` - ساعات العمل

### الأسعار:
- ✅ `priceRange` - نطاق الأسعار

### التواصل:
- ✅ `phone` - رقم الجوال (اختياري للعميلات)
- ✅ `socialMedia` - وسائل التواصل الاجتماعي

## الخطوات التالية

### 1. إعداد Firebase (مطلوب)
- [ ] تحديث `lib/firebase.ts` بإعدادات Firebase الصحيحة
- [ ] نشر قواعد Firebase من `firestore.rules`
- [ ] إنشاء Collections في Firestore
- [ ] إنشاء الفهارس المطلوبة

### 2. ربط التطبيق (اختياري)
- [ ] استبدال `lib/provider/mock.ts` بـ `lib/provider/firebase.ts`
- [ ] تحديث `app/more/profile.tsx` لاستخدام Firebase
- [ ] إضافة معالجة الأخطاء والتحميل

### 3. تطبيق العميلات (مستقبلاً)
- [ ] استخدام `providerFirebaseService.getProfileByEmployeeId()` لجلب معلومات الخبيرة
- [ ] عرض معلومات الخبيرة في واجهة التطبيق
- [ ] إضافة Real-time listeners للتحديثات الفورية

## ملاحظات مهمة

1. **الأمان:**
   - قواعد Firebase محددة بشكل صحيح
   - الخبيرات يمكنهن قراءة/كتابة ملفاتهن فقط
   - العميلات يمكنهن قراءة معلومات الخبيرات فقط

2. **الأداء:**
   - استخدم الفهرسة على `employeeId` و `userId`
   - خزن الصور في Firebase Storage وليس في Firestore

3. **التزامن:**
   - عند تحديث `ProviderProfile`، تأكد من تحديث `User` إذا لزم الأمر
   - استخدم transactions للعمليات الحرجة

## الملفات المرجعية

- `lib/provider/types.ts` - تعريفات الأنواع
- `lib/provider/firebase.ts` - خدمة Firebase
- `lib/provider/completion.ts` - حساب نسبة الاكتمال
- `lib/provider/example-usage.ts` - أمثلة الاستخدام
- `firestore.rules` - قواعد الأمان
- `FIREBASE_PROFILE_INTEGRATION.md` - التوثيق الكامل
- `FIREBASE_SETUP_GUIDE.md` - دليل الإعداد

## الدعم

إذا واجهت أي مشاكل:
1. راجع `FIREBASE_SETUP_GUIDE.md` للتحقق من الإعداد
2. راجع `FIREBASE_PROFILE_INTEGRATION.md` لفهم البنية
3. راجع `lib/provider/example-usage.ts` للأمثلة


