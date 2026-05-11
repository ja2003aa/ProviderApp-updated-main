export type UserRole = "admin" | "expert";

export type Permission =
  | "manage_experts"
  | "manage_settings"
  | "view_all_reports"
  | "manage_inventory"
  | "manage_subscriptions"
  | "view_all_sales"
  | "view_all_clients"
  | "view_all_appointments"
  | "edit_own_profile"
  | "manage_own_appointments"
  | "view_own_sales"
  | "view_own_clients";

export type User = {
  id: string;
  name: string;
  email?: string;
  phone?: string;
  role: UserRole;
  employeeRole?: "admin" | "employee"; // NEW - for employee authentication
  teamMemberId?: string; // NEW - links to team member in stylist document
  stylistId?: string; // NEW - links to parent stylist/business
  employeeId?: string; // For experts, link to their employee profile
  isActive: boolean;
  mustChangePassword?: boolean; // Force password change on first login
  createdAt: string;
  /** Stylist `accountStatus` when signed in via phone + stylist resolution */
  accountStatus?: string;
};

export type RolePermissions = {
  [key in UserRole]: Permission[];
};

