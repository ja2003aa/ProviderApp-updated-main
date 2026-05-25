// Shared calendar types used across the app (calendar screen, home screen, Firebase helpers, etc.)
// Centralising here يمنع تكرار التعريفات ويقلّل الأخطاء بين الشاشات والـ backend helpers.

export interface Employee {
  id: string;
  name: string;
  color: string;
  initials: string;
  /** Firebase Auth uid for this team member, when stored on stylist.team[] — used to match booking.stylistId */
  linkedAuthUid?: string;
}

// Booking status for appointments (must stay in sync مع ما يُخزَّن في Firestore)
export type BookingStatus =
  | 'confirmed'            // تم التأكيد (افتراضي)
  | 'in_progress'          // قيد التنفيذ
  | 'completed'            // مكتمل
  | 'no_show'              // لم تحضر
  | 'cancelled_by_user'    // ألغته العميلة من تطبيق العميلة
  | 'cancelled_by_provider'; // ألغاه مقدّم الخدمة من هذا التطبيق

export interface CalendarEvent {
  // الأساسيات المشتركة
  title: string;
  start: Date;
  end: Date;
  id: string;

  // معلومات الربط مع حجز Firestore
  bookingDocumentId?: string; // المعرّف الحقيقي لوثيقة الحجز في Firestore
  /** معرّف وثيقة الطلب في `orders/{orderFirestoreId}` عند الربط بطلب حقيقي (تطبيق العميل) */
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

  // عدد الأشخاص في الحجز (العميلة + مرافِقات)
  numberOfPeople?: number;

  // معلومات الخدمة (منزلية / بالموقع)
  serviceType?: 'home' | 'location' | 'both' | null;
  clientDistrict?: string; // اسم الحي لعرضه باختصار
  clientCoordinates?: { latitude: number; longitude: number } | null;

  // حالة الحجز الحالية
  bookingStatus?: BookingStatus;

  // Range-price snapshot fields from booking document
  priceTypeSnapshot?: 'fixed' | 'range' | string;
  baseUnitPriceSnapshot?: number;
  finalPrice?: number | null;
  finalPriceStatus?: string | null;
  finalPriceUpdatedAt?: any;
  finalPriceUpdatedBy?: string | null;
}
