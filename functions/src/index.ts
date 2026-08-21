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
export { reconcileOrderOnBookingPrice } from './reconcileOrderOnBookingPrice';
export { syncBookingChatMessage } from './syncBookingChatMessage';
// sendChatPushNotification is deployed from my-app/functions-chat (codebase "chat")
// getStudioLocationForBooking is deployed from my-app/functions (codebase "default")
export { sendBookingPushOnCreate, sendBookingPushOnOrderLink } from './sendBookingPushOnCreate';
export { syncSalonPushToken } from './syncSalonPushToken';
export { registerSalonPushToken } from './registerSalonPushToken';

// OTP callables (sendUserOtp / verifyUserOtp; legacy sendProviderOtp / verifyProviderOtp aliases)
// are deployed from my-app/functions only (codebase "default"). Do not add authenticaOtp here.
