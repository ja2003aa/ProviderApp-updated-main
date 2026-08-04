/**
 * Stylist Schema Types - matches Firestore stylists collection structure
 * Based on STYLIST_SCHEMA.md
 */

export interface StylistCoords {
  latitude: number;
  longitude: number;
}

export interface StylistContact {
  whatsappNumber?: string;
  instagramUrl?: string;
  tiktokUrl?: string;
  snapchatUrl?: string;
}

export interface StylistSocialMedia {
  instagram?: string | null;
  tiktok?: string | null;
  snapchat?: string | null;
}

export interface StylistScheduleDay {
  available: boolean;
  startTime: string; // "09:00 AM"
  endTime: string; // "06:00 PM"
  breakStart?: string | null; // "01:00 PM"
  breakEnd?: string | null; // "02:00 PM"
}

export interface StylistScheduleTemplate {
  sunday?: StylistScheduleDay;
  monday?: StylistScheduleDay;
  tuesday?: StylistScheduleDay;
  wednesday?: StylistScheduleDay;
  thursday?: StylistScheduleDay;
  friday?: StylistScheduleDay;
  saturday?: StylistScheduleDay;
}

export interface StylistWorkingHour {
  dayKey: number; // 0=Sunday, 1=Monday, ..., 6=Saturday
  label: string; // Arabic day name
  open: string; // "9:00 ص"
  close: string; // "9:00 م"
}

export interface StylistTeamMember {
  id: string;
  name: string;
  role: string; // Job role (e.g., "stylist", "makeup artist")
  employeeRole?: "admin" | "employee"; // Admin or regular employee
  firebaseUid?: string; // Link to Firebase Auth UID (for employee accounts)
  rating?: number;
  photo?: string;
  serviceTags?: string[];
  scheduleTemplate?: {
    [day: string]: { start: string; end: string };
  };
  offPeriods?: Array<
    | { date: string } // Single date off (e.g., "2025-12-25")
    | { startDate: string; endDate: string } // Date range off (e.g., "2025-12-25" to "2025-12-30")
  >;
  inviteCredentials?: {
    username: string;
    password: string;
    inviteLink?: string;
  };
}

/**
 * Main Stylist Document Type
 */
export interface StylistDocument {
  // Required fields
  id: string;
  name: string;
  area?: string;
  city: string;
  category?: string; // "شعر", "مكياج", "أظافر", etc.
  image?: string; // Main salon image URL (first gallery image for legacy clients)
  logo?: string; // Logo image URL
  portfolioImages?: string[]; // Gallery images (up to 5)
  coords?: StylistCoords;
  serviceType?: "both" | "location" | "home"; // saved in Firestore as "both" | "location" | "home"
  
  // Optional fields
  rating?: number;
  reviews?: number;
  ratePerKm?: number; // Delivery fee per kilometer (saved as ratePerKm in Firestore)
  /** Minimum clients per home-service booking; studio visits unaffected */
  homeServiceMinClients?: number;
  prepaymentOnly?: boolean; // If true, requires full prepayment (saved as prepaymentOnly in Firestore)
  /** percent | fixed_order (SAR once per order) | per_service (SAR × number of services) */
  depositMode?: "percent" | "fixed_order" | "per_service";
  depositPercent?: number; // 0-100 when depositMode is percent
  depositFixedAmount?: number; // SAR total for whole order when depositMode is fixed_order
  depositPerServiceAmount?: number; // SAR per line when depositMode is per_service
  bufferTimeMinutes?: number; // Buffer time between appointments in minutes (for travel between locations)
  maxBookingPeriodType?: "months" | "custom" | null;
  maxBookingMonths?: number | null;
  maxBookingDate?: string | null; // YYYY-MM-DD
  minBookingNoticeType?: "hours" | "days" | null;
  minBookingNoticeValue?: number | null;
  bookingAdvanceMonths?: number;
  scheduleTemplate?: StylistScheduleTemplate;
  workingHours?: StylistWorkingHour[];
  team?: StylistTeamMember[];
  contact?: StylistContact;
  /** Denormalized social links for client apps (mirrors contact.*Url fields) */
  socialMedia?: StylistSocialMedia;
  isFreelancer?: boolean; // Whether the stylist is a freelancer (individual) or a business/salon
  
  /** Firebase Phone Auth uid for dev linking when doc id ≠ phone uid */
  linkedPhoneUid?: string;
  /** Match authenticated E.164 number to an existing stylist (dev fallback) */
  authPhoneNumber?: string;
  ownerUid?: string;
  ownerName?: string;
  businessType?: string;
  accountStatus?: string;
  isLive?: boolean;
  legal?: Record<string, unknown>;
  billing?: Record<string, unknown>;

  // Auth mapping fields
  userId?: string;
  authUserId?: string;
  
  // Additional fields that might be needed
  email?: string;
  phone?: string;
  bio?: string;
}

