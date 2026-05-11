# دليل اختبار إحصائيات العميلات (Total Visits & Total Money Spent)

## 📋 كيف يتم التحديث؟

### 1. **متى يتم التحديث؟**
- ✅ عند فتح صفحة العميلات (`ClientsScreen`)
- ✅ تلقائياً عند تحميل العملاء من Firestore
- ✅ يتم الحساب بناءً على **الوقت الحالي** (`new Date()`)

### 2. **المنطق (Logic):**

```typescript
// الخطوة 1: جلب جميع الحجوزات لهذا الصالون (stylistId)
const bookings = await getDocs(query(bookingsRef, where("stylistId", "==", stylistId)));

// الخطوة 2: تصنيف الحجوزات إلى "سابقة" و "قادمة"
const now = new Date(); // الوقت الحالي

bookings.forEach((booking) => {
  const bookingDate = parseBookingDateTime(booking.date, booking.time);
  
  if (bookingDate < now) {
    // ✅ حجز سابق → يُحسب في totalVisits و totalMoneySpent
  } else {
    // ❌ حجز قادم → لا يُحسب (فقط في upcomingAppointment)
  }
});

// الخطوة 3: حساب الإحصائيات
const pastBookings = bookings.filter(b => parseBookingDateTime(b.date, b.time) < now);

totalVisits = pastBookings.length; // عدد الحجوزات السابقة فقط
totalMoneySpent = pastBookings.reduce((sum, b) => sum + (b.baseTotal ?? 0), 0); // مجموع baseTotal من الحجوزات السابقة
averageTicket = totalMoneySpent / totalVisits; // متوسط الفاتورة
```

### 3. **الحقول المطلوبة في Firestore:**

في `bookings` collection، كل حجز يحتاج:
- ✅ `date`: تاريخ الحجز (مثل "2026-02-07")
- ✅ `time` أو `startTime`: وقت الحجز (مثل "10:00 AM")
- ✅ `baseTotal`: المبلغ الإجمالي (number) - **مهم جداً!**
- ✅ `stylistId`: ID الصالون
- ✅ `userId`: ID العميلة (لربطها بالعميلة)

---

## 🧪 كيف تختبرين؟

### **السيناريو 1: حجز سابق (Past Booking)**

1. **أنشئي حجز في Firestore:**
   ```json
   {
     "date": "2026-01-15",  // تاريخ في الماضي
     "time": "10:00 AM",
     "baseTotal": 500,      // المبلغ
     "stylistId": "bhpMweuj3KQlVIyX8J97TLzZvkn1",
     "userId": "jrxeG1X5AqaVkxAsKkSOmd3nfVj2",
     "serviceNameSnapshot": "مكياج"
   }
   ```

2. **افتحي صفحة العميلات**
3. **تحققي من Console:**
   ```
   💾 Updating stats for client {...}:
     totalVisits: 1
     totalMoneySpent: 500
     averageTicket: 500
   ```

4. **تحققي من Firestore:**
   - افتحي `clients` collection
   - ابحثي عن العميلة (ID: `${stylistId}_${phoneE164}`)
   - يجب أن ترى:
     - `totalVisits: 1`
     - `totalMoneySpent: 500`
     - `averageTicket: 500`

5. **تحققي من UI:**
   - في بطاقة العميل: يجب أن ترى "1 زيارة" و "500 ر.س"

---

### **السيناريو 2: حجز قادم (Future Booking)**

1. **أنشئي حجز في Firestore:**
   ```json
   {
     "date": "2026-12-31",  // تاريخ في المستقبل
     "time": "2:00 PM",
     "baseTotal": 300,
     "stylistId": "bhpMweuj3KQlVIyX8J97TLzZvkn1",
     "userId": "jrxeG1X5AqaVkxAsKkSOmd3nfVj2"
   }
   ```

2. **افتحي صفحة العميلات**
3. **تحققي من Console:**
   - يجب أن ترى `upcomingAppointment` محدث
   - **لكن** `totalVisits` و `totalMoneySpent` **لا يتغيران** (لأن الحجز قادم)

4. **تحققي من Firestore:**
   - `totalVisits` و `totalMoneySpent` **لا يتغيران**
   - `upcomingAppointment` يجب أن يكون محدث

---

### **السيناريو 3: حجوزات متعددة (Multiple Bookings)**

1. **أنشئي 3 حجوزات:**
   ```json
   // حجز 1: سابق
   {
     "date": "2026-01-10",
     "time": "10:00 AM",
     "baseTotal": 500
   }
   
   // حجز 2: سابق
   {
     "date": "2026-01-20",
     "time": "2:00 PM",
     "baseTotal": 300
   }
   
   // حجز 3: قادم
   {
     "date": "2026-12-31",
     "time": "4:00 PM",
     "baseTotal": 400
   }
   ```

2. **النتيجة المتوقعة:**
   - `totalVisits: 2` (فقط الحجوزات السابقة)
   - `totalMoneySpent: 800` (500 + 300)
   - `averageTicket: 400` (800 / 2)
   - `upcomingAppointment`: الحجز القادم (2026-12-31)

---

### **السيناريو 4: اختبار الوقت الحقيقي (Real-Time Test)**

**⚠️ مهم:** الحساب يعتمد على **الوقت الحالي** (`new Date()`)

1. **أنشئي حجز بتاريخ اليوم:**
   ```json
   {
     "date": "2026-02-07",  // تاريخ اليوم
     "time": "9:00 AM"      // وقت في الماضي (إذا كان الآن 10:00 AM)
   }
   ```

2. **إذا كان الوقت الحالي بعد 9:00 AM:**
   - ✅ يُحسب في `totalVisits` و `totalMoneySpent`

3. **إذا كان الوقت الحالي قبل 9:00 AM:**
   - ❌ **لا يُحسب** (يعتبر حجز قادم)

---

## 🔍 كيفية التحقق من Console Logs:

### **Logs المتوقعة عند فتح صفحة العميلات:**

```
📅 attachAppointmentsToClients(): {
  totalClients: 3,
  clientsWithUserId: 3,
  stylistId: "bhpMweuj3KQlVIyX8J97TLzZvkn1",
  userIds: ["...", "...", "..."]
}

📅 attachAppointmentsToClients(): loading bookings for stylistId: bhpMweuj3KQlVIyX8J97TLzZvkn1

🔄 Updating client in Firestore: {
  clientId: "bhpMweuj3KQlVIyX8J97TLzZvkn1_966505500550",
  clientPhone: "+966505500550",
  stylistId: "bhpMweuj3KQlVIyX8J97TLzZvkn1",
  hasLastVisit: true,
  hasNextVisit: true,
  userId: "jrxeG1X5AqaVkxAsKkSOmd3nfVj2",
  clientName: "نورة مالك"
}

💾 Saving lastVisit for client {...}: {...}
💾 Saving upcomingAppointment for client {...}: {...}

💾 Updating stats for client {...}: {
  totalVisits: 2,
  totalMoneySpent: 800,
  averageTicket: 400
}

✅ Successfully updated client {...} in Firestore with appointment data
```

---

## ⚠️ مشاكل شائعة:

### **1. `totalVisits` و `totalMoneySpent` = 0**

**السبب:**
- ❌ لا توجد حجوزات سابقة
- ❌ `baseTotal` غير موجود أو `null` في الحجوزات
- ❌ `date` أو `time` غير صحيح

**الحل:**
- تحققي من Firestore → `bookings` collection
- تأكدي من وجود `baseTotal` (number)
- تأكدي من أن التاريخ في الماضي

---

### **2. الحجوزات القادمة تُحسب في `totalVisits`**

**السبب:**
- ❌ `date` أو `time` غير صحيح
- ❌ `parseBookingDateTime` لا يعمل بشكل صحيح

**الحل:**
- تحققي من Console logs
- تأكدي من أن `bookingDate < now` يعمل بشكل صحيح

---

### **3. `totalMoneySpent` لا يتطابق مع الحجوزات**

**السبب:**
- ❌ `baseTotal` غير موجود في بعض الحجوزات
- ❌ `baseTotal` = `null` أو `undefined`

**الحل:**
- تأكدي من أن جميع الحجوزات السابقة لها `baseTotal` (number)
- استخدمي `b.total ?? 0` في الحساب (موجود في الكود)

---

## 📝 Checklist للاختبار:

- [ ] أنشئي حجز سابق (تاريخ في الماضي) مع `baseTotal`
- [ ] أنشئي حجز قادم (تاريخ في المستقبل)
- [ ] افتحي صفحة العميلات
- [ ] تحققي من Console logs
- [ ] تحققي من Firestore → `clients` collection
- [ ] تحققي من UI (بطاقة العميل)
- [ ] تحققي من أن الحجوزات القادمة لا تُحسب في `totalVisits`
- [ ] تحققي من أن `totalMoneySpent` = مجموع `baseTotal` من الحجوزات السابقة فقط

---

## 🎯 مثال عملي:

**الحجوزات في Firestore:**
1. 2026-01-10 10:00 AM - baseTotal: 500 (سابق)
2. 2026-01-20 2:00 PM - baseTotal: 300 (سابق)
3. 2026-12-31 4:00 PM - baseTotal: 400 (قادم)

**النتيجة في Firestore (`clients` collection):**
```json
{
  "totalVisits": 2,           // فقط الحجوزات السابقة
  "totalMoneySpent": 800,    // 500 + 300
  "averageTicket": 400,       // 800 / 2
  "upcomingAppointment": {   // الحجز القادم
    "scheduledFor": "2026-12-31T16:00:00",
    "service": "...",
    "total": 400
  }
}
```

---

## 💡 نصيحة:

**لاختبار سريع:**
1. أنشئي حجز بتاريخ **أمس** مع `baseTotal: 100`
2. افتحي صفحة العميلات
3. يجب أن ترى `totalVisits: 1` و `totalMoneySpent: 100`

**لاختبار شامل:**
1. أنشئي 5 حجوزات (3 سابقة، 2 قادمة)
2. تأكدي من أن `totalVisits` = 3 فقط
3. تأكدي من أن `totalMoneySpent` = مجموع الـ 3 السابقة فقط
