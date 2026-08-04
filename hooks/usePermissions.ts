import { useMemo } from "react";
import type { Permission } from "../lib/auth/types";
import { useAuth } from "../context/AuthContext";

export function usePermissions() {
  const { user } = useAuth();
  
  // Check if user is employee based on employeeRole
  const isEmployee = useMemo(() => {
    if (!user) return false;
    return user.employeeRole === "employee";
  }, [user]);
  
  // Check if user is admin (either from employeeRole or role)
  const isAdmin = useMemo(() => {
    if (!user) return false;
    // Check employeeRole first (for new employee system)
    if (user.employeeRole === "admin") return true;
    // Fallback to role (for legacy users)
    return user.role === "admin";
  }, [user]);
  
  const isExpert = useMemo(() => {
    if (!user) return false;
    // Employees are treated as experts
    if (isEmployee) return true;
    return user.role === "expert";
  }, [user, isEmployee]);

  /**
   * Calendar «حدث شخصي» for team artists (not salon-owner admin).
   * Requires teamMemberId/employeeId OR explicit employeeRole — not phone-only owner login.
   */
  const canUsePersonalEventCalendar = useMemo(() => {
    if (!user) return false;
    if (user.employeeRole === "employee") return true;
    const salonOwnerAdmin =
      user.employeeRole === "admin" ||
      (user.role === "admin" && !user.teamMemberId && !user.employeeId);
    if (salonOwnerAdmin) return false;
    return !!(user.teamMemberId || user.employeeId);
  }, [user]);
  
  // Recalculate permissions when user changes
  const permissions = useMemo(() => {
    if (!user) return [];
    
    // For employees, return limited permissions
    if (isEmployee) {
      return [
        "edit_own_profile",
        "manage_own_appointments",
        "view_own_sales",
        "view_own_clients",
      ];
    }
    
    // For admins, return all permissions
    if (isAdmin) {
      return [
        "manage_experts",
        "manage_settings",
        "view_all_reports",
        "manage_subscriptions",
        "view_all_sales",
        "view_all_clients",
        "view_all_appointments",
        "edit_own_profile",
      ];
    }
    
    return [
      "edit_own_profile",
      "manage_own_appointments",
      "view_own_sales",
      "view_own_clients",
      "view_all_appointments",
    ];
  }, [user, isAdmin, isEmployee]);
  
  const hasPermission = (permission: Permission): boolean => {
    if (!user) return false;
    return permissions.includes(permission);
  };

  return {
    permissions,
    isAdmin,
    isEmployee,
    isExpert,
    hasPermission,
    // Convenience methods
    canManageAccount: isAdmin,
    canViewAllSales: isAdmin,
    canViewOwnSales: isEmployee || isAdmin,
    canViewAllAppointments: isAdmin,
    canViewOwnAppointments: isEmployee || isAdmin,
    canEditOthersAppointments: isAdmin,
    canManageServices: isAdmin,
    canManageTeam: isAdmin,
    canViewAnalytics: isAdmin,
    canAccessAccountManagement: isAdmin,
    canUsePersonalEventCalendar,
  };
}

