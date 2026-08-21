# تدفق العملاء (`clients`)

## المجموعة

**Collection:** `clients`  
**معرّف الوثيقة:** `{stylistId}_{phoneDigitsWithoutPlus}`

مثال: `bhpMweuj3KQlVIyX8J97TLzZvkn1_966501234567` لرقم `+966501234567`.

## بنية الوثيقة

```typescript
{
  stylistId: string;       // معرّف الصالون
  phoneE164: string;       // +9665xxxxxxxx
  nameSnapshot: string;    // اسم معروض
  userId?: string;         // UID إن كانت مسجّلة في التطبيق
  source: 'registered' | 'manual';
  email?: string;
  city?: string;
  district?: string;
  totalVisits?: number;
  totalMoneySpent?: number;
}
```

## المصادر الثلاثة

### 1. Cloud Function (رسمي — من تطبيق العميلات)

عند إنشاء/تحديث `bookings`، الدالة `syncUserToClient` في **my-app** `functions/index.js`:

- تقرأ `userId`, `stylistId`, `clientPhoneSnapshot`
- تُنشئ أو تُحدّث `clients/{stylistId}_{phone}`

اختبار: `my-app/docs/testing/client-sync.md`

### 2. تحميل التقويم (تلقائي في ProviderApp)

`lib/calendar/firebase.ts` → `subscribeToBookings()`:

- عند تحميل الحجوزات، يجلب بيانات `users/{userId}`
- يُجري upsert للعميلة إن وُجد رقم جوال

### 3. إضافة يدوية

شاشة العملاء — «عميلة جديدة»:

- `source: 'manual'`
- لا يتطلب `userId`

## استكشاف الأخطاء

| المشكلة | ما تتحقق منه |
|---------|----------------|
| عميلة غير موجودة بعد حجز | `clientPhoneSnapshot` في الحجز، logs لـ `syncUserToClient` |
| تكرار | نفس المعرّف `{stylistId}_{phone}` — upsert وليس insert جديد |
| رقم خاطئ | يجب E.164 في `phoneE164` و `clientPhoneSnapshot` |

```bash
# من my-app
node scripts/fix-missing-clients.js
firebase functions:log --only syncUserToClient
```

---

*Last updated: 2026-08-09*
