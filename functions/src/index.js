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
exports.verifyProviderOtp = exports.sendProviderOtp = exports.updateEmployeePassword = exports.createEmployee = void 0;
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
var authenticaOtp_1 = require("./authenticaOtp");
Object.defineProperty(exports, "sendProviderOtp", { enumerable: true, get: function () { return authenticaOtp_1.sendProviderOtp; } });
Object.defineProperty(exports, "verifyProviderOtp", { enumerable: true, get: function () { return authenticaOtp_1.verifyProviderOtp; } });
// Admin Wallet Functions
// Uncomment these to enable automatic commission calculation from payments
// Note: You need to configure the adminId logic in adminWallet.ts based on your payment structure
// export { onPaymentWriteForWallet, onPaymentRefundForWallet } from './adminWallet';
