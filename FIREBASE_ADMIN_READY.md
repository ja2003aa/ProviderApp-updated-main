# ✅ Firebase Admin Setup - Ready!

## 🎉 تم الإعداد بنجاح!

تم إعداد الاتصال بـ Firebase Admin SDK باستخدام Service Account.

---

## 📁 الملفات التي تم إنشاؤها

### 1. Service Account Key
- ✅ `scripts/serviceAccountKey.json` - Service Account credentials

### 2. Firebase Admin Services
- ✅ `lib/firebase-admin-node.ts` - Firebase Admin initialization
- ✅ `lib/provider/firebase-admin-node.ts` - Provider service with admin access

### 3. Configuration
- ✅ `lib/firebase.ts` - Updated with jana-algurashi config

### 4. Test Script
- ✅ `scripts/test-firebase-admin.ts` - Test connection script

---

## 📦 المتطلبات (Dependencies)

أضف هذه الحزم إلى `package.json`:

```bash
npm install firebase-admin
npm install --save-dev ts-node @types/node
```

أو أضفها يدوياً في `package.json`:

```json
{
  "dependencies": {
    "firebase-admin": "^12.0.0"
  },
  "devDependencies": {
    "ts-node": "^10.9.2",
    "@types/node": "^20.0.0"
  }
}
```

---

## 🚀 كيفية الاستخدام

### 1. تثبيت المتطلبات

```bash
npm install
```

### 2. اختبار الاتصال

```bash
npx ts-node scripts/test-firebase-admin.ts
```

### 3. استخدام الخدمة في الكود

```typescript
import { initializeFirebaseAdmin } from './lib/firebase-admin-node';
import { providerFirebaseAdminNodeService } from './lib/provider/firebase-admin-node';
import type { ProviderProfile } from './lib/provider/types';

// Initialize
initializeFirebaseAdmin();

// Add new provider profile
const profile: ProviderProfile = {
  id: 'provider_1',
  name: 'نورة العتيبي',
  phone: '+966501234567',
  email: 'nora@example.com',
  // ... باقي الحقول
  completionPercentage: 0,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
};

await providerFirebaseAdminNodeService.addProfile(profile);
```

### 4. إضافة حقل جديد لـ collection موجود

```typescript
// إضافة حقل جديد لمستند موجود
await providerFirebaseAdminNodeService.addFieldToCollection(
  'users',           // Collection name
  'user_123',        // Document ID
  'newField',        // Field name
  'fieldValue'       // Field value
);
```

---

## 🔒 الأمان

### ⚠️ مهم جداً:

1. **لا ترفع `serviceAccountKey.json` إلى Git!**
2. أضف إلى `.gitignore`:
   ```
   scripts/serviceAccountKey.json
   ```

3. **Service Account Key حساس جداً** - لا تشاركه علناً

---

## ✅ المميزات

### ✅ إضافة فقط (No Overwrites)
- ✅ لن تعدل البيانات الموجودة
- ✅ يتحقق من وجود البيانات قبل الإضافة
- ✅ يتخطى البيانات الموجودة تلقائياً

### ✅ Operations المتاحة

1. **Add Profile**
   ```typescript
   await providerFirebaseAdminNodeService.addProfile(profile);
   ```

2. **Add Multiple Profiles (Batch)**
   ```typescript
   await providerFirebaseAdminNodeService.addProfilesBatch([profile1, profile2]);
   ```

3. **Get Profile**
   ```typescript
   const profile = await providerFirebaseAdminNodeService.getProfile(providerId);
   ```

4. **Get All Providers**
   ```typescript
   const profiles = await providerFirebaseAdminNodeService.getAllProviders();
   ```

5. **Add Field to Existing Document**
   ```typescript
   await providerFirebaseAdminNodeService.addFieldToCollection(
     'collectionName',
     'documentId',
     'fieldName',
     fieldValue
   );
   ```

---

## 📝 مثال كامل

```typescript
import { initializeFirebaseAdmin } from './lib/firebase-admin-node';
import { providerFirebaseAdminNodeService } from './lib/provider/firebase-admin-node';
import type { ProviderProfile } from './lib/provider/types';

async function addProviderData() {
  try {
    // Initialize Firebase Admin
    initializeFirebaseAdmin();
    console.log('✅ Firebase Admin initialized');

    // Create provider profile
    const profile: ProviderProfile = {
      id: 'provider_1',
      name: 'نورة العتيبي',
      phone: '+966501234567',
      email: 'nora@example.com',
      city: 'الرياض',
      district: 'الصحافة',
      bio: 'خبيرة مكياج محترفة',
      servicesWithDuration: [
        { id: 'makeup', name: 'مكياج', durationMinutes: 90 },
        { id: 'hair', name: 'شعر', durationMinutes: 120 }
      ],
      specialties: ['bridal'],
      experienceYears: 5,
      completionPercentage: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    // Add profile (won't overwrite if exists)
    const added = await providerFirebaseAdminNodeService.addProfile(profile);
    console.log('✅ Profile added:', added.id);

    // Add field to existing collection
    await providerFirebaseAdminNodeService.addFieldToCollection(
      'users',
      'user_123',
      'providerId',
      'provider_1'
    );
    console.log('✅ Field added');

  } catch (error) {
    console.error('❌ Error:', error);
  }
}

addProviderData();
```

---

## 🧪 الاختبار

قم بتشغيل:

```bash
npx ts-node scripts/test-firebase-admin.ts
```

سيقوم بـ:
1. ✅ اختبار الاتصال
2. ✅ عرض Collections الموجودة
3. ✅ إضافة ملف شخصي تجريبي
4. ✅ قراءة الملف الشخصي
5. ✅ اختبار إضافة حقل جديد

---

## 📞 الخطوات التالية

1. ✅ تثبيت المتطلبات: `npm install firebase-admin ts-node @types/node`
2. ✅ اختبار الاتصال: `npx ts-node scripts/test-firebase-admin.ts`
3. ✅ استخدام الخدمة في الكود الخاص بك
4. ✅ إضافة البيانات الجديدة فقط (لن تعدل الموجودة)

---

## 💡 ملاحظات

- ✅ **آمن**: لن تعدل البيانات الموجودة
- ✅ **مرن**: يمكن التعديل لاحقاً
- ✅ **موثوق**: استخدام Firebase Admin SDK الرسمي
- ✅ **Batch Operations**: دعم العمليات المتعددة

---

## 🔧 استكشاف الأخطاء

### خطأ: "Service account file not found"
- تأكد من وجود `scripts/serviceAccountKey.json`
- تحقق من المسار

### خطأ: "Permission denied"
- تأكد من أن Service Account لديه صلاحيات Firestore
- Firebase Console → IAM & Admin → Service Accounts

### خطأ: "Module not found: firebase-admin"
- قم بتثبيت: `npm install firebase-admin`

---

**🎉 جاهز للاستخدام!**


