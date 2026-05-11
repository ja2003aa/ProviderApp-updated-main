# متطلبات الاتصال بـ Firebase كـ Admin

## 📋 المعلومات المطلوبة

للربط مع Firebase كـ admin وإضافة بيانات جديدة فقط (بدون تعديل البيانات الموجودة)، أحتاج المعلومات التالية:

### 1. Firebase Project Configuration

```typescript
{
  apiKey: "your-api-key",
  authDomain: "your-project.firebaseapp.com",
  projectId: "your-project-id",           // ⚠️ مهم جداً
  storageBucket: "your-project.appspot.com",
  messagingSenderId: "123456789",
  appId: "your-app-id"
}
```

**أين تجدها:**
- Firebase Console → Project Settings → General → Your apps
- أو في Firebase Console → Project Settings → Service accounts

### 2. Admin Account Credentials

#### الخيار 1: Firebase Admin User Account (موصى به للتطبيقات)

**مطلوب:**
- Email: `admin@yourdomain.com` (أو أي email admin)
- Password: `********`
- يجب أن يكون هذا الحساب موجود في Firebase Authentication

**كيفية إنشاؤه:**
1. Firebase Console → Authentication → Users
2. Add user → إدخال email و password
3. Custom Claims: إضافة `role: "admin"` (اختياري)

#### الخيار 2: Service Account (للاستخدام في Backend/Cloud Functions)

**مطلوب:**
- Service Account JSON Key File

**كيفية الحصول عليه:**
1. Firebase Console → Project Settings → Service accounts
2. Generate new private key
3. حفظ الملف JSON (⚠️ حساس - لا تشاركه علناً)

### 3. Collections الموجودة

**أحتاج معرفة:**
- ما هي Collections الموجودة حالياً؟
- ما هي أسماء Collections التي تريد إضافة بيانات لها؟

**مثال:**
```
- users
- clients
- providers (جديد - سنضيفه)
- appointments
- etc.
```

### 4. Firestore Rules الحالية

**مطلوب:**
- نسخة من `firestore.rules` الحالية (لن نعدلها، فقط نضيف قواعد جديدة)

---

## 🔧 الخيارات المتاحة للاتصال

### الخيار 1: استخدام Firebase Client SDK مع Admin Authentication (موصى به)

**المميزات:**
- ✅ يعمل في React Native/Expo
- ✅ آمن
- ✅ لا يحتاج backend

**المتطلبات:**
- Admin user account في Firebase Authentication
- Firebase config

**الكود:**
```typescript
import { initializeApp } from 'firebase/app';
import { getAuth, signInWithEmailAndPassword } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

// Sign in as admin
await signInWithEmailAndPassword(auth, adminEmail, adminPassword);
```

### الخيار 2: استخدام Firebase Admin SDK (في Backend/Cloud Functions)

**المميزات:**
- ✅ صلاحيات كاملة
- ✅ لا يحتاج authentication
- ✅ آمن جداً

**المتطلبات:**
- Service Account JSON
- Node.js backend أو Cloud Functions

**الكود:**
```typescript
import admin from 'firebase-admin';
import serviceAccount from './serviceAccountKey.json';

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
  projectId: 'your-project-id'
});

const db = admin.firestore();
```

### الخيار 3: استخدام Custom Token (Hybrid)

**المميزات:**
- ✅ يعمل في React Native
- ✅ يمكن التحكم في الصلاحيات

**المتطلبات:**
- Backend endpoint لإنشاء custom token
- Admin SDK في Backend

---

## 📝 المعلومات المطلوبة منك

يرجى توفير المعلومات التالية:

### ✅ Firebase Configuration
```
Project ID: ________________
API Key: ________________
Auth Domain: ________________
Storage Bucket: ________________
Messaging Sender ID: ________________
App ID: ________________
```

### ✅ Admin Account
```
Email: ________________
Password: ________________
(أو Service Account JSON file)
```

### ✅ Collections الموجودة
```
قائمة Collections:
1. ________________
2. ________________
3. ________________
```

### ✅ Collections الجديدة المطلوبة
```
Collections التي سنضيفها:
1. providers (للملف الشخصي)
2. ________________
3. ________________
```

### ✅ Firestore Rules الحالية
```
(يرجى نسخ محتوى firestore.rules الحالي)
```

---

## 🔒 الأمان

### ⚠️ مهم جداً:

1. **لا تشارك Service Account JSON علناً**
2. **استخدم Environment Variables للبيانات الحساسة**
3. **Admin credentials يجب أن تكون محمية**

### أفضل الممارسات:

```typescript
// ❌ خطأ - لا تفعل هذا
const adminPassword = "password123";

// ✅ صحيح - استخدم Environment Variables
const adminPassword = process.env.FIREBASE_ADMIN_PASSWORD;
```

---

## 📦 ما سنضيفه

### Collections الجديدة:

1. **`providers`** - معلومات الملف الشخصي للخبيرات
   - سنضيف فقط، لن نعدل collections موجودة

### البيانات:

- سنضيف بيانات جديدة فقط
- لن نعدل أو نحذف بيانات موجودة
- سنستخدم `setDoc` مع `merge: true` لتجنب الكتابة فوق البيانات

---

## 🚀 الخطوات التالية

بعد توفير المعلومات:

1. ✅ سأقوم بتحديث `lib/firebase.ts` بالإعدادات الصحيحة
2. ✅ سأضيف authentication للـ admin account
3. ✅ سأحدث `providerFirebaseService` لاستخدام admin credentials
4. ✅ سأضيف قواعد Firestore الجديدة (بدون تعديل القواعد الموجودة)
5. ✅ سأختبر الاتصال والقراءة/الكتابة

---

## 📞 نموذج المعلومات المطلوبة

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
(أو Service Account JSON)

## Existing Collections
1. 
2. 
3. 

## New Collections to Add
1. providers
2. 

## Current Firestore Rules
(يرجى نسخ القواعد الحالية)
```

---

## 💡 ملاحظات

1. **لا تقلق** - لن نعدل أي بيانات موجودة
2. **سنضيف فقط** - جميع العمليات ستكون إضافة جديدة
3. **آمن** - سنستخدم أفضل الممارسات للأمان
4. **مرن** - يمكن التعديل لاحقاً حسب الحاجة


