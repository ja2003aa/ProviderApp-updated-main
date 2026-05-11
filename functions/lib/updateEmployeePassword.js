"use strict";
/**
 * Cloud Function: updateEmployeePassword
 *
 * Updates an employee's password without requiring reauthentication.
 * This is used for first-time password changes after login.
 *
 * IMPORTANT: This runs on the backend to avoid reauthentication issues.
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
exports.updateEmployeePassword = void 0;
const functions = __importStar(require("firebase-functions/v1"));
const admin = __importStar(require("firebase-admin"));
/**
 * Cloud Function to update an employee's password
 *
 * Request data:
 * - newPassword: string (new password to set)
 *
 * Returns:
 * - success: boolean
 */
exports.updateEmployeePassword = functions.https.onCall(async (data, context) => {
    // Step 1: Verify user is authenticated
    if (!context.auth) {
        throw new functions.https.HttpsError('unauthenticated', 'User must be authenticated to update password');
    }
    const { newPassword } = data;
    // Step 2: Validate required input fields
    if (!newPassword || typeof newPassword !== 'string' || newPassword.length < 6) {
        throw new functions.https.HttpsError('invalid-argument', 'Password must be at least 6 characters long');
    }
    try {
        const userId = context.auth.uid;
        // Step 3: Update password using Admin SDK (no reauthentication needed)
        await admin.auth().updateUser(userId, {
            password: newPassword,
        });
        // Step 4: Update mustChangePassword flag in Firestore
        await admin.firestore().doc(`users/${userId}`).update({
            mustChangePassword: false,
        });
        // Step 5: Log audit event
        await admin.firestore().collection('audit_logs').add({
            action: 'password_changed',
            userId: userId,
            timestamp: admin.firestore.FieldValue.serverTimestamp(),
        });
        console.log(`Password updated successfully for user ${userId}`);
        return {
            success: true,
        };
    }
    catch (error) {
        console.error('Error updating password:', error);
        // Handle specific Firebase Auth errors
        if (error.code === 'auth/weak-password') {
            throw new functions.https.HttpsError('invalid-argument', 'Password is too weak');
        }
        // Generic error
        throw new functions.https.HttpsError('internal', 'Failed to update password', error.message);
    }
});
//# sourceMappingURL=updateEmployeePassword.js.map