/**
 * تشخيص مخصص: يوم الأحد 19 يوليو 2026 (اليوم)
 */

const { initializeApp } = require('firebase/app');
const { getFirestore, collection, getDocs } = require('firebase/firestore');

const firebaseConfig = {
  apiKey: 'AIzaSyAY03nMGyJn2jZM8hbmNjMWFXzI5j6BBS0',
  authDomain: 'jana-algurashi.firebaseapp.com',
  projectId: 'jana-algurashi',
  storageBucket: 'jana-algurashi.firebasestorage.app',
  messagingSenderId: '176206536841',
  appId: '1:176206536841:web:bd10179a8f1ad03000e658',
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

const TODAY = '2026-07-19'; // اليوم

async function diagnoseToday() {
  console.log('═══════════════════════════════════════════════════');
  console.log(`🔍 تشخيص اليوم: ${TODAY} (الأحد)`);
  console.log('═══════════════════════════════════════════════════\n');

  // ── 1. جلب كل الطلبات ───────────────────────────────────
  console.log('📦 جلب مجموعة orders...');
  const ordersSnap = await getDocs(collection(db, 'orders'));

  const todayOrders = [];
  ordersSnap.forEach((doc) => {
    const data = doc.data();
    const dateStr = data.date || '';
    if (dateStr === TODAY || (dateStr && dateStr.startsWith(TODAY))) {
      todayOrders.push({ id: doc.id, ...data });
    }
  });

  console.log(`✅ إجمالي الطلبات في قاعدة البيانات: ${ordersSnap.size}`);
  console.log(`📅 طلبات اليوم (${TODAY}): ${todayOrders.length}`);

  if (todayOrders.length === 0) {
    // فحص إضافي: ما هي أحدث التواريخ في orders؟
    const allDates = [];
    ordersSnap.forEach((doc) => {
      const data = doc.data();
      if (data.date) allDates.push(data.date);
    });
    allDates.sort().reverse();
    console.log('\n  ⚠️  لا توجد طلبات بتاريخ اليوم!');
    console.log('  📋 أحدث 10 تواريخ في orders:');
    allDates.slice(0, 10).forEach(d => console.log(`     - ${d}`));
  } else {
    console.log('\n📋 تفاصيل طلبات اليوم:');
    todayOrders.forEach((o, i) => {
      console.log(`\n  [${i+1}] طلب: ${o.id}`);
      console.log(`       date:       "${o.date}"`);
      console.log(`       createdAt:  ${o.createdAt?.toDate ? o.createdAt.toDate().toISOString() : o.createdAt}`);
      console.log(`       clientName: ${o.clientName || o.clientNameSnapshot || '—'}`);
      console.log(`       total:      ${o.total || o.grandTotal || 0} ر.س`);
      console.log(`       bookingId:  ${o.bookingId || o.appointmentId || '❌ لا يوجد'}`);
      console.log(`       bookingIds: ${JSON.stringify(o.bookingIds || [])}`);
      console.log(`       stylistId:  ${o.stylistId || o.stylistID || '—'}`);
    });
  }

  // ── 2. جلب كل الحجوزات ───────────────────────────────────
  console.log('\n\n📦 جلب مجموعة bookings...');
  const bookingsSnap = await getDocs(collection(db, 'bookings'));

  const todayBookings = [];
  bookingsSnap.forEach((doc) => {
    const data = doc.data();
    const dateStr = data.date || '';
    if (dateStr === TODAY || (dateStr && dateStr.startsWith(TODAY))) {
      todayBookings.push({ id: doc.id, ...data });
    }
  });

  console.log(`✅ إجمالي الحجوزات في قاعدة البيانات: ${bookingsSnap.size}`);
  console.log(`📅 حجوزات اليوم (${TODAY}): ${todayBookings.length}`);

  if (todayBookings.length === 0) {
    const allDates = [];
    bookingsSnap.forEach((doc) => {
      const data = doc.data();
      if (data.date) allDates.push(data.date);
    });
    allDates.sort().reverse();
    console.log('\n  ⚠️  لا توجد حجوزات بتاريخ اليوم!');
    console.log('  📋 أحدث 10 تواريخ في bookings:');
    allDates.slice(0, 10).forEach(d => console.log(`     - ${d}`));
  } else {
    console.log('\n📋 تفاصيل حجوزات اليوم:');
    todayBookings.forEach((b, i) => {
      console.log(`\n  [${i+1}] حجز: ${b.id}`);
      console.log(`       date:         "${b.date}"`);
      console.log(`       time:         ${b.time || b.startTime || '—'}`);
      console.log(`       serviceName:  ${b.serviceNameSnapshot || b.serviceName || '—'}`);
      console.log(`       bookingStatus:${b.bookingStatus || 'confirmed'}`);
      console.log(`       orderId:      ${b.orderId || '❌ لا يوجد'}`);
      console.log(`       stylistId:    ${b.stylistId || '—'}`);
      console.log(`       stylistID:    ${b.stylistID || '—'}`);
      console.log(`       providerId:   ${b.providerId || '—'}`);
    });
  }

  // ── 3. ربط الطلبات بالحجوزات اليوم ─────────────────────
  console.log('\n\n═══════════════════════════════════════════════════');
  console.log('🔗 ربط الطلبات بالحجوزات ليوم اليوم');
  console.log('═══════════════════════════════════════════════════');

  const todayBookingIds = new Set(todayBookings.map(b => b.id));
  const todayOrderIds   = new Set(todayOrders.map(o => o.id));

  // طلبات لها حجز اليوم؟
  let linkedCount = 0, orphanCount = 0;
  todayOrders.forEach((o) => {
    const bid = o.bookingId || o.appointmentId;
    const isLinked = bid && todayBookingIds.has(bid);
    if (isLinked) linkedCount++;
    else orphanCount++;
  });

  // حجوزات لها طلب اليوم؟
  let bookingWithOrder = 0, bookingWithoutOrder = 0;
  todayBookings.forEach((b) => {
    if (b.orderId && todayOrderIds.has(b.orderId)) bookingWithOrder++;
    else bookingWithoutOrder++;
  });

  console.log(`\n  طلبات اليوم المرتبطة بحجز:    ${linkedCount}`);
  console.log(`  طلبات اليوم بدون حجز مقابل:   ${orphanCount}`);
  console.log(`  حجوزات اليوم لها طلب:          ${bookingWithOrder}`);
  console.log(`  حجوزات اليوم بدون طلب:         ${bookingWithoutOrder}`);

  // ── 4. فحص createdAt لأقرب طلبات ─────────────────────────
  console.log('\n\n═══════════════════════════════════════════════════');
  console.log('⏰ فحص: هل الطلبات تُحسب بـ createdAt بدلاً من date؟');
  console.log('═══════════════════════════════════════════════════');

  // نجلب الطلبات التي createdAt يوم اليوم لكن date مختلف
  const createdTodayWrongDate = [];
  const todayStart = new Date('2026-07-19T00:00:00+03:00');
  const todayEnd   = new Date('2026-07-19T23:59:59+03:00');

  ordersSnap.forEach((doc) => {
    const data = doc.data();
    const dateStr = data.date || '';
    const createdAt = data.createdAt;
    let createdAtDate = null;

    if (createdAt?.toDate) {
      createdAtDate = createdAt.toDate();
    } else if (createdAt instanceof Date) {
      createdAtDate = createdAt;
    } else if (typeof createdAt === 'string') {
      createdAtDate = new Date(createdAt);
    }

    if (createdAtDate && createdAtDate >= todayStart && createdAtDate <= todayEnd) {
      createdTodayWrongDate.push({
        id: doc.id,
        date: dateStr,
        createdAt: createdAtDate.toISOString(),
        clientName: data.clientName || '—',
        total: data.total || data.grandTotal || 0,
        bookingId: data.bookingId || '—',
      });
    }
  });

  console.log(`\n  طلبات أُنشئت اليوم (بـ createdAt): ${createdTodayWrongDate.length}`);
  if (createdTodayWrongDate.length > 0) {
    console.log('\n  تفاصيل:');
    createdTodayWrongDate.forEach((o, i) => {
      console.log(`\n  [${i+1}] ${o.id}`);
      console.log(`       date (المخزون): "${o.date}"`);
      console.log(`       createdAt:       ${o.createdAt}`);
      console.log(`       العميلة:         ${o.clientName}`);
      console.log(`       المبلغ:          ${o.total} ر.س`);
      console.log(`       bookingId:       ${o.bookingId}`);
    });

    // هذا هو سبب المشكلة على الأرجح!
    const mismatch = createdTodayWrongDate.filter(o => o.date !== TODAY);
    if (mismatch.length > 0) {
      console.log('\n  ⚠️  MISMATCH: طلبات createdAt اليوم لكن date مختلف!');
      mismatch.forEach(o => {
        console.log(`     id=${o.id} | date="${o.date}" | createdAt=${o.createdAt}`);
      });
    }
  }

  // ── 5. خلاصة ─────────────────────────────────────────────
  console.log('\n\n═══════════════════════════════════════════════════');
  console.log('📊 الخلاصة');
  console.log('═══════════════════════════════════════════════════');

  if (createdTodayWrongDate.length > 0 && createdTodayWrongDate.some(o => o.date !== TODAY)) {
    console.log('\n🎯 السبب المرجح: الطلبات تظهر في الإيرادات بسبب createdAt');
    console.log('   لكن date المخزون مختلف — لذا الرسم البياني يضعها في يوم خاطئ');
  } else if (todayOrders.length > 0 && todayBookings.length === 0) {
    console.log('\n🎯 السبب: طلبات اليوم موجودة في orders بدون حجوزات مقابلة في bookings');
  } else if (todayOrders.length === 0 && createdTodayWrongDate.length > 0) {
    console.log('\n🎯 السبب: الإيرادات تحسب طلبات بناءً على createdAt وليس date');
    console.log('   وكل هذه الطلبات date حقلها مختلف عن اليوم');
  } else {
    console.log('\n   لا توجد بيانات كافية لتحديد السبب بشكل قاطع');
    console.log(`   orders اليوم: ${todayOrders.length} | createdAt اليوم: ${createdTodayWrongDate.length}`);
  }

  console.log('\n═══════════════════════════════════════════════════');
  console.log('✅ انتهى التشخيص');
  console.log('═══════════════════════════════════════════════════');
  process.exit(0);
}

diagnoseToday().catch((err) => {
  console.error('❌ خطأ:', err.message);
  process.exit(1);
});
