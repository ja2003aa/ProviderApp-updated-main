# توثيق Zaina — تطبيق الخبيرات (ProviderApp)

## المستندات الحالية

| المستند | المحتوى |
|---------|---------|
| [provider-onboarding.md](./provider-onboarding.md) | تسجيل الدخول، OTP، ربط `stylists/{uid}` |
| [booking-and-order-schema.md](./booking-and-order-schema.md) | أنواع TypeScript للحجوزات والطلبات (منظور المزوّد) |
| [clients-flow.md](./clients-flow.md) | مجموعة `clients` وكيف تُملأ |
| [مواصفة-التسوية-والتنسيق.md](./مواصفة-التسوية-والتنسيق.md) | التسوية والدفع المتبقي |
| [operations/create-admin-stylist.md](./operations/create-admin-stylist.md) | إنشاء مستند خبيرة مرتبط بـ Auth UID |
| [operations/notifications.md](./operations/notifications.md) | إشعارات التقويم المحلية |

## المصدر الرسمي للمخططات وFirebase

**يُحرَّر في تطبيق العميلات (`my-app`) ثم يُزامَن هنا:**

| الموضوع | المسار في my-app |
|---------|------------------|
| مخطط الخبيرة | `my-app/docs/schemas/stylist-schema.md` |
| الطلبات والحجوزات | `my-app/docs/schemas/orders-and-bookings.md` |
| قواعد Firestore | `my-app/firestore.rules` |
| الفهارس | `my-app/firestore.indexes.json` |
| نشر Firebase | `my-app/docs/firebase.md` |

من مجلد `my-app`:

```bash
npm run sync:firestore
```

## ملاحظات

- لا تنشر قواعد أو فهارس من ProviderApp مباشرة — استخدم أوامر النشر من `my-app`.
- حقول `stylistId` / `stylistID` legacy — لا تُوحَّد بدون هجرة بيانات.
