"use strict";
/**
 * Firebase Authentication Service
 */
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.firebaseAuthApi = void 0;
const auth_1 = require("firebase/auth");
const firebase_1 = require("../firebase");
const firestore_1 = require("firebase/firestore");
const firebase_2 = require("../firebase");
const firebase_service_1 = require("../stylist/firebase-service");
const provider_stylist_auth_1 = require("../provider/provider-stylist-auth");
const USERS_COLLECTION = 'users';
/**
 * Get error message from error code
 */
function getErrorMessage(errorCode) {
    if (!errorCode) {
        return 'حدث خطأ غير معروف';
    }
    switch (errorCode) {
        case 'auth/user-not-found':
            return 'المستخدم غير موجود. تحققي من البريد الإلكتروني';
        case 'auth/wrong-password':
            return 'كلمة المرور غير صحيحة';
        case 'auth/invalid-email':
            return 'البريد الإلكتروني غير صحيح';
        case 'auth/user-disabled':
            return 'المستخدم غير مفعل. يرجى التواصل مع المدير';
        case 'auth/too-many-requests':
            return 'محاولات كثيرة. الرجاء المحاولة لاحقاً';
        case 'auth/network-request-failed':
            return 'خطأ في الاتصال. تحققي من اتصالك بالإنترنت';
        case 'auth/invalid-credential':
            return 'البريد الإلكتروني أو كلمة المرور غير صحيحة';
        case 'auth/email-already-in-use':
            return 'البريد الإلكتروني مستخدم بالفعل';
        case 'auth/weak-password':
            return 'كلمة المرور ضعيفة جداً';
        case 'auth/operation-not-allowed':
            return 'هذه العملية غير مسموحة';
        case 'auth/requires-recent-login':
            return 'يجب تسجيل الدخول مرة أخرى';
        default:
            return `حدث خطأ أثناء تسجيل الدخول (${errorCode})`;
    }
}
/**
 * Firebase Auth API
 */
exports.firebaseAuthApi = {
    /**
     * Sign in with email and password
     */
    async signIn(email, password) {
        try {
            const userCredential = await (0, auth_1.signInWithEmailAndPassword)(firebase_1.auth, email, password);
            return userCredential.user;
        }
        catch (error) {
            console.error('Sign in error:', error);
            // Preserve the original error with code and message
            const errorMessage = getErrorMessage(error.code);
            const enhancedError = new Error(errorMessage);
            enhancedError.code = error.code;
            enhancedError.originalError = error;
            throw enhancedError;
        }
    },
    /**
     * Sign out
     */
    async signOut() {
        try {
            await (0, auth_1.signOut)(firebase_1.auth);
        }
        catch (error) {
            console.error('Sign out error:', error);
            throw error;
        }
    },
    /**
     * Get current Firebase Auth user
     */
    getCurrentAuthUser() {
        return firebase_1.auth.currentUser;
    },
    /**
     * Listen to auth state changes
     */
    onAuthStateChanged(callback) {
        return (0, auth_1.onAuthStateChanged)(firebase_1.auth, callback);
    },
    /**
     * Get user data from Firestore users collection
     */
    async getUserData(userId) {
        try {
            const userRef = (0, firestore_1.doc)(firebase_2.db, USERS_COLLECTION, userId);
            const userSnap = await (0, firestore_1.getDoc)(userRef);
            if (!userSnap.exists()) {
                const authUser = this.getCurrentAuthUser();
                if (!authUser) {
                    throw new Error('ACCOUNT_DISABLED');
                }
                const resolvedStylist = await (0, provider_stylist_auth_1.findStylistForProviderAuth)(userId, authUser.phoneNumber || null);
                if (resolvedStylist) {
                    await (0, provider_stylist_auth_1.ensureProviderUserBridge)(userId, resolvedStylist, authUser.phoneNumber || null);
                    return {
                        id: userId,
                        name: resolvedStylist.ownerName || resolvedStylist.name || '',
                        email: resolvedStylist.email || authUser.email || '',
                        phone: authUser.phoneNumber || resolvedStylist.phone || '',
                        role: 'admin',
                        employeeRole: undefined,
                        teamMemberId: undefined,
                        stylistId: resolvedStylist.stylistId,
                        employeeId: undefined,
                        mustChangePassword: false,
                        isActive: true,
                        createdAt: new Date().toISOString(),
                        accountStatus: resolvedStylist.accountStatus,
                    };
                }
                // Phone sign-in without a linked stylist (or mid-registration before stylist exists)
                if (authUser.phoneNumber) {
                    return null;
                }
                // Legacy email/password admin with no users doc
                if (authUser.email) {
                    console.warn(`User ${userId} authenticated but user document missing - treating as legacy admin`);
                    return {
                        id: userId,
                        name: authUser.email?.split('@')[0] || 'Admin',
                        email: authUser.email || '',
                        phone: '',
                        role: 'admin',
                        employeeRole: undefined,
                        teamMemberId: undefined,
                        stylistId: undefined,
                        employeeId: undefined,
                        isActive: true,
                        createdAt: new Date().toISOString(),
                    };
                }
                return null;
            }
            const data = userSnap.data();
            // Check if account is disabled
            if (data.isActive === false) {
                throw new Error('ACCOUNT_DISABLED');
            }
            // Determine role based on employeeRole
            let role = data.role || 'expert';
            if (data.employeeRole === 'admin') {
                role = 'admin';
            }
            else if (data.employeeRole === 'employee') {
                role = 'expert'; // Employees are treated as experts in the app
            }
            // For employees, fetch the actual name from team member data
            let employeeName = data.name || '';
            if (data.employeeRole === 'employee' && data.stylistId && data.teamMemberId) {
                try {
                    const teamMemberData = await firebase_service_1.stylistFirebaseService.getEmployeeTeamMemberData(data.stylistId, data.teamMemberId);
                    if (teamMemberData?.name) {
                        employeeName = teamMemberData.name;
                    }
                    else {
                        console.warn(`Team member ${data.teamMemberId} not found in stylist ${data.stylistId}`);
                        // Fall back to name from users document
                    }
                }
                catch (error) {
                    console.warn('Could not fetch team member data for employee name:', error);
                    // Fall back to name from users document - don't throw error
                    // This allows employees to log in even if team member data is missing
                }
            }
            // Check if mustChangePassword field exists, default to true for employees if missing
            let mustChangePassword = data.mustChangePassword === true;
            // If field is missing/null and user is an employee, set it to true (for backward compatibility)
            // This handles employees created before mustChangePassword was added
            if ((data.mustChangePassword === undefined || data.mustChangePassword === null) && data.employeeRole === 'employee') {
                console.log('⚠️ mustChangePassword field missing/null for employee - setting to true');
                console.log('⚠️ Employee details:', {
                    userId,
                    email: data.email,
                    employeeRole: data.employeeRole,
                    mustChangePasswordValue: data.mustChangePassword,
                });
                mustChangePassword = true;
                // Update Firestore to add the missing field
                try {
                    const userRef = (0, firestore_1.doc)(firebase_2.db, USERS_COLLECTION, userId);
                    await (0, firestore_1.updateDoc)(userRef, {
                        mustChangePassword: true,
                    });
                    console.log('✅ Updated Firestore with mustChangePassword: true');
                }
                catch (updateError) {
                    console.error('❌ Failed to update mustChangePassword in Firestore:', updateError);
                }
            }
            console.log('📋 User data loaded:', {
                userId,
                email: data.email,
                employeeRole: data.employeeRole,
                mustChangePassword: data.mustChangePassword,
                mustChangePasswordType: typeof data.mustChangePassword,
                mustChangePasswordValue: mustChangePassword,
            });
            return {
                id: userId,
                name: employeeName || data.name || '',
                email: data.email || '',
                phone: data.phone || '',
                role: role,
                employeeRole: data.employeeRole || undefined, // NEW
                teamMemberId: data.teamMemberId || undefined, // NEW
                stylistId: data.stylistId || undefined, // NEW
                employeeId: data.employeeId || undefined,
                mustChangePassword: mustChangePassword, // NEW - explicitly check for true
                isActive: data.isActive !== false,
                createdAt: data.createdAt || new Date().toISOString(),
                accountStatus: data.accountStatus,
            };
        }
        catch (error) {
            console.error('Error getting user data:', error);
            // Re-throw ACCOUNT_DISABLED error to be handled by AuthContext
            if (error.message === 'ACCOUNT_DISABLED') {
                throw error;
            }
            // For other errors, throw a more descriptive error
            throw new Error(error.message || 'حدث خطأ أثناء تحميل بيانات المستخدم');
        }
    },
    /**
     * Update user password (for first-time password change after login)
     * Since user just logged in, we can update password directly without reauthentication
     */
    async updateUserPassword(newPassword) {
        try {
            const user = firebase_1.auth.currentUser;
            if (!user) {
                throw new Error('المستخدم غير مسجل دخول');
            }
            // Use Cloud Function to update password (no reauthentication needed)
            const { functions, httpsCallable } = await Promise.resolve().then(() => __importStar(require('../firebase')));
            const updatePasswordFunction = httpsCallable(functions, 'updateEmployeePassword');
            const result = await updatePasswordFunction({ newPassword });
            if (result.data && result.data.success) {
                console.log('Password updated successfully via Cloud Function');
            }
            else {
                throw new Error('فشل تحديث كلمة المرور');
            }
        }
        catch (error) {
            console.error('Error updating password:', error);
            console.error('Error type:', typeof error);
            console.error('Error keys:', error ? Object.keys(error) : 'error is null/undefined');
            console.error('Error.code:', error?.code);
            console.error('Error.message:', error?.message);
            console.error('Error.originalError:', error?.originalError);
            // Handle Cloud Function errors first
            if (error?.code === 'functions/permission-denied') {
                throw new Error('ليس لديك صلاحية لتغيير كلمة المرور');
            }
            else if (error?.code === 'functions/invalid-argument') {
                throw new Error(error?.message || 'كلمة المرور غير صالحة');
            }
            else if (error?.code === 'functions/unauthenticated') {
                throw new Error('يجب تسجيل الدخول لتغيير كلمة المرور');
            }
            else if (error?.code === 'functions/not-found') {
                throw new Error('دالة تغيير كلمة المرور غير موجودة. يرجى التأكد من نشر Cloud Functions.');
            }
            else if (error?.code === 'functions/internal') {
                throw new Error(error?.message || 'حدث خطأ داخلي في السيرفر');
            }
            // Fallback: Create a safe error message
            let errorCode = 'unknown';
            let errorMessage = 'حدث خطأ أثناء تغيير كلمة المرور';
            // Try to extract error code
            if (error?.code) {
                errorCode = String(error.code);
            }
            else if (error?.originalError?.code) {
                errorCode = String(error.originalError.code);
            }
            // Try to extract error message
            if (error?.message) {
                errorMessage = String(error.message);
            }
            else if (error?.originalError?.message) {
                errorMessage = String(error.originalError.message);
            }
            else {
                // Use getErrorMessage if we have a code
                const msg = getErrorMessage(errorCode);
                if (msg && msg !== `حدث خطأ أثناء تسجيل الدخول (${errorCode})`) {
                    errorMessage = msg;
                }
            }
            // Ensure we always have a valid string
            const finalMessage = String(errorMessage || 'حدث خطأ أثناء تغيير كلمة المرور');
            // Create and throw the error
            const enhancedError = new Error(finalMessage);
            enhancedError.code = errorCode;
            enhancedError.originalError = error;
            throw enhancedError;
        }
    },
    /**
     * Get error message from error code
     */
    getErrorMessage(errorCode) {
        return getErrorMessage(errorCode);
    },
};
