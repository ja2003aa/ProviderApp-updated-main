"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.authApi = void 0;
// Define permissions for each role
const rolePermissions = {
    admin: [
        "manage_experts",
        "manage_settings",
        "view_all_reports",
        "manage_inventory",
        "manage_subscriptions",
        "view_all_sales",
        "view_all_clients",
        "view_all_appointments",
        "edit_own_profile",
    ],
    expert: [
        "edit_own_profile",
        "manage_own_appointments",
        "view_own_sales",
        "view_own_clients",
        "view_all_appointments", // Can view but not edit others' appointments
    ],
};
// Mock users
const users = [
    {
        id: "admin_1",
        name: "مديرة النظام",
        email: "admin@zaina.com",
        phone: "0501234567",
        role: "admin",
        isActive: true,
        createdAt: new Date().toISOString(),
    },
    {
        id: "expert_1",
        name: "فاطمة أحمد",
        email: "fatima@zaina.com",
        phone: "0501111111",
        role: "expert",
        employeeId: "1", // Links to employee ID in calendar
        isActive: true,
        createdAt: new Date().toISOString(),
    },
    {
        id: "expert_2",
        name: "مريم علي",
        email: "mariam@zaina.com",
        phone: "0502222222",
        role: "expert",
        employeeId: "2",
        isActive: true,
        createdAt: new Date().toISOString(),
    },
    {
        id: "expert_3",
        name: "نورا محمد",
        email: "nora@zaina.com",
        phone: "0503333333",
        role: "expert",
        employeeId: "3",
        isActive: true,
        createdAt: new Date().toISOString(),
    },
    {
        id: "expert_4",
        name: "سارة خالد",
        email: "sara@zaina.com",
        phone: "0504444444",
        role: "expert",
        employeeId: "4",
        isActive: true,
        createdAt: new Date().toISOString(),
    },
];
// Current logged-in user (default to admin for testing)
let currentUser = users[0]; // Admin by default
exports.authApi = {
    // Get current user
    getCurrentUser() {
        return currentUser;
    },
    // Set current user (for switching accounts)
    setCurrentUser(userId) {
        const user = users.find((u) => u.id === userId);
        if (!user) {
            throw new Error("User not found");
        }
        if (!user.isActive) {
            throw new Error("User is not active");
        }
        currentUser = user;
        return currentUser;
    },
    // Get all users (admin only)
    getAllUsers() {
        return users;
    },
    // Get all experts
    getExperts() {
        return users.filter((u) => u.role === "expert");
    },
    // Check if user has permission
    hasPermission(permission) {
        const userPermissions = rolePermissions[currentUser.role] || [];
        return userPermissions.includes(permission);
    },
    // Get user permissions
    getUserPermissions() {
        return rolePermissions[currentUser.role] || [];
    },
    // Check if user is admin
    isAdmin() {
        return currentUser.role === "admin";
    },
    // Check if user is expert
    isExpert() {
        return currentUser.role === "expert";
    },
    // Add new expert (admin only)
    addExpert(user) {
        if (!this.isAdmin()) {
            throw new Error("Only admin can add experts");
        }
        const newUser = {
            ...user,
            id: `expert_${Date.now()}`,
            createdAt: new Date().toISOString(),
        };
        users.push(newUser);
        return newUser;
    },
    // Update expert (admin only)
    updateExpert(userId, updates) {
        if (!this.isAdmin()) {
            throw new Error("Only admin can update experts");
        }
        const index = users.findIndex((u) => u.id === userId);
        if (index === -1) {
            throw new Error("User not found");
        }
        users[index] = { ...users[index], ...updates };
        return users[index];
    },
    // Delete expert (admin only)
    deleteExpert(userId) {
        if (!this.isAdmin()) {
            throw new Error("Only admin can delete experts");
        }
        if (currentUser.id === userId) {
            throw new Error("Cannot delete current user");
        }
        const index = users.findIndex((u) => u.id === userId);
        if (index === -1) {
            throw new Error("User not found");
        }
        users.splice(index, 1);
    },
};
