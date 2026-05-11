# 📋 قائمة سريعة - معلومات الملف الشخصي للربط

## الحقول المتاحة في ProviderProfile

### معلومات أساسية
- `id` - معرف الخبيرة (string)
- `name` - الاسم (string)
- `phone` - رقم الجوال (string)
- `email` - البريد الإلكتروني (string | null)
- `profileImage` - رابط الصورة (string | null)
- `bio` - السيرة الذاتية (string | null)

### الموقع
- `city` - المدينة (string | null)
- `district` - الحي (string | null)
- `address` - العنوان (string | null)

### الخدمات
- `servicesWithDuration` - الخدمات مع المدة
  ```typescript
  Array<{
    id: string;              // "makeup", "hair", "nails"
    name: string;            // "مكياج", "شعر", "أظافر"
    durationMinutes: number; // 90, 120, 60
  }>
  ```

### التخصصات والخبرة
- `specialties` - التخصصات (string[]) - مثال: ["bridal", "evening"]
- `experienceYears` - سنوات الخبرة (number | null)
- `certifications` - الشهادات (string[])

### معرض الصور
- `portfolioImages` - روابط الصور (string[])

### ساعات العمل
- `workingHours` - ساعات العمل
  ```typescript
  {
    "monday": { start: "09:00", end: "18:00", available: true },
    "tuesday": { start: "09:00", end: "18:00", available: true },
    // ... باقي الأيام
  }
  ```

### الأسعار
- `priceRange` - نطاق الأسعار
  ```typescript
  {
    min: number | null,  // 200
    max: number | null   // 500
  }
  ```

### وسائل التواصل
- `socialMedia` - وسائل التواصل
  ```typescript
  {
    instagram: string | null,  // "@nora_makeup"
    tiktok: string | null,
    snapchat: string | null
  }
  ```

### معلومات إضافية
- `completionPercentage` - نسبة اكتمال الملف (number) - 0-100
- `createdAt` - تاريخ الإنشاء (string - ISO format)
- `updatedAt` - تاريخ التحديث (string - ISO format)

---

## 🔗 الربط

- **ClientProfile.employeeId** = **ProviderProfile.id**

---

## 📦 Firebase Collection

- **Collection:** `providers`
- **Document ID:** `{providerId}` (يستخدم `employeeId`)

---

## 🎯 الحقول المهمة للعرض

1. `name` - الاسم
2. `profileImage` - الصورة
3. `bio` - السيرة الذاتية
4. `servicesWithDuration` - الخدمات
5. `specialties` - التخصصات
6. `experienceYears` - سنوات الخبرة
7. `portfolioImages` - معرض الصور
8. `workingHours` - ساعات العمل
9. `priceRange` - نطاق الأسعار
10. `socialMedia` - وسائل التواصل

---

## 💻 مثال الكود

```typescript
// جلب معلومات الخبيرة
const expert = await providerFirebaseService.getProfileByEmployeeId(employeeId);

// استخدام البيانات
<ExpertCard>
  <Image source={{ uri: expert.profileImage }} />
  <Text>{expert.name}</Text>
  <Text>{expert.bio}</Text>
  <ServicesList services={expert.servicesWithDuration} />
  <Portfolio images={expert.portfolioImages} />
</ExpertCard>
```

---

**ملاحظة:** راجع `INFO_FOR_CLIENT_APP.md` للتفاصيل الكاملة والأمثلة.


