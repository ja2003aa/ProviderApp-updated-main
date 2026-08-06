// Shared calendar types used across the app (calendar screen, home screen, Firebase helpers, etc.)
// Centralising here يمنع تكرار التعريفات ويقلّل الأخطاء بين الشاشات والـ backend helpers.

export interface Employee {
  id: string;
  name: string;
  color: string;
  initials: string;
  /** Firebase Auth uid for this team member, when stored on stylist.team[] — used to match booking.stylistId */
  linkedAuthUid?: string;
  /** From stylist.team[].employeeRole when available */
  employeeRole?: 'admin' | 'employee';
}

// Booking status for appointments (must stay in sync مع ما يُخزَّن في Firestore)
export type BookingStatus =
  | 'confirmed'            // تم التأكيد (افتراضي)
  | 'in_progress'          // قيد التنفيذ
  | 'completed'            // مكتمل
  | 'no_show'              // لم تحضر
  | 'cancelled_by_user'    // ألغته العميلة من تطبيق العميلة
  | 'cancelled_by_provider' // ألغاه مقدّم الخدمة من هذا التطبيق
  | 'pending_travel_approval' // طلب سفر — بانتظار موافقة الخبيرة
  | 'pending_travel_deposit'; // وافقت — بانتظار دفع عربون العميلة

export type TravelApprovalStatus = 'pending' | 'approved' | 'rejected' | 'expired';
export type ServiceTier = 'travel' | string;

export interface CalendarEvent {
  // الأساسيات المشتركة
  title: string;
  start: Date;
  end: Date;
  /** معرّف الموعد في التقويم = معرّف وثيقة الحجز في Firestore (`bookings/{id}`) */
  id: string;

  // معلومات الربط مع حجز Firestore
  bookingDocumentId?: string; // نفس id عادةً؛ يُستخدم صراحةً لتحديثات Firestore
  /** معرّف وثيقة الطلب في `orders/{orderFirestoreId}` عند الربط بطلب حقيقي (تطبيق العميل) — لا يُستخدم كـ id للموعد */
  orderFirestoreId?: string;

  // عرض/تصنيف
  color?: string;
  notes?: string;
  type?: 'makeup' | 'hair' | 'nails' | 'other' | string; // نسمح بسلاسل مخصّصة للخدمات
  serviceName?: string; // اسم الخدمة للعرض (للخدمات المخصّصة أو snapshot)

  // الموظّف المسئول عن الموعد
  employeeId: string;
  /** معرّف وثيقة الصالون في Firestore (`stylists/{id}`) */
  stylistId?: string;
  /** معرّف عضو الفريق من الحجز (قد يكون team_* أو stylistId_teamMemberId من تطبيق العميلة) */
  providerId?: string;

  // إشعارات
  notificationId?: string; // لتتبّع إشعارات Expo المرتبطة بهذا الموعد

  // بيانات العميلة (كلها اختيارية حتى لا نكسر أماكن لا تحتاجها)
  clientId?: string;
  clientName?: string;
  clientPhone?: string;
  clientAvatarUrl?: string | null;
  clientAvatarColorIndex?: number | null;

  // عدد الأشخاص في الحجز (العميلة + مرافِقات)
  numberOfPeople?: number;

  // معلومات الخدمة (منزلية / بالموقع)
  serviceType?: 'home' | 'location' | 'both' | null;
  /** من وثيقة الحجز — خدمة عند منزل العميلة */
  isHomeService?: boolean;
  /** عنوان أو إحداثيات مسجّلة على الحجز نفسه (وليس من ملف العميلة فقط) */
  hasBookingAddress?: boolean;
  /** عنوان منزل العميلة من وثيقة الحجز */
  clientAddress?: string | null;
  clientDistrict?: string; // اسم الحي لعرضه باختصار
  clientCoordinates?: { latitude: number; longitude: number } | null;

  // حالة الحجز الحالية
  bookingStatus?: BookingStatus;

  /** طبقة الخدمة — `travel` لطلبات السفر البعيدة */
  serviceTier?: ServiceTier | null;
  travelApprovalStatus?: TravelApprovalStatus | null;
  /** آخر موعد لرد الخبيرة (8 ساعات من الإرسال) */
  travelApprovalDeadlineAt?: Date | null;
  /** آخر موعد لدفع العربون (ساعتان من الموافقة) — يُضاف عند الموافقة فقط */
  travelDepositDeadlineAt?: Date | null;
  artistTravelFee?: number | null;
  travelDepositAmount?: number | null;
  distanceKm?: number | null;
  /** إجمالي الخدمات قبل إضافة رسوم السفر (من الحجز/الطلب) */
  servicesTotal?: number | null;
  depositAmountRequired?: number | null;
  remainingAmountRequired?: number | null;
  grandTotal?: number | null;

  /** مصدر الحجز في Firestore (`client_app`, `provider_manual`, `personal_event`, …) */
  bookingSource?: string;
  /** حدث شخصي للخبيرة — يظهر في التقويم ويقفل الوقت للعميلات داخل الدوام */
  isPersonalEvent?: boolean;
  personalEventTitle?: string;
  personalEventPlace?: string;
  personalEventPerson?: string;
  /** Background hex from PERSONAL_EVENT_COLOR_OPTIONS */
  personalEventColor?: string;

  // Range-price snapshot fields from booking document
  priceTypeSnapshot?: 'fixed' | 'range' | string;
  baseUnitPriceSnapshot?: number;
  finalPrice?: number | null;
  finalPriceStatus?: string | null;
  finalPriceUpdatedAt?: any;
  finalPriceUpdatedBy?: string | null;
}
