# دليل إعداد Firebase للملف الشخصي والخبيرات

## الخطوات المطلوبة

### 1. إعداد Firebase Project

1. افتح [Firebase Console](https://console.firebase.google.com/)
2. اختر المشروع `zaina-app-ab3d7` أو أنشئ مشروع جديد
3. انتقل إلى **Firestore Database**
4. أنشئ قاعدة البيانات إذا لم تكن موجودة

### 2. إعداد Collections

أنشئ Collections التالية في Firestore:

#### `providers` Collection
- Document ID: `{providerId}` (يستخدم `employeeId` من User)
- Fields: جميع حقول `ProviderProfile`

#### `users` Collection
- Document ID: `{userId}` (معرف المستخدم من Firebase Auth)
- Fields: جميع حقول `User`

#### `clients` Collection
- Document ID: `{clientId}`
- Fields: جميع حقول `ClientProfile` مع `employeeId` للربط

### 3. تحديث Firebase Configuration

افتح `lib/firebase.ts` وقم بتحديث الإعدادات:

```typescript
const firebaseConfig = {
  apiKey: "your-actual-api-key",
  authDomain: "zaina-app-ab3d7.firebaseapp.com",
  projectId: "zaina-app-ab3d7",
  storageBucket: "zaina-app-ab3d7.appspot.com",
  messagingSenderId: "your-sender-id",
  appId: "your-app-id"
};
```

### 4. نشر قواعد Firebase

1. افتح Firebase Console
2. انتقل إلى **Firestore Database** > **Rules**
3. انسخ محتوى `firestore.rules`
4. انقر **Publish**

### 5. إنشاء Indexes

أنشئ الفهارس التالية في Firestore:

#### Index 1: `providers` collection
- Field: `userId`
- Query scope: Collection

#### Index 2: `clients` collection
- Field: `employeeId`
- Query scope: Collection

### 6. استخدام الخدمة في التطبيق

#### في تطبيق الخبيرات (Provider App):

```typescript
import { providerFirebaseService } from './lib/provider/firebase';

// جلب الملف الشخصي
const profile = await providerFirebaseService.getProfile(providerId);

// تحديث الملف الشخصي
await providerFirebaseService.updateProfile(providerId, {
  bio: 'سيرة ذاتية محدثة',
  portfolioImages: ['url1', 'url2', 'url3'],
});
```

#### في تطبيق العميلات (Client App):

```typescript
import { providerFirebaseService } from './lib/provider/firebase';

// جلب معلومات الخبيرة
const expert = await providerFirebaseService.getProfileByEmployeeId(employeeId);

// عرض المعلومات
<ExpertCard expert={expert} />
```

## هيكل البيانات في Firebase

### Document: `providers/{providerId}`

```json
{
  "id": "provider_1",
  "name": "نورة العتيبي",
  "phone": "+966501234567",
  "email": "nora@example.com",
  "city": "الرياض",
  "district": "الصحافة",
  "bio": "خبيرة مكياج محترفة...",
  "profileImage": "https://...",
  "servicesWithDuration": [
    {
      "id": "makeup",
      "name": "مكياج",
      "durationMinutes": 90
    }
  ],
  "specialties": ["bridal"],
  "experienceYears": 5,
  "portfolioImages": ["url1", "url2"],
  "workingHours": {
    "monday": {
      "start": "09:00",
      "end": "18:00",
      "available": true
    }
  },
  "priceRange": {
    "min": 200,
    "max": 500
  },
  "socialMedia": {
    "instagram": "@nora_makeup"
  },
  "userId": "user_123",
  "completionPercentage": 65,
  "createdAt": "2024-01-01T00:00:00Z",
  "updatedAt": "2024-01-15T00:00:00Z"
}
```

### Document: `users/{userId}`

```json
{
  "id": "user_123",
  "name": "نورة العتيبي",
  "email": "nora@example.com",
  "phone": "+966501234567",
  "role": "expert",
  "employeeId": "provider_1",
  "isActive": true,
  "createdAt": "2024-01-01T00:00:00Z"
}
```

### Document: `clients/{clientId}`

```json
{
  "id": "client_1",
  "name": "سارة أحمد",
  "phone": "+966501111111",
  "employeeId": "provider_1",
  // ... باقي الحقول
}
```

## الأمان والصلاحيات

### قواعد الوصول:

1. **الخبيرات (Experts):**
   - يمكنهن قراءة/كتابة ملفاتهن الشخصية فقط
   - يمكنهن قراءة/كتابة عميلاتهن فقط

2. **المديرات (Admins):**
   - يمكنهن قراءة/كتابة جميع البيانات

3. **العميلات (Clients - في التطبيق الثاني):**
   - يمكنهن قراءة معلومات الخبيرات فقط (public read)
   - لا يمكنهن الكتابة

## اختبار الإعداد

### 1. اختبار القراءة:

```typescript
// جلب ملف شخصي
const profile = await providerFirebaseService.getProfile('provider_1');
console.log('Profile:', profile);
```

### 2. اختبار الكتابة:

```typescript
// تحديث ملف شخصي
await providerFirebaseService.updateProfile('provider_1', {
  bio: 'سيرة ذاتية جديدة',
});
```

### 3. اختبار الربط:

```typescript
// جلب ملف شخصي عبر userId
const profile = await providerFirebaseService.getProfileByUserId('user_123');
console.log('Linked profile:', profile);
```

## استكشاف الأخطاء

### خطأ: "Permission denied"
- تأكد من نشر قواعد Firebase بشكل صحيح
- تأكد من أن المستخدم مسجل دخول (authenticated)
- تأكد من أن `employeeId` أو `userId` صحيح

### خطأ: "Index not found"
- أنشئ الفهارس المطلوبة في Firebase Console
- انتظر بضع دقائق حتى يتم إنشاء الفهارس

### خطأ: "Provider not found"
- تأكد من وجود المستند في Firestore
- تأكد من استخدام `providerId` الصحيح

## الخطوات التالية

1. ✅ إعداد Firebase Configuration
2. ✅ نشر قواعد Firebase
3. ✅ إنشاء Collections والفهارس
4. ✅ اختبار القراءة والكتابة
5. ⏳ ربط التطبيق مع Firebase (استبدال mock APIs)
6. ⏳ إضافة Firebase Storage للصور
7. ⏳ إضافة Real-time listeners للتحديثات الفورية


