export type ID = string;

export type ContactChannel = "phone" | "whatsapp" | "email";

export type LifecycleStage = "new" | "active" | "at_risk" | "dormant";

export type LoyaltyTag = "vip" | "loyal";

export type ClientTag = LifecycleStage | LoyaltyTag;

export type ClientNote = {
  id: ID;
  author: string;
  content: string;
  createdAt: string;
};

export type ClientVisit = {
  id: ID;
  service: string;
  staff: string;
  date: string;
  total: number;
};

export type ClientAppointment = {
  id: ID;
  service: string;
  staff: string;
  scheduledFor: string;
  status: "confirmed" | "pending" | "cancelled";
};

export type ClientProfile = {
  id: ID;
  name: string;
  phone: string;
  email?: string | null;
  city?: string | null;
  district?: string | null;
  tags: ClientTag[];
  lifecycleStage?: LifecycleStage | null;
  notes: ClientNote[];
  allergies?: string[];
  preferences?: string[];
  lastVisit?: ClientVisit | null;
  visitHistory: ClientVisit[];
  upcomingAppointment?: ClientAppointment | null;
  loyaltyPoints?: number;
  totalVisits: number;
  totalMoneySpent?: number; // Total amount spent by client
  averageTicket?: number | null;
  createdAt: string;
  birthDate?: string | null;
  employeeId?: string | null; // Link to expert/employee who owns this client
  isBlocked?: boolean; // Whether this client is blocked from booking
  blockedBy?: string | null; // ID of the employee/admin who blocked this client
  blockedAt?: string | null; // Timestamp when client was blocked
  avatarColorIndex?: number | null;
  avatarUrl?: string | null;
  userId?: string | null;
};

export type ClientListQuery = {
  query?: string;
  tag?: ClientTag | "all";
};
