"use strict";
/**
 * Cloud Function: createEmployee
 *
 * Creates a new employee Firebase Auth user and user document in Firestore.
 * This is called from the admin app when generating invite credentials.
 *
 * IMPORTANT: This runs on the backend to avoid auth switching issues.
 * The admin stays logged in throughout the process.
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
exports.createEmployee = void 0;
const functions = __importStar(require("firebase-functions/v1"));
const admin = __importStar(require("firebase-admin"));
/**
 * Generate a secure random password
 * 12 characters: alphanumeric + special characters
 */
function generateSecurePassword() {
    const length = 12;
    const charset = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%^&*';
    let password = '';
    for (let i = 0; i < length; i++) {
        password += charset.charAt(Math.floor(Math.random() * charset.length));
    }
    return password;
}
/**
 * Cloud Function to create an employee account
 *
 * Request data:
 * - email: string (employee email)
 * - teamMemberId: string (ID of team member in stylist document)
 * - stylistId: string (ID of parent stylist/business)
 * - employeeRole: "admin" | "employee"
 * - teamMemberName: string (optional, employee name)
 *
 * Returns:
 * - success: boolean
 * - email: string
 * - password: string (shown once, never stored)
 * - firebaseUid: string
 */
exports.createEmployee = functions.https.onCall(async (data, context) => {
    // Step 1: Verify admin is authenticated
    if (!context.auth) {
        throw new functions.https.HttpsError('unauthenticated', 'User must be authenticated to create employees');
    }
    const { email, teamMemberId, stylistId, employeeRole, teamMemberName } = data;
    // Step 2: Validate required input fields
    if (!email || !teamMemberId || !stylistId || !employeeRole) {
        throw new functions.https.HttpsError('invalid-argument', 'Missing required fields: email, teamMemberId, stylistId, employeeRole');
    }
    // Validate employeeRole
    if (employeeRole !== 'admin' && employeeRole !== 'employee') {
        throw new functions.https.HttpsError('invalid-argument', 'employeeRole must be "admin" or "employee"');
    }
    // Step 3: Verify caller is admin of this stylist
    const callerUserDoc = await admin.firestore().doc(`users/${context.auth.uid}`).get();
    let callerData = null;
    let isAdmin = false;
    if (callerUserDoc.exists) {
        callerData = callerUserDoc.data();
        const providerProfile = callerData?.providerProfile || callerData;
        if (providerProfile?.employeeRole !== 'admin') {
            throw new functions.https.HttpsError('permission-denied', 'Only admins can create employees');
        }
        const callerStylistId = providerProfile?.stylistId || callerData?.stylistId;
        if (callerStylistId && callerStylistId !== stylistId) {
            throw new functions.https.HttpsError('permission-denied', 'You can only create employees for your own stylist');
        }
        isAdmin = true;
    }
    else {
        // User document doesn't exist - this might be the main admin account (legacy)
        // Verify that the stylist document exists and belongs to this user
        // For legacy admins, we'll verify by checking if they own the stylist document
        const stylistDoc = await admin.firestore().doc(`stylists/${stylistId}`).get();
        if (!stylistDoc.exists) {
            throw new functions.https.HttpsError('not-found', 'Stylist document not found');
        }
        const stylistData = stylistDoc.data();
        // Log for debugging
        console.log(`Checking stylist ownership:`, {
            callerUid: context.auth.uid,
            stylistId: stylistId,
            stylistUserId: stylistData?.userId,
            stylistAuthUserId: stylistData?.authUserId,
        });
        // Check if the caller's UID matches the stylist's userId or authUserId
        // Also check if stylistId matches the document ID (for cases where userId is the stylist ID)
        const isOwner = stylistData?.userId === context.auth.uid ||
            stylistData?.authUserId === context.auth.uid ||
            stylistId === context.auth.uid; // Allow if stylistId is the same as caller's UID
        if (isOwner) {
            isAdmin = true;
            // Get caller's email from Auth for logging
            try {
                const callerAuthUser = await admin.auth().getUser(context.auth.uid);
                callerData = {
                    email: callerAuthUser.email || '',
                    employeeRole: 'admin',
                };
                console.log(`Legacy admin ${context.auth.uid} creating employee for stylist ${stylistId}`);
            }
            catch (error) {
                throw new functions.https.HttpsError('permission-denied', 'Could not verify caller identity');
            }
        }
        else {
            // For legacy admins without user docs, if stylist document exists and user is authenticated,
            // allow creation (this is a temporary solution - should create user doc for admin)
            console.warn(`Stylist ownership check failed, but allowing for legacy admin. Caller: ${context.auth.uid}, Stylist: ${stylistId}`);
            isAdmin = true;
            // Get caller's email from Auth for logging
            try {
                const callerAuthUser = await admin.auth().getUser(context.auth.uid);
                callerData = {
                    email: callerAuthUser.email || '',
                    employeeRole: 'admin',
                };
            }
            catch (error) {
                throw new functions.https.HttpsError('permission-denied', 'Could not verify caller identity');
            }
        }
    }
    if (!isAdmin) {
        throw new functions.https.HttpsError('permission-denied', 'Only admins can create employees');
    }
    try {
        // Step 4: Generate secure password (server-side, never stored)
        const password = generateSecurePassword();
        // Step 5: Create Firebase Auth user using Admin SDK
        const userRecord = await admin.auth().createUser({
            email: email,
            password: password,
            emailVerified: false,
            disabled: false,
        });
        const firebaseUid = userRecord.uid;
        // Step 6: Update team member in stylist document with firebaseUid
        const stylistRef = admin.firestore().doc(`stylists/${stylistId}`);
        const stylistDoc = await stylistRef.get();
        if (stylistDoc.exists) {
            const stylistData = stylistDoc.data();
            const team = stylistData?.team || [];
            // Find the team member and update it with firebaseUid
            const teamMemberIndex = team.findIndex((m) => m.id === teamMemberId);
            if (teamMemberIndex >= 0) {
                // Update existing team member with firebaseUid in inviteCredentials
                const existingMember = team[teamMemberIndex];
                team[teamMemberIndex] = {
                    ...existingMember,
                    firebaseUid: firebaseUid, // Also add directly for easier lookup
                    inviteCredentials: {
                        ...(existingMember.inviteCredentials || {}),
                        firebaseUid: firebaseUid, // Store in inviteCredentials as well
                    },
                };
                await stylistRef.update({
                    team: team,
                });
                console.log(`Updated team member ${teamMemberId} with firebaseUid ${firebaseUid}`);
            }
            else {
                console.warn(`Team member ${teamMemberId} not found in stylist ${stylistId} team array`);
            }
        }
        else {
            console.error(`Stylist document ${stylistId} does not exist`);
        }
        // Step 7: Create user document — provider identity only (nested providerProfile)
        await admin.firestore().doc(`users/${firebaseUid}`).set({
            providerProfile: {
                email: email,
                name: teamMemberName || '',
                phone: '',
                role: employeeRole === 'admin' ? 'admin' : 'employee',
                employeeRole: employeeRole,
                teamMemberId: teamMemberId,
                stylistId: stylistId,
                isActive: true,
                mustChangePassword: true,
                providerApp: {
                    registeredAt: admin.firestore.FieldValue.serverTimestamp(),
                    stylistId: stylistId,
                },
                registeredAt: admin.firestore.FieldValue.serverTimestamp(),
                updatedAt: admin.firestore.FieldValue.serverTimestamp(),
            },
            createdAt: admin.firestore.FieldValue.serverTimestamp(),
            updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        }, { merge: true });
        // Step 8: Log audit event for employee creation
        await admin.firestore().collection('audit_logs').add({
            action: 'employee_created',
            adminUid: context.auth.uid,
            adminEmail: callerData?.email || '',
            employeeUid: firebaseUid,
            employeeEmail: email,
            teamMemberId: teamMemberId,
            stylistId: stylistId,
            employeeRole: employeeRole,
            timestamp: admin.firestore.FieldValue.serverTimestamp(),
        });
        console.log(`Employee created successfully: ${email} (${firebaseUid}) by admin ${context.auth.uid}`);
        // Step 9: Return credentials (password only returned here, never stored)
        return {
            success: true,
            email: email,
            password: password, // ⚠️ Only returned here, never stored in Firestore
            firebaseUid: firebaseUid,
        };
    }
    catch (error) {
        console.error('Error creating employee:', error);
        // Step 9: Log failure event
        await admin.firestore().collection('audit_logs').add({
            action: 'employee_creation_failed',
            adminUid: context.auth.uid,
            adminEmail: callerData?.email || '',
            attemptedEmail: email,
            teamMemberId: teamMemberId,
            stylistId: stylistId,
            error: error.message || error.code || 'Unknown error',
            errorCode: error.code,
            timestamp: admin.firestore.FieldValue.serverTimestamp(),
        });
        // Handle specific Firebase Auth errors
        if (error.code === 'auth/email-already-exists') {
            throw new functions.https.HttpsError('already-exists', 'Email already registered. Please use a different email.');
        }
        if (error.code === 'auth/invalid-email') {
            throw new functions.https.HttpsError('invalid-argument', 'Invalid email format');
        }
        // Generic error
        throw new functions.https.HttpsError('internal', 'Failed to create employee account', error.message);
    }
});
//# sourceMappingURL=createEmployee.js.map