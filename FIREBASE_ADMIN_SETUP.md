# دليل إعداد Firebase Admin

## 📋 المعلومات المطلوبة

لإعداد الاتصال بـ Firebase كـ admin، أحتاج المعلومات التالية:

### 1. Firebase Project Configuration

يرجى توفير:

```
Project ID: ________________
API Key: ________________
Auth Domain: ________________
Storage Bucket: ________________
Messaging Sender ID: ________________
App ID: ________________
```

**أين تجدها:**
1. افتح [Firebase Console](https://console.firebase.google.com/)
2. اختر المشروع
3. Project Settings (⚙️) → General
4. في قسم "Your apps" → Web app config

### 2. Admin Account Credentials

**الخيار 1: Email/Password (موصى به)**

```
Admin Email: ________________
Admin Password: ________________
```

**كيفية إنشاء Admin Account:**
1. Firebase Console → Authentication → Users
2. Add user
3. أدخل email و password
4. (اختياري) Custom Claims: `{ "role": "admin" }`

**الخيار 2: Service Account (للاستخدام في Backend)**

```
Service Account JSON File: ________________
```

**كيفية الحصول عليه:**
1. Firebase Console → Project Settings → Service accounts
2. Generate new private key
3. حفظ الملف JSON

### 3. Collections الموجودة

```
قائمة Collections الموجودة حالياً:
1. ________________
2. ________________
3. ________________
```

### 4. Firestore Rules الحالية

يرجى نسخ محتوى `firestore.rules` الحالي:

```
________________
________________
________________
```

---

## 🔧 كيفية الاستخدام

### الخطوة 1: تحديث الإعدادات

بعد توفير المعلومات، سأقوم بتحديث:

1. `lib/firebase-admin.ts` - إعدادات الاتصال
2. `lib/provider/firebase-admin.ts` - خدمة Admin

### الخطوة 2: تهيئة الاتصال

```typescript
import { initializeFirebaseAdmin } from './lib/firebase-admin';

// Initialize with config
await initializeFirebaseAdmin({
  apiKey: "your-api-key",
  authDomain: "your-project.firebaseapp.com",
  projectId: "your-project-id",
  storageBucket: "your-project.appspot.com",
  messagingSenderId: "123456789",
  appId: "your-app-id",
  adminEmail: "admin@example.com",
  adminPassword: "admin-password"
});
```

### الخطوة 3: استخدام الخدمة

```typescript
import { providerFirebaseAdminService } from './lib/provider/firebase-admin';

// إضافة ملف شخصي جديد (فقط - لن يعدل الموجود)
const profile = await providerFirebaseAdminService.addProfile({
  id: "provider_1",
  name: "نورة العتيبي",
  phone: "+966501234567",
  // ... باقي الحقول
});
```

---

## ✅ ما سنفعله

### ✅ سنضيف فقط:
- ✅ إضافة `providers` collection جديدة
- ✅ إضافة بيانات جديدة فقط
- ✅ لن نعدل بيانات موجودة
- ✅ لن نحذف بيانات موجودة

### ✅ الأمان:
- ✅ استخدام admin credentials
- ✅ التحقق من وجود البيانات قبل الإضافة
- ✅ استخدام batch operations للعمليات المتعددة

---

## 📝 نموذج المعلومات

يرجى ملء هذا النموذج:

```markdown
## Firebase Configuration
- Project ID: 
- API Key: 
- Auth Domain: 
- Storage Bucket: 
- Messaging Sender ID: 
- App ID: 

## Admin Credentials
- Email: 
- Password: 

## Existing Collections
1. 
2. 
3. 

## Current Firestore Rules
(يرجى نسخ القواعد الحالية)
```

---

## 🔒 الأمان

### ⚠️ مهم:

1. **لا تشارك credentials علناً**
2. **استخدم Environment Variables**
3. **Admin password يجب أن يكون قوياً**

### Environment Variables (.env):

```env
EXPO_PUBLIC_FIREBASE_API_KEY=your-api-key
EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN=your-project.firebaseapp.com
EXPO_PUBLIC_FIREBASE_PROJECT_ID=your-project-id
EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET=your-project.appspot.com
EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=123456789
EXPO_PUBLIC_FIREBASE_APP_ID=your-app-id
EXPO_PUBLIC_FIREBASE_ADMIN_EMAIL=admin@example.com
EXPO_PUBLIC_FIREBASE_ADMIN_PASSWORD=strong-password
```

---

## 🚀 الخطوات التالية

بعد توفير المعلومات:

1. ✅ سأقوم بتحديث الإعدادات
2. ✅ سأضيف authentication
3. ✅ سأختبر الاتصال
4. ✅ سأضيف البيانات الجديدة فقط

---

## 💡 ملاحظات

- ✅ **آمن**: لن نعدل أي بيانات موجودة
- ✅ **مرن**: يمكن التعديل لاحقاً
- ✅ **موثوق**: استخدام أفضل الممارسات


