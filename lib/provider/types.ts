export type ID = string;

export type ServiceWithDuration = {
  id: string; // "makeup", "hair", "nails", "other"
  name: string; // "مكياج", "شعر", "أظافر", "أخرى"
  durationMinutes: number; // Duration in minutes (e.g., 60, 90, 120)
  /** Service group/category — matches stylist.team[].serviceTags when configured in profile */
  group?: string | null;
};

export type ProviderProfile = {
  id: ID;
  name: string;
  phone: string;
  email?: string | null;
  city?: string | null;
  district?: string | null;
  /**
   * Firestore stylist schema uses `area` (string) instead of `district`.
   * We'll keep `district` for backward compatibility, but prefer `area`.
   */
  area?: string | null;
  /**
   * Matches Firestore stylist schema `serviceType`
   * - "both" | "location" | "home"
   */
  serviceType?: "both" | "location" | "home" | null;
  /**
   * Delivery fee per kilometer (ratePerKm in Firestore)
   * Only relevant when serviceType is "home" or "both"
   */
  deliveryFee?: number | null;
  /**
   * Minimum clients required per home-service booking (not applied at studio/location).
   * Firestore: homeServiceMinClients on stylists/{id}. Default 1 when unset.
   */
  homeServiceMinClients?: number | null;
  /**
   * Minimum clients required per travel booking (outside local home-service radius).
   * Firestore: travelMinClients on stylists/{id}. Default 1 when unset.
   */
  travelMinClients?: number | null;
  /**
   * Finance settings
   * prepaymentOnly: If true, requires full prepayment (saved as prepaymentOnly in Firestore)
   * depositPercent: Used when depositMode is "percent" (0-100)
   * depositMode: how عربون is calculated when not full prepayment
   */
  prepaymentOnly?: boolean | null;
  /** How deposit is computed: % of order, one flat SAR for the whole order, or SAR per service line */
  depositMode?: "percent" | "fixed_order" | "per_service" | null;
  depositPercent?: number | null;
  /** When depositMode is fixed_order: total deposit in SAR regardless of cart size */
  depositFixedAmount?: number | null;
  /** When depositMode is per_service: deposit in SAR per service line */
  depositPerServiceAmount?: number | null;
  /**
   * Maximum booking period settings
   * maxBookingPeriodType: "months" | "custom" - نوع الفترة (شهور أو تاريخ مخصص)
   * maxBookingMonths: عدد الأشهر (إذا كان النوع "months")
   * maxBookingDate: تاريخ محدد (إذا كان النوع "custom")
   */
  maxBookingPeriodType?: "months" | "custom" | null;
  maxBookingMonths?: number | null; // 1, 2, 3, etc.
  maxBookingDate?: string | null; // ISO date string (YYYY-MM-DD)
  /**
   * Minimum advance notice before clients can book
   * minBookingNoticeType: "hours" (rolling) | "days" (calendar days)
   * minBookingNoticeValue: e.g. 2 hours or 1 day
   */
  minBookingNoticeType?: "hours" | "days" | null;
  minBookingNoticeValue?: number | null;
  /**
   * Precise studio coordinates — stored in stylists/{id}/private/location (not public).
   * Loaded by stylistFirebaseService for the provider app.
   */
  coords?: {
    latitude: number;
    longitude: number;
  } | null;
  address?: string | null;
  bio?: string | null;
  profileImage?: string | null; // Legacy field, use logo and image instead
  logo?: string | null; // Logo URL from Firebase Storage
  image?: string | null; // Profile image URL from Firebase Storage
  services?: string[]; // ["makeup", "hair", "nails", etc.] - deprecated, use servicesWithDuration instead
  servicesWithDuration?: ServiceWithDuration[]; // Services with their durations
  /**
   * Buffer time between appointments in minutes
   * Allows the provider to travel between locations
   */
  bufferTimeMinutes?: number | null;
  specialties?: string[]; // ["bridal", "evening", etc.]
  experienceYears?: number | null;
  certifications?: string[];
  portfolioImages?: Array<string | import('../portfolio/portfolioImage').PortfolioImageEntry>;
  workingHours?: {
    [key: string]: { start: string; end: string; available: boolean }; // "monday": { start: "09:00", end: "18:00", available: true }
  };
  priceRange?: {
    min?: number | null;
    max?: number | null;
  };
  socialMedia?: {
    instagram?: string | null;
    tiktok?: string | null;
    snapchat?: string | null;
  };
  /**
   * Contact information (saved as contact map in Firestore)
   * instagramUrl: Full Instagram URL
   * tiktokUrl: Full TikTok URL
   * whatsappNumber: WhatsApp phone number (legacy)
   */
  contact?: {
    instagramUrl?: string | null;
    tiktokUrl?: string | null;
    snapchatUrl?: string | null;
    whatsappNumber?: string | null;
  };
  /**
   * Team members array (saved as team array in Firestore)
   * Each team member has: id, name, role, photo (optional), scheduleTemplate, serviceTags
   */
  team?: Array<{
    id: string;
    name: string;
    role: string; // Job role (e.g., "stylist", "makeup artist")
    employeeRole?: "admin" | "employee"; // Admin or regular employee
    photo?: string | null;
    scheduleTemplate?: {
      [day: string]: { start: string; end: string };
    };
    serviceTags?: string[];
    offPeriods?: Array<
      | { date: string } // Single date off (e.g., "2025-12-25")
      | { startDate: string; endDate: string } // Date range off (e.g., "2025-12-25" to "2025-12-30")
    >;
    inviteCredentials?: {
      username: string;
      password: string;
      inviteLink?: string;
    };
  }>;
  /**
   * Whether the provider is a freelancer (individual) or a business/salon
   * Freelancers must have at least 1 team member (themselves)
   */
  isFreelancer?: boolean | null;
  bankAccount?: {
    bankName?: string | null;
    accountNumber?: string | null;
    iban?: string | null;
  };
  completionPercentage: number; // 0-100
  createdAt: string;
  updatedAt: string;
};

export type ProfileCompletionField =
  | "name"
  | "phone"
  | "email"
  | "city"
  | "district"
  | "address"
  | "bio"
  | "profileImage"
  | "services"
  | "specialties"
  | "experienceYears"
  | "certifications"
  | "portfolioImages"
  | "workingHours"
  | "priceRange"
  | "socialMedia"
  | "bankAccount";


