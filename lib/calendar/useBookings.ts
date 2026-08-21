import { useEffect, useMemo, useState } from "react";
import type { CalendarEvent, BookingStatus } from "../../types/calendar";
import { subscribeToBookings } from "./firebase";
import { useAuth } from "../../context/AuthContext";
import { usePermissions } from "../../hooks/usePermissions";
import { mergeShowcaseBookings } from "../demo/showcaseSalon";
import { collapseGroupBookings } from "./collapseGroupBookings";

export type UseBookingsOptions = {
  /**
   * فلتر المواعيد لليوم فقط (بدون وقت محدد، يعتمد على التاريخ المحلي)
   */
  filterToday?: boolean;
  /**
   * اختيارياً: قصر النتائج على موظف / عضو فريق معيّن
   */
  providerId?: string | null;
  /**
   * اختيارياً: هل المستخدم هو مدير (admin)؟ إذا كان true، سيتم عرض جميع المواعيد بغض النظر عن providerId
   */
  isAdmin?: boolean;
  /**
   * معرّف وثيقة الصالون في Firestore (`stylists/{id}`) — يُفضّل على user.id عند توفره
   */
  salonStylistId?: string | null;
};

export type UseBookingsResult = {
  /** كل المواعيد (حسب الفلتر) */
  events: CalendarEvent[];
  /** كل مواعيد الصالون قبل فلترة الموظف */
  salonEvents: CalendarEvent[];
  /** مواعيد اليوم فقط (مستخرجة من الأحداث) */
  todayEvents: CalendarEvent[];
  loading: boolean;
  error: Error | null;
};

/**
 * Hook واحد مركزي لجلب/الاشتراك في المواعيد من Firestore.
 * يستخدم في التقويم والرئيسية بحيث أي تغيير في منبع البيانات ينعكس على الكل.
 */
export function useBookings(options: UseBookingsOptions = {}): UseBookingsResult {
  const { filterToday = false, providerId, isAdmin: explicitIsAdmin, salonStylistId } = options;
  const { user, firebaseUser } = useAuth();
  const { isEmployee } = usePermissions();
  
  // استخدام isAdmin الممرر صراحة، أو الاستنتاج من !isEmployee إذا لم يُمرر
  const isAdmin = explicitIsAdmin !== undefined ? explicitIsAdmin : !isEmployee;

  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [salonEvents, setSalonEvents] = useState<CalendarEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    // لا نبدأ الاشتراك حتى تتوفر معلومات المستخدم
    if (!firebaseUser || !user) {
      setLoading(false);
      return;
    }

    const stylistIdForQuery =
      (salonStylistId && String(salonStylistId).trim()) ||
      (user.stylistId && String(user.stylistId).trim()) ||
      user.id;
    if (!stylistIdForQuery) {
      console.warn("⚠️ useBookings: missing stylistIdForQuery");
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    const unsubscribe = subscribeToBookings(
      stylistIdForQuery,
      (allEvents) => {
        try {
          let result = allEvents;

          // لو الموظف، نفلتر على providerId المرتبط به (إن وجد)
          if (isEmployee && (user.employeeId || user.teamMemberId)) {
            const memberId = user.employeeId || user.teamMemberId;
            result = result.filter((e: any) => {
              return (
                e.employeeId === memberId ||
                e.providerId === memberId ||
                e.stylistId === stylistIdForQuery
              );
            });
          }

          setSalonEvents(
            collapseGroupBookings(mergeShowcaseBookings(allEvents, stylistIdForQuery))
          );
          setEvents(collapseGroupBookings(mergeShowcaseBookings(result, stylistIdForQuery)));
          setLoading(false);
        } catch (e: any) {
          console.error("❌ useBookings subscription handler error:", e);
          setError(e);
          setLoading(false);
        }
      },
      (err) => {
        console.error("❌ useBookings subscription error:", err);
        const demo = collapseGroupBookings(mergeShowcaseBookings([], stylistIdForQuery));
        setSalonEvents(demo);
        setEvents(demo);
        setError(demo.length > 0 ? null : err);
        setLoading(false);
      },
      // providerId explicit لو حابين نفلتر أكثر
      providerId || undefined,
      isAdmin // isAdmin flag
    );

    return () => {
      unsubscribe();
    };
  }, [firebaseUser, user, isEmployee, providerId, isAdmin, salonStylistId]);

  const todayEvents = useMemo(() => {
    const source =
      events.length > 0
        ? events
        : collapseGroupBookings(mergeShowcaseBookings([], user?.stylistId || user?.id));
    const now = new Date();
    const todayDateOnly = new Date(now.getFullYear(), now.getMonth(), now.getDate());

    return source.filter((e) => {
      const d = new Date(e.start);
      const only = new Date(d.getFullYear(), d.getMonth(), d.getDate());
      return only.getTime() === todayDateOnly.getTime();
    }).sort((a, b) => a.start.getTime() - b.start.getTime());
  }, [events, user?.stylistId, user?.id]);

  return {
    events: filterToday ? todayEvents : events,
    salonEvents,
    todayEvents,
    loading,
    error,
  };
}

