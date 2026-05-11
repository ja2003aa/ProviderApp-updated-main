/**
 * Firebase Cloud Functions Entry Point
 * 
 * This file initializes Firebase Admin and exports all Cloud Functions.
 */

import * as admin from 'firebase-admin';

// Initialize Firebase Admin (only if not already initialized)
if (!admin.apps.length) {
  admin.initializeApp();
}

// Export Cloud Functions
// Note: onPaymentWrite is commented out - uncomment if needed
// export { onPaymentWrite } from './paymentAggregator';
export { createEmployee } from './createEmployee';
export { updateEmployeePassword } from './updateEmployeePassword';

// Admin Wallet Functions
// Uncomment these to enable automatic commission calculation from payments
// Note: You need to configure the adminId logic in adminWallet.ts based on your payment structure
// export { onPaymentWriteForWallet, onPaymentRefundForWallet } from './adminWallet';
