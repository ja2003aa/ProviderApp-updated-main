"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.usePermissions = usePermissions;
const react_1 = require("react");
const AuthContext_1 = require("../context/AuthContext");
function usePermissions() {
    const { user } = (0, AuthContext_1.useAuth)();
    // Check if user is employee based on employeeRole
    const isEmployee = (0, react_1.useMemo)(() => {
        if (!user)
            return false;
        return user.employeeRole === "employee";
    }, [user]);
    // Check if user is admin (either from employeeRole or role)
    const isAdmin = (0, react_1.useMemo)(() => {
        if (!user)
            return false;
        // Check employeeRole first (for new employee system)
        if (user.employeeRole === "admin")
            return true;
        // Fallback to role (for legacy users)
        return user.role === "admin";
    }, [user]);
    const isExpert = (0, react_1.useMemo)(() => {
        if (!user)
            return false;
        // Employees are treated as experts
        if (isEmployee)
            return true;
        return user.role === "expert";
    }, [user, isEmployee]);
    // Recalculate permissions when user changes
    const permissions = (0, react_1.useMemo)(() => {
        if (!user)
            return [];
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
                "manage_inventory",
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
    const hasPermission = (permission) => {
        if (!user)
            return false;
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
        canManageInventory: isAdmin,
        canAccessAccountManagement: isAdmin,
    };
}
