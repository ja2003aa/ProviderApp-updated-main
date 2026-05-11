# دليل ربط معلومات الملف الشخصي مع Firebase

## نظرة عامة

هذا الملف يوضح بنية البيانات وكيفية ربط معلومات الملف الشخصي (`ProviderProfile`) بمعلومات الخبيرة (`Expert/User`) في Firebase لتظهر في تطبيق العميلات.

## بنية البيانات

### 1. ProviderProfile (الملف الشخصي للخبيرة)

يحتوي على جميع معلومات الخبيرة التي تظهر في تطبيق العميلات:

```typescript
type ProviderProfile = {
  id: string;                    // معرف فريد
  name: string;                   // الاسم
  phone: string;                  // رقم الجوال
  email?: string | null;          // البريد الإلكتروني
  city?: string | null;           // المدينة
  district?: string | null;       // الحي
  address?: string | null;        // العنوان الكامل
  bio?: string | null;            // السيرة الذاتية
  profileImage?: string | null;   // صورة الملف الشخصي (URL)
  
  // الخدمات
  services?: string[];           // قديم - للتوافق مع الإصدارات السابقة
  servicesWithDuration?: ServiceWithDuration[]; // الخدمات مع المدة
  
  // التخصصات والمعلومات المهنية
  specialties?: string[];         // ["bridal", "evening", etc.]
  experienceYears?: number | null; // سنوات الخبرة
  certifications?: string[];      // الشهادات
  portfolioImages?: string[];     // معرض الصور (URLs)
  
  // ساعات العمل
  workingHours?: {
    [key: string]: {              // "monday", "tuesday", etc.
      start: string;              // "09:00"
      end: string;                 // "18:00"
      available: boolean;
    };
  };
  
  // نطاق الأسعار
  priceRange?: {
    min?: number | null;
    max?: number | null;
  };
  
  // وسائل التواصل الاجتماعي
  socialMedia?: {
    instagram?: string | null;
    tiktok?: string | null;
    snapchat?: string | null;
  };
  
  // معلومات الحساب البنكي
  bankAccount?: {
    bankName?: string | null;
    accountNumber?: string | null;
    iban?: string | null;
  };
  
  // إحصائيات
  completionPercentage: number;   // نسبة اكتمال الملف (0-100)
  createdAt: string;              // تاريخ الإنشاء (ISO string)
  updatedAt: string;              // تاريخ آخر تحديث (ISO string)
};
```

### 2. User (المستخدم/الخبيرة في النظام)

```typescript
type User = {
  id: string;                     // معرف المستخدم
  name: string;                   // الاسم
  email?: string;                 // البريد الإلكتروني
  phone?: string;                 // رقم الجوال
  role: "admin" | "expert";       // الدور
  employeeId?: string;            // رابط إلى الملف الشخصي (ProviderProfile.id)
  isActive: boolean;              // حالة النشاط
  createdAt: string;              // تاريخ الإنشاء
};
```

### 3. ClientProfile (ملف العميلة)

```typescript
type ClientProfile = {
  id: string;
  name: string;
  phone: string;
  // ... معلومات أخرى
  employeeId?: string | null;     // رابط إلى الخبيرة (User.employeeId أو ProviderProfile.id)
};
```

## هيكل Firebase Firestore

### Collections المقترحة:

#### 1. `providers` Collection
```
providers/{providerId}
  - جميع حقول ProviderProfile
  - userId: string (رابط إلى users collection)
```

#### 2. `users` Collection
```
users/{userId}
  - جميع حقول User
  - providerId: string (رابط إلى providers collection)
```

#### 3. `clients` Collection
```
clients/{clientId}
  - جميع حقول ClientProfile
  - providerId: string (رابط إلى providers collection)
```

## الربط بين البيانات

### العلاقات:

1. **User ↔ ProviderProfile**
   - `User.employeeId` = `ProviderProfile.id`
   - أو `ProviderProfile.userId` = `User.id`

2. **ClientProfile ↔ ProviderProfile**
   - `ClientProfile.employeeId` = `ProviderProfile.id`

3. **في تطبيق العميلات:**
   - عند عرض معلومات الخبيرة، يتم جلب البيانات من `providers/{providerId}`
   - يمكن استخدام `ProviderProfile` مباشرة لعرض:
     - الاسم والصورة
     - السيرة الذاتية
     - الخدمات والتخصصات
     - سنوات الخبرة
     - معرض الصور
     - ساعات العمل
     - نطاق الأسعار
     - وسائل التواصل الاجتماعي

## مثال على الاستخدام

### في تطبيق العميلات:

```typescript
// جلب معلومات الخبيرة
const providerId = client.employeeId; // من ClientProfile
const provider = await getProviderProfile(providerId);

// عرض المعلومات
<ExpertCard>
  <Image source={{ uri: provider.profileImage }} />
  <Text>{provider.name}</Text>
  <Text>{provider.bio}</Text>
  <Text>خبرة: {provider.experienceYears} سنوات</Text>
  <ServicesList services={provider.servicesWithDuration} />
  <Portfolio images={provider.portfolioImages} />
  <WorkingHours hours={provider.workingHours} />
  <PriceRange range={provider.priceRange} />
  <SocialMedia links={provider.socialMedia} />
</ExpertCard>
```

## الحقول المهمة للتطبيق الثاني (العميلات)

الحقول التي يجب أن تظهر في تطبيق العميلات:

1. **معلومات أساسية:**
   - `name` - الاسم
   - `profileImage` - الصورة
   - `bio` - السيرة الذاتية

2. **معلومات مهنية:**
   - `servicesWithDuration` - الخدمات المتاحة
   - `specialties` - التخصصات
   - `experienceYears` - سنوات الخبرة
   - `certifications` - الشهادات

3. **معرض الأعمال:**
   - `portfolioImages` - معرض الصور

4. **التوفر:**
   - `workingHours` - ساعات العمل

5. **الأسعار:**
   - `priceRange` - نطاق الأسعار

6. **التواصل:**
   - `phone` - رقم الجوال
   - `socialMedia` - وسائل التواصل الاجتماعي

## ملاحظات مهمة

1. **الأمان:**
   - يجب أن تكون قواعد Firebase محددة بشكل صحيح
   - الخبيرات يمكنهن قراءة/كتابة ملفاتهن الشخصية فقط
   - العميلات يمكنهن قراءة معلومات الخبيرات فقط

2. **الأداء:**
   - استخدم الفهرسة على `employeeId` و `userId` للاستعلامات السريعة
   - خزن الصور في Firebase Storage وليس في Firestore

3. **التزامن:**
   - عند تحديث `ProviderProfile`، تأكد من تحديث `User` إذا لزم الأمر
   - استخدم transactions للعمليات الحرجة


