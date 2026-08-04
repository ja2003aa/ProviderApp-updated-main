# معلومات الملف الشخصي للربط مع تطبيق العميلات

## 📋 قائمة الحقول المطلوبة من ProviderProfile

هذه هي جميع الحقول الموجودة في `ProviderProfile` التي يمكن استخدامها في تطبيق العميلات:

### 1. معلومات أساسية (Basic Info)
```typescript
{
  id: string;                    // معرف فريد للخبيرة
  name: string;                  // الاسم الكامل
  phone: string;                 // رقم الجوال
  email?: string | null;         // البريد الإلكتروني
  profileImage?: string | null;   // رابط صورة الملف الشخصي
  bio?: string | null;           // السيرة الذاتية/الوصف
}
```

### 2. معلومات الموقع (Location)
```typescript
{
  city?: string | null;          // المدينة (مثال: "الرياض")
  district?: string | null;       // الحي (مثال: "الصحافة")
  address?: string | null;       // العنوان الكامل
}
```

### 3. الخدمات (Services)
```typescript
{
  servicesWithDuration?: Array<{
    id: string;                  // معرف الخدمة (مثال: "makeup")
    name: string;                // اسم الخدمة (مثال: "مكياج")
    durationMinutes: number;     // المدة بالدقائق (مثال: 90)
  }>;
}
```

**مثال:**
```json
[
  { "id": "makeup", "name": "مكياج", "durationMinutes": 90 },
  { "id": "hair", "name": "شعر", "durationMinutes": 120 },
  { "id": "nails", "name": "أظافر", "durationMinutes": 60 }
]
```

### 4. التخصصات (Specialties)
```typescript
{
  specialties?: string[];        // قائمة التخصصات
}
```

**مثال:**
```json
["bridal", "evening", "party"]
```

### 5. الخبرة والشهادات (Experience & Certifications)
```typescript
{
  experienceYears?: number | null;  // سنوات الخبرة (مثال: 5)
  certifications?: string[];         // قائمة الشهادات
}
```

**مثال:**
```json
{
  "experienceYears": 5,
  "certifications": ["شهادة المكياج المتقدم", "شهادة التجميل الاحترافي"]
}
```

### 6. معرض الصور (Portfolio)
```typescript
{
  portfolioImages?: string[];    // قائمة روابط الصور
}
```

**مثال:**
```json
[
  "https://storage.googleapis.com/.../image1.jpg",
  "https://storage.googleapis.com/.../image2.jpg",
  "https://storage.googleapis.com/.../image3.jpg"
]
```

### 7. ساعات العمل (Working Hours)
```typescript
{
  workingHours?: {
    [day: string]: {              // "monday", "tuesday", etc.
      start: string;              // "09:00"
      end: string;                 // "18:00"
      available: boolean;          // true/false
    };
  };
}
```

**مثال:**
```json
{
  "monday": { "start": "09:00", "end": "18:00", "available": true },
  "tuesday": { "start": "09:00", "end": "18:00", "available": true },
  "wednesday": { "start": "09:00", "end": "18:00", "available": true },
  "thursday": { "start": "09:00", "end": "18:00", "available": true },
  "friday": { "start": "14:00", "end": "22:00", "available": true },
  "saturday": { "start": "09:00", "end": "18:00", "available": true },
  "sunday": { "start": "09:00", "end": "18:00", "available": false }
}
```

### 8. نطاق الأسعار (Price Range)
```typescript
{
  priceRange?: {
    min?: number | null;          // أقل سعر (مثال: 200)
    max?: number | null;          // أعلى سعر (مثال: 500)
  };
}
```

**مثال:**
```json
{
  "min": 200,
  "max": 500
}
```

### 9. وسائل التواصل الاجتماعي (Social Media)

**في Firestore (`stylists/{stylistId}`):**

```typescript
{
  // الحقل المفضل للقراءة في تطبيق العميلات
  socialMedia?: {
    instagram?: string | null;   // رابط كامل أو @username
    tiktok?: string | null;
    snapchat?: string | null;
  };

  // مرآة للحقول أعلاه (للتوافق)
  contact?: {
    instagramUrl?: string | null;
    tiktokUrl?: string | null;
    snapchatUrl?: string | null;
    whatsappNumber?: string | null;
  };
}
```

**مثال:**
```json
{
  "socialMedia": {
    "instagram": "https://instagram.com/nora_makeup",
    "tiktok": "https://tiktok.com/@nora_makeup",
    "snapchat": "https://snapchat.com/add/nora_makeup"
  },
  "contact": {
    "instagramUrl": "https://instagram.com/nora_makeup",
    "tiktokUrl": "https://tiktok.com/@nora_makeup",
    "snapchatUrl": "https://snapchat.com/add/nora_makeup",
    "whatsappNumber": null
  }
}
```

**ملاحظة:** القيم قد تكون رابطاً كاملاً أو `@username` — استخدم دالة `resolveSocialMediaLinks` من `lib/socialMediaLinks.ts` في تطبيق المزود كمرجع.

### 10. معلومات إضافية (Additional Info)
```typescript
{
  completionPercentage: number;   // نسبة اكتمال الملف (0-100)
  createdAt: string;              // تاريخ الإنشاء (ISO format)
  updatedAt: string;              // تاريخ آخر تحديث (ISO format)
}
```

---

## 🔗 كيفية الربط

### 1. الربط عبر employeeId

في `ClientProfile` يوجد حقل `employeeId` الذي يربط العميلة بالخبيرة:

```typescript
// في ClientProfile
{
  employeeId?: string | null;  // هذا هو providerId للخبيرة
}
```

### 2. جلب معلومات الخبيرة

استخدم `employeeId` من `ClientProfile` لجلب معلومات الخبيرة:

```typescript
// مثال في تطبيق العميلات
const client = getClient(clientId);
const expert = await getProviderProfile(client.employeeId);
```

---

## 📦 مثال كامل لـ ProviderProfile

```json
{
  "id": "provider_1",
  "name": "نورة العتيبي",
  "phone": "+966501234567",
  "email": "nora@example.com",
  "city": "الرياض",
  "district": "الصحافة",
  "address": "شارع الملك فهد، حي الصحافة",
  "bio": "خبيرة مكياج محترفة بخبرة 5 سنوات في مجال التجميل. متخصصة في مكياج العرائس والمناسبات.",
  "profileImage": "https://storage.googleapis.com/.../profile.jpg",
  "servicesWithDuration": [
    { "id": "makeup", "name": "مكياج", "durationMinutes": 90 },
    { "id": "hair", "name": "شعر", "durationMinutes": 120 },
    { "id": "nails", "name": "أظافر", "durationMinutes": 60 }
  ],
  "specialties": ["bridal", "evening", "party"],
  "experienceYears": 5,
  "certifications": [
    "شهادة المكياج المتقدم",
    "شهادة التجميل الاحترافي"
  ],
  "portfolioImages": [
    "https://storage.googleapis.com/.../portfolio1.jpg",
    "https://storage.googleapis.com/.../portfolio2.jpg",
    "https://storage.googleapis.com/.../portfolio3.jpg"
  ],
  "workingHours": {
    "monday": { "start": "09:00", "end": "18:00", "available": true },
    "tuesday": { "start": "09:00", "end": "18:00", "available": true },
    "wednesday": { "start": "09:00", "end": "18:00", "available": true },
    "thursday": { "start": "09:00", "end": "18:00", "available": true },
    "friday": { "start": "14:00", "end": "22:00", "available": true },
    "saturday": { "start": "09:00", "end": "18:00", "available": true },
    "sunday": { "start": "09:00", "end": "18:00", "available": false }
  },
  "priceRange": {
    "min": 200,
    "max": 500
  },
  "socialMedia": {
    "instagram": "@nora_makeup",
    "tiktok": "@nora_makeup",
    "snapchat": null
  },
  "completionPercentage": 75,
  "createdAt": "2024-01-01T00:00:00.000Z",
  "updatedAt": "2024-01-15T10:30:00.000Z"
}
```

---

## 🎯 الحقول المهمة للعرض في تطبيق العميلات

### الحقول الأساسية (يجب عرضها):
1. ✅ `id` - معرف الخبيرة
2. ✅ `name` - الاسم
3. ✅ `profileImage` - الصورة
4. ✅ `bio` - السيرة الذاتية
5. ✅ `servicesWithDuration` - الخدمات المتاحة
6. ✅ `specialties` - التخصصات
7. ✅ `experienceYears` - سنوات الخبرة
8. ✅ `portfolioImages` - معرض الصور
9. ✅ `workingHours` - ساعات العمل
10. ✅ `priceRange` - نطاق الأسعار
11. ✅ `socialMedia` - وسائل التواصل

### الحقول الاختيارية:
- `city` و `district` - الموقع
- `certifications` - الشهادات
- `phone` - رقم الجوال (يمكن إخفاؤه أو عرضه حسب الحاجة)

### الحقول التي لا يجب عرضها للعميلات:
- ❌ `bankAccount` - معلومات الحساب البنكي (خاصة)
- ❌ `email` - البريد الإلكتروني (يمكن إخفاؤه)

---

## 🔧 كيفية الاستخدام في الكود

### مثال React Component:

```typescript
import { providerFirebaseService } from './lib/provider/firebase';

function ExpertProfile({ employeeId }: { employeeId: string }) {
  const [expert, setExpert] = useState(null);
  
  useEffect(() => {
    async function loadExpert() {
      const data = await providerFirebaseService.getProfileByEmployeeId(employeeId);
      setExpert(data);
    }
    loadExpert();
  }, [employeeId]);
  
  if (!expert) return <Loading />;
  
  return (
    <View>
      {/* معلومات أساسية */}
      <Image source={{ uri: expert.profileImage }} />
      <Text>{expert.name}</Text>
      <Text>{expert.bio}</Text>
      
      {/* الخدمات */}
      {expert.servicesWithDuration?.map(service => (
        <ServiceCard key={service.id} service={service} />
      ))}
      
      {/* التخصصات */}
      <Text>التخصصات: {expert.specialties?.join(', ')}</Text>
      
      {/* الخبرة */}
      <Text>خبرة: {expert.experienceYears} سنوات</Text>
      
      {/* معرض الصور */}
      <PortfolioGallery images={expert.portfolioImages} />
      
      {/* ساعات العمل */}
      <WorkingHoursSchedule hours={expert.workingHours} />
      
      {/* نطاق الأسعار */}
      <PriceRangeDisplay range={expert.priceRange} />
      
      {/* وسائل التواصل */}
      <SocialMediaLinks links={expert.socialMedia} />
    </View>
  );
}
```

---

## 📝 ملاحظات مهمة

1. **جميع الحقول اختيارية** ما عدا `id` و `name` و `phone`
2. **القيم null** تعني أن الحقل غير مملوء
3. **المصفوفات الفارغة** `[]` تعني لا توجد بيانات
4. **التواريخ** بصيغة ISO string: `"2024-01-01T00:00:00.000Z"`
5. **الصور** يجب أن تكون روابط URL صالحة (يفضل Firebase Storage)

---

## 🔐 Firebase Collection

**Collection Name:** `providers`

**Document ID:** `{providerId}` (يستخدم `employeeId` من User)

**Path:** `providers/{providerId}`

---

## 📅 أحداث شخصية للخبيرة (`bookingSource: personal_event`)

حجوزات في `bookings` يضيفها تطبيق المزود لتقويم الخبيرة فقط:

| الحقل | الوصف |
|--------|--------|
| `bookingSource` | `personal_event` |
| `serviceID` | `personal_event` |
| `bookingStatus` | `confirmed` (يقفل الوقت) |
| `personalEventTitle` | وصف الحدث |
| `personalEventPerson` | اسم الشخص |
| `userId` | فارغ — لا عميلة مرتبطة |
| `orderId` | فارغ — لا طلب |

**تطبيق العميلات:** عند حساب الأوقات المتاحة، تعامل هذه الوثائق كحجز مؤكد (`confirmed`) — الوقت داخل الدوام يصبح غير قابل للحجز. خارج الدوام لا يظهر أصلاً.

**لا تدخل:** المبيعات، الطلبات، أو إشعارات الحجز.

---

## 📞 للاستفسارات

إذا احتجت أي معلومات إضافية، راجع:
- `FIREBASE_PROFILE_INTEGRATION.md` - للتفاصيل الكاملة
- `lib/provider/types.ts` - لتعريفات الأنواع
- `lib/provider/firebase.ts` - لخدمة Firebase


