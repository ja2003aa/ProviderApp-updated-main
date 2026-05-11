/**
 * Cloud Function: updateEmployeePassword
 * 
 * Updates an employee's password without requiring reauthentication.
 * This is used for first-time password changes after login.
 * 
 * IMPORTANT: This runs on the backend to avoid reauthentication issues.
 */

import * as functions from 'firebase-functions/v1';
import * as admin from 'firebase-admin';

/**
 * Cloud Function to update an employee's password
 * 
 * Request data:
 * - newPassword: string (new password to set)
 * 
 * Returns:
 * - success: boolean
 */
export const updateEmployeePassword = functions.https.onCall(async (data, context) => {
  // Step 1: Verify user is authenticated
  if (!context.auth) {
    throw new functions.https.HttpsError(
      'unauthenticated',
      'User must be authenticated to update password'
    );
  }

  const { newPassword } = data;

  // Step 2: Validate required input fields
  if (!newPassword || typeof newPassword !== 'string' || newPassword.length < 6) {
    throw new functions.https.HttpsError(
      'invalid-argument',
      'Password must be at least 6 characters long'
    );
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
  } catch (error: any) {
    console.error('Error updating password:', error);

    // Handle specific Firebase Auth errors
    if (error.code === 'auth/weak-password') {
      throw new functions.https.HttpsError(
        'invalid-argument',
        'Password is too weak'
      );
    }

    // Generic error
    throw new functions.https.HttpsError(
      'internal',
      'Failed to update password',
      error.message
    );
  }
});
