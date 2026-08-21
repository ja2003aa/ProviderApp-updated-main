/**
 * بيانات شكلية للتصوير — لا تُكتب في Firestore.
 * عطّلي العرض بجعل SHOWCASE_SALON_ENABLED = false قبل الإطلاق.
 */
import type { CalendarEvent } from '../../types/calendar';
import type { ClientProfile } from '../clients/types';
import type { Sale, SaleItem } from '../sales/types';
import { OrderItemFinalPriceStatus } from '../constants/orderItemFinalPrice';
import { digitsOnly } from '../auth/normalizePhone';

export const SHOWCASE_SALON_ENABLED = true;
export const SHOWCASE_ID_PREFIX = 'showcase-';

export function isShowcaseId(id?: string | null): boolean {
  return Boolean(id && String(id).startsWith(SHOWCASE_ID_PREFIX));
}

function samePersonName(a?: string | null, b?: string | null): boolean {
  const left = String(a || '').replace(/\s+/g, ' ').trim();
  const right = String(b || '').replace(/\s+/g, ' ').trim();
  return Boolean(left && right && left === right);
}

function samePersonPhone(a?: string | null, b?: string | null): boolean {
  const left = digitsOnly(String(a || '')).slice(-9);
  const right = digitsOnly(String(b || '')).slice(-9);
  return Boolean(left.length >= 9 && left === right);
}

function sameLocalDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function isRealRow(id?: string | null): boolean {
  return Boolean(id) && !isShowcaseId(id);
}

/** Fake card rating only — not stored or linked to reviews. */
export function getShowcaseClientRating(id?: string | null): number | undefined {
  if (!isShowcaseId(id)) return undefined;
  const key = String(id)
    .slice(SHOWCASE_ID_PREFIX.length)
    .replace(/^(client|user|booking|chat|sale)-/, '');
  return PEOPLE.find((person) => person.key === key)?.rating;
}

function todayAt(hours: number, minutes: number): Date {
  const d = new Date();
  d.setHours(hours, minutes, 0, 0);
  return d;
}

function daysAgoAt(daysAgo: number, hours: number, minutes = 0): Date {
  const d = todayAt(hours, minutes);
  d.setDate(d.getDate() - daysAgo);
  return d;
}

function daysFromNowAt(daysAhead: number, hours: number, minutes = 0): Date {
  const d = todayAt(hours, minutes);
  d.setDate(d.getDate() + daysAhead);
  return d;
}

function ymd(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function iso(date: Date): string {
  return date.toISOString();
}

type ShowcasePerson = {
  key: string;
  name: string;
  phone: string;
  district: string;
  service: string;
  type: 'makeup' | 'hair' | 'nails';
  startHour: number;
  startMin: number;
  durationMin: number;
  price: number;
  status: CalendarEvent['bookingStatus'];
  home?: boolean;
  lastMessage: string;
  unread: number;
  minutesAgo: number;
  colorIndex: number;
  visits: number;
  rating: number;
  lastVisitDaysAgo: number;
  /** Future booking on the client card — not added to today's calendar. */
  upcomingInDays?: number;
  /** Only these appear on today's calendar. */
  today?: boolean;
};

const PEOPLE: ShowcasePerson[] = [
  {
    key: 'layan',
    name: 'ليان الحربي',
    phone: '+966500111222',
    district: 'الياسمين',
    service: 'مكياج سهره',
    type: 'makeup',
    startHour: 9,
    startMin: 0,
    durationMin: 90,
    price: 850,
    status: 'completed',
    lastMessage: 'يعطيكِ العافية، المكياج كان فوق الخيال',
    unread: 0,
    minutesAgo: 18,
    colorIndex: 0,
    visits: 11,
    rating: 4.9,
    lastVisitDaysAgo: 6,
    today: true,
  },
  {
    key: 'sara',
    name: 'سارة القحطاني',
    phone: '+966501222333',
    district: 'الملقا',
    service: 'مكياج عروس',
    type: 'makeup',
    startHour: 11,
    startMin: 0,
    durationMin: 150,
    price: 1800,
    status: 'in_progress',
    lastMessage: 'وصلت الصالون',
    unread: 1,
    minutesAgo: 6,
    colorIndex: 1,
    visits: 4,
    rating: 5.0,
    lastVisitDaysAgo: 18,
  },
  {
    key: 'noura',
    name: 'نورة الدوسري',
    phone: '+966502333444',
    district: 'النرجس',
    service: 'مانيكير وبديكير',
    type: 'nails',
    startHour: 13,
    startMin: 30,
    durationMin: 75,
    price: 280,
    status: 'confirmed',
    lastMessage: 'أقدر أتأخر عشر دقايق؟',
    unread: 2,
    minutesAgo: 12,
    colorIndex: 2,
    visits: 7,
    rating: 4.8,
    lastVisitDaysAgo: 9,
    upcomingInDays: 2,
  },
  {
    key: 'maha',
    name: 'مها الشهري',
    phone: '+966503444555',
    district: 'العارض',
    service: 'مكياج ناعم',
    type: 'makeup',
    startHour: 15,
    startMin: 0,
    durationMin: 120,
    price: 620,
    status: 'confirmed',
    lastMessage: 'تمام، أشوفكِ الساعة ٣',
    unread: 0,
    minutesAgo: 40,
    colorIndex: 3,
    visits: 9,
    rating: 4.7,
    lastVisitDaysAgo: 4,
    today: true,
  },
  {
    key: 'reem',
    name: 'ريم الزهراني',
    phone: '+966504555666',
    district: 'حطين',
    service: 'تسريحة سهرة',
    type: 'hair',
    startHour: 16,
    startMin: 30,
    durationMin: 90,
    price: 390,
    status: 'confirmed',
    lastMessage: 'بغيت نفس تسريحة المرة السابقة',
    unread: 1,
    minutesAgo: 25,
    colorIndex: 4,
    visits: 6,
    rating: 4.6,
    lastVisitDaysAgo: 14,
    upcomingInDays: 5,
  },
  {
    key: 'hind',
    name: 'هند الشمري',
    phone: '+966505666777',
    district: 'الورود',
    service: 'مكياج منزلي',
    type: 'makeup',
    startHour: 18,
    startMin: 0,
    durationMin: 80,
    price: 720,
    status: 'confirmed',
    home: true,
    lastMessage: 'أرسلت لك الموقع',
    unread: 0,
    minutesAgo: 55,
    colorIndex: 5,
    visits: 3,
    rating: 4.9,
    lastVisitDaysAgo: 3,
  },
  {
    key: 'lama',
    name: 'لمى العتيبي',
    phone: '+966506777888',
    district: 'الصحافة',
    service: 'أظافر جل',
    type: 'nails',
    startHour: 19,
    startMin: 30,
    durationMin: 60,
    price: 240,
    status: 'confirmed',
    lastMessage: 'هل عندكم لون نود؟',
    unread: 3,
    minutesAgo: 9,
    colorIndex: 6,
    visits: 5,
    rating: 4.5,
    lastVisitDaysAgo: 11,
  },
  {
    key: 'joud',
    name: 'جود السبيعي',
    phone: '+966507888999',
    district: 'الرمال',
    service: 'مكياج ناعم',
    type: 'makeup',
    startHour: 10,
    startMin: 30,
    durationMin: 70,
    price: 480,
    status: 'completed',
    lastMessage: 'الحجز الجاي الأسبوع القادم إن شاء الله',
    unread: 0,
    minutesAgo: 90,
    colorIndex: 7,
    visits: 8,
    rating: 4.8,
    lastVisitDaysAgo: 8,
    upcomingInDays: 3,
  },
];

function ids(person: ShowcasePerson) {
  return {
    client: `${SHOWCASE_ID_PREFIX}client-${person.key}`,
    booking: `${SHOWCASE_ID_PREFIX}booking-${person.key}`,
    chat: `${SHOWCASE_ID_PREFIX}chat-${person.key}`,
    sale: `${SHOWCASE_ID_PREFIX}sale-${person.key}`,
    user: `${SHOWCASE_ID_PREFIX}user-${person.key}`,
  };
}

function mergeById<T extends { id: string }>(real: T[], demo: T[]): T[] {
  if (!SHOWCASE_SALON_ENABLED) return real;
  const seen = new Set(real.map((row) => row.id));
  return [...demo.filter((row) => !seen.has(row.id)), ...real];
}

export function getShowcaseBookings(stylistId?: string | null): CalendarEvent[] {
  if (!SHOWCASE_SALON_ENABLED) return [];
  const salonId = String(stylistId || 'showcase-salon').trim() || 'showcase-salon';
  return PEOPLE.filter((person) => person.today).map((person) => {
    const start = todayAt(person.startHour, person.startMin);
    const end = new Date(start.getTime() + person.durationMin * 60 * 1000);
    const idSet = ids(person);
    return {
      id: idSet.booking,
      bookingDocumentId: idSet.booking,
      title: person.service,
      start,
      end,
      color: '#9884b4',
      type: person.type,
      serviceName: person.service,
      employeeId: salonId,
      stylistId: salonId,
      providerId: salonId,
      clientId: idSet.user,
      clientName: person.name,
      clientPhone: person.phone,
      clientAvatarColorIndex: person.colorIndex,
      clientDistrict: person.district,
      isHomeService: person.home === true,
      hasBookingAddress: person.home === true,
      bookingStatus: person.status,
      bookingSource: 'client_app',
      grandTotal: person.price,
      servicesTotal: person.price,
    };
  });
}

export function mergeShowcaseBookings(
  events: CalendarEvent[],
  stylistId?: string | null
): CalendarEvent[] {
  const demo = getShowcaseBookings(stylistId).filter((fake) => {
    return !events.some((real) => {
      if (!isRealRow(real.id) && !isRealRow(real.bookingDocumentId)) return false;
      const samePerson =
        samePersonName(fake.clientName, real.clientName) ||
        samePersonPhone(fake.clientPhone, real.clientPhone);
      if (!samePerson) return false;
      return sameLocalDay(new Date(fake.start), new Date(real.start));
    });
  });
  return mergeById(events, demo).sort(
    (a, b) => a.start.getTime() - b.start.getTime()
  );
}

export function getShowcaseClients(): ClientProfile[] {
  if (!SHOWCASE_SALON_ENABLED) return [];
  return PEOPLE.map((person) => {
    const idSet = ids(person);
    const lastVisitDate = daysAgoAt(person.lastVisitDaysAgo, 16, 0);
    const olderVisitDate = daysAgoAt(person.lastVisitDaysAgo + 21, 14, 30);
    const upcomingAt = person.today
      ? todayAt(person.startHour, person.startMin)
      : person.upcomingInDays != null
        ? daysFromNowAt(person.upcomingInDays, person.startHour, person.startMin)
        : null;
    return {
      id: idSet.client,
      name: person.name,
      phone: person.phone,
      city: 'الرياض',
      district: person.district,
      tags: [],
      notes: [],
      preferences: [],
      allergies: [],
      lastVisit: {
        id: `${idSet.booking}-last`,
        date: iso(lastVisitDate),
        service: person.service,
        staff: 'الصالون',
        total: person.price,
      },
      visitHistory: [
        {
          id: `${idSet.booking}-older`,
          date: iso(olderVisitDate),
          service: person.service,
          staff: 'الصالون',
          total: person.price,
        },
        {
          id: `${idSet.booking}-last`,
          date: iso(lastVisitDate),
          service: person.service,
          staff: 'الصالون',
          total: person.price,
        },
      ],
      upcomingAppointment: upcomingAt
        ? {
            id: idSet.booking,
            service: person.service,
            staff: 'الصالون',
            scheduledFor: iso(upcomingAt),
            status: 'confirmed',
          }
        : undefined,
      totalVisits: person.visits,
      totalMoneySpent: person.price * person.visits,
      averageTicket: person.price,
      createdAt: iso(daysAgoAt(180, 10)),
      userId: idSet.user,
      avatarColorIndex: person.colorIndex,
      isBlocked: false,
    };
  }).sort((a, b) => a.name.localeCompare(b.name, 'ar'));
}

export function mergeShowcaseClients(clients: ClientProfile[]): ClientProfile[] {
  const demo = getShowcaseClients().filter((fake) => {
    return !clients.some(
      (real) =>
        isRealRow(real.id) &&
        (samePersonName(fake.name, real.name) || samePersonPhone(fake.phone, real.phone))
    );
  });
  return mergeById(clients, demo).sort((a, b) =>
    (a.name || '').localeCompare(b.name || '', 'ar')
  );
}

export function getShowcaseClientById(clientId: string): ClientProfile | null {
  return getShowcaseClients().find((client) => client.id === clientId) ?? null;
}

export function getShowcaseChats(stylistId?: string | null): Record<string, unknown>[] {
  if (!SHOWCASE_SALON_ENABLED) return [];
  const salonId = String(stylistId || 'showcase-salon').trim() || 'showcase-salon';
  return PEOPLE.map((person) => {
    const idSet = ids(person);
    const lastMessageAt = new Date(Date.now() - person.minutesAgo * 60 * 1000);
    return {
      id: idSet.chat,
      stylistId: salonId,
      userId: idSet.user,
      clientName: person.name,
      clientAvatarColorIndex: person.colorIndex,
      lastMessageText: person.lastMessage,
      lastMessageType: 'text',
      lastMessageAt,
      unreadForAdmin: person.unread,
      hiddenForAdmin: false,
      phone: person.phone,
    };
  }).sort((a, b) => {
    const aMs = a.lastMessageAt instanceof Date ? a.lastMessageAt.getTime() : 0;
    const bMs = b.lastMessageAt instanceof Date ? b.lastMessageAt.getTime() : 0;
    return bMs - aMs;
  });
}

export function mergeShowcaseChats(
  rows: Record<string, unknown>[],
  stylistId?: string | null
): Record<string, unknown>[] {
  const demo = getShowcaseChats(stylistId).filter((fake) => {
    return !rows.some((real) => {
      if (!isRealRow(String(real.id || ''))) return false;
      return (
        samePersonName(String(fake.clientName || ''), String(real.clientName || real.name || '')) ||
        samePersonPhone(String(fake.phone || ''), String(real.phone || real.clientPhone || ''))
      );
    });
  });
  return mergeById(rows as Array<Record<string, unknown> & { id: string }>, demo);
}

function saleItem(person: ShowcasePerson, bookingId: string): SaleItem {
  return {
    id: `${bookingId}-item`,
    type: 'service',
    name: person.service,
    unitPrice: person.price,
    total: person.price,
    pricingType: 'fixed',
    needsFinalPrice: false,
    finalPrice: person.price,
    finalPriceStatus: OrderItemFinalPriceStatus.FINALIZED,
    finalPriceUpdatedAt: null,
    finalPriceUpdatedBy: null,
    bookingId,
  };
}

export function getShowcaseSales(): Sale[] {
  if (!SHOWCASE_SALON_ENABLED) return [];
  const todaySales = PEOPLE.filter(
    (person) => person.status === 'completed' || person.status === 'in_progress'
  ).map((person) => {
    const idSet = ids(person);
    const at = todayAt(person.startHour, person.startMin);
    return {
      id: idSet.sale,
      clientId: idSet.client,
      clientName: person.name,
      clientAvatarColorIndex: person.colorIndex,
      bookingId: idSet.booking,
      items: [saleItem(person, idSet.booking)],
      subtotal: person.price,
      total: person.price,
      outstandingTotal: 0,
      paidAmount: person.price,
      paymentMethod: 'card' as const,
      status: 'paid' as const,
      createdAt: iso(at),
      date: ymd(at),
      time: at.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }),
      orderPriceRollupStatus: 'all_items_finalized' as const,
      orderPaymentStatus: 'paid',
    };
  });

  const weekFill = PEOPLE.slice(0, 6).map((person, index) => {
    const idSet = ids(person);
    const at = daysAgoAt(index + 1, 14, 30);
    const price = person.price;
    return {
      id: `${idSet.sale}-week`,
      clientId: idSet.client,
      clientName: person.name,
      clientAvatarColorIndex: person.colorIndex,
      bookingId: `${idSet.booking}-week`,
      items: [saleItem(person, `${idSet.booking}-week`)],
      subtotal: price,
      total: price,
      outstandingTotal: 0,
      paidAmount: price,
      paymentMethod: 'card' as const,
      status: 'paid' as const,
      createdAt: iso(at),
      date: ymd(at),
      time: '14:30',
      orderPriceRollupStatus: 'all_items_finalized' as const,
      orderPaymentStatus: 'paid',
    };
  });

  return [...todaySales, ...weekFill];
}

export function mergeShowcaseSales(
  sales: Sale[],
  filterStart?: Date | null,
  filterEnd?: Date | null
): Sale[] {
  if (!SHOWCASE_SALON_ENABLED) return sales;
  const demo = getShowcaseSales().filter((sale) => {
    if (!filterStart || !filterEnd) return true;
    const t = new Date(`${sale.date}T12:00:00`).getTime();
    return t >= filterStart.getTime() && t <= filterEnd.getTime();
  });
  return mergeById(sales, demo);
}
