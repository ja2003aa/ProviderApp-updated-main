"use strict";
/**
 * Firebase Cloud Functions Entry Point
 *
 * This file initializes Firebase Admin and exports all Cloud Functions.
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
exports.registerSalonPushToken = exports.syncSalonPushToken = exports.sendBookingPushOnOrderLink = exports.sendBookingPushOnCreate = exports.getStudioLocationForBooking = exports.sendChatPushNotification = exports.syncBookingChatMessage = exports.reconcileOrderOnBookingPrice = exports.updateEmployeePassword = exports.createEmployee = void 0;
const admin = __importStar(require("firebase-admin"));
// Initialize Firebase Admin (only if not already initialized)
if (!admin.apps.length) {
    admin.initializeApp();
}
// Export Cloud Functions
// Note: onPaymentWrite is commented out - uncomment if needed
// export { onPaymentWrite } from './paymentAggregator';
var createEmployee_1 = require("./createEmployee");
Object.defineProperty(exports, "createEmployee", { enumerable: true, get: function () { return createEmployee_1.createEmployee; } });
var updateEmployeePassword_1 = require("./updateEmployeePassword");
Object.defineProperty(exports, "updateEmployeePassword", { enumerable: true, get: function () { return updateEmployeePassword_1.updateEmployeePassword; } });
var reconcileOrderOnBookingPrice_1 = require("./reconcileOrderOnBookingPrice");
Object.defineProperty(exports, "reconcileOrderOnBookingPrice", { enumerable: true, get: function () { return reconcileOrderOnBookingPrice_1.reconcileOrderOnBookingPrice; } });
var syncBookingChatMessage_1 = require("./syncBookingChatMessage");
Object.defineProperty(exports, "syncBookingChatMessage", { enumerable: true, get: function () { return syncBookingChatMessage_1.syncBookingChatMessage; } });
var sendChatPushNotification_1 = require("./sendChatPushNotification");
Object.defineProperty(exports, "sendChatPushNotification", { enumerable: true, get: function () { return sendChatPushNotification_1.sendChatPushNotification; } });
var getStudioLocationForBooking_1 = require("./getStudioLocationForBooking");
Object.defineProperty(exports, "getStudioLocationForBooking", { enumerable: true, get: function () { return getStudioLocationForBooking_1.getStudioLocationForBooking; } });
var sendBookingPushOnCreate_1 = require("./sendBookingPushOnCreate");
Object.defineProperty(exports, "sendBookingPushOnCreate", { enumerable: true, get: function () { return sendBookingPushOnCreate_1.sendBookingPushOnCreate; } });
Object.defineProperty(exports, "sendBookingPushOnOrderLink", { enumerable: true, get: function () { return sendBookingPushOnCreate_1.sendBookingPushOnOrderLink; } });
var syncSalonPushToken_1 = require("./syncSalonPushToken");
Object.defineProperty(exports, "syncSalonPushToken", { enumerable: true, get: function () { return syncSalonPushToken_1.syncSalonPushToken; } });
var registerSalonPushToken_1 = require("./registerSalonPushToken");
Object.defineProperty(exports, "registerSalonPushToken", { enumerable: true, get: function () { return registerSalonPushToken_1.registerSalonPushToken; } });
// Admin Wallet Functions
// Uncomment these to enable automatic commission calculation from payments
// Note: You need to configure the adminId logic in adminWallet.ts based on your payment structure
// export { onPaymentWriteForWallet, onPaymentRefundForWallet } from './adminWallet';
//# sourceMappingURL=index.js.map