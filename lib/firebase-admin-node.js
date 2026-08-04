"use strict";
/**
 * Firebase Admin SDK for Node.js/Backend
 *
 * This uses the Service Account to connect as admin
 * Use this for server-side operations or scripts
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
exports.initializeFirebaseAdmin = initializeFirebaseAdmin;
exports.getAdminFirestore = getAdminFirestore;
exports.getAdminAuth = getAdminAuth;
exports.isAdminInitialized = isAdminInitialized;
exports.getAdminApp = getAdminApp;
const admin = __importStar(require("firebase-admin"));
const path = __importStar(require("path"));
const fs = __importStar(require("fs"));
// Path to service account key
const SERVICE_ACCOUNT_PATH = path.join(__dirname, '../scripts/serviceAccountKey.json');
let adminApp = null;
/**
 * Initialize Firebase Admin SDK with Service Account
 */
function initializeFirebaseAdmin() {
    // Check if already initialized
    if (adminApp) {
        return adminApp;
    }
    try {
        // Check if service account file exists
        if (!fs.existsSync(SERVICE_ACCOUNT_PATH)) {
            throw new Error(`Service account file not found at: ${SERVICE_ACCOUNT_PATH}\n` +
                'Please ensure scripts/serviceAccountKey.json exists');
        }
        // Read service account
        const serviceAccount = JSON.parse(fs.readFileSync(SERVICE_ACCOUNT_PATH, 'utf8'));
        // Initialize admin app
        adminApp = admin.initializeApp({
            credential: admin.credential.cert(serviceAccount),
            projectId: 'jana-algurashi',
        });
        console.log('✅ Firebase Admin initialized successfully');
        console.log(`   Project: ${adminApp.options.projectId}`);
        console.log(`   Service Account: ${serviceAccount.client_email}`);
        return adminApp;
    }
    catch (error) {
        console.error('❌ Error initializing Firebase Admin:', error.message);
        throw error;
    }
}
/**
 * Get Firestore instance (admin)
 */
function getAdminFirestore() {
    if (!adminApp) {
        adminApp = initializeFirebaseAdmin();
    }
    return admin.firestore();
}
/**
 * Get Auth instance (admin)
 */
function getAdminAuth() {
    if (!adminApp) {
        adminApp = initializeFirebaseAdmin();
    }
    return admin.auth();
}
/**
 * Check if admin is initialized
 */
function isAdminInitialized() {
    return adminApp !== null;
}
/**
 * Get admin app instance
 */
function getAdminApp() {
    if (!adminApp) {
        adminApp = initializeFirebaseAdmin();
    }
    return adminApp;
}
