"use strict";
/**
 * Firebase Admin Configuration
 *
 * This file handles admin-level Firebase operations
 * It can use either:
 * 1. Admin SDK (for backend/cloud functions)
 * 2. Client SDK with admin authentication (for React Native)
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.firebaseAdminService = void 0;
exports.initializeFirebaseAdminFromEnv = initializeFirebaseAdminFromEnv;
exports.initializeFirebaseAdmin = initializeFirebaseAdmin;
const app_1 = require("firebase/app");
const auth_1 = require("firebase/auth");
const firestore_1 = require("firebase/firestore");
// ============================================
// Admin Firebase Service
// ============================================
class FirebaseAdminService {
    app = null;
    auth = null;
    db = null;
    isInitialized = false;
    isAuthenticated = false;
    /**
     * Initialize Firebase Admin with configuration
     */
    async initialize(config) {
        try {
            // Check if already initialized
            if (this.isInitialized && this.app) {
                console.log('Firebase Admin already initialized');
                return;
            }
            // Initialize Firebase App
            const firebaseConfig = {
                apiKey: config.apiKey,
                authDomain: config.authDomain,
                projectId: config.projectId,
                storageBucket: config.storageBucket,
                messagingSenderId: config.messagingSenderId,
                appId: config.appId,
            };
            // Check if app already exists
            const existingApps = (0, app_1.getApps)();
            if (existingApps.length > 0) {
                this.app = existingApps[0];
            }
            else {
                this.app = (0, app_1.initializeApp)(firebaseConfig, 'admin');
            }
            // Initialize Auth and Firestore
            this.auth = (0, auth_1.getAuth)(this.app);
            this.db = (0, firestore_1.getFirestore)(this.app);
            this.isInitialized = true;
            console.log('Firebase Admin initialized successfully');
            // Authenticate if credentials provided
            if (config.adminEmail && config.adminPassword) {
                await this.authenticate(config.adminEmail, config.adminPassword);
            }
        }
        catch (error) {
            console.error('Error initializing Firebase Admin:', error);
            throw error;
        }
    }
    /**
     * Authenticate as admin user
     */
    async authenticate(email, password) {
        try {
            if (!this.auth) {
                throw new Error('Firebase not initialized. Call initialize() first.');
            }
            const userCredential = await (0, auth_1.signInWithEmailAndPassword)(this.auth, email, password);
            this.isAuthenticated = true;
            console.log('Admin authenticated successfully:', userCredential.user.email);
        }
        catch (error) {
            console.error('Error authenticating admin:', error);
            throw new Error(`Authentication failed: ${error.message}`);
        }
    }
    /**
     * Get Firestore instance
     */
    getFirestore() {
        if (!this.db) {
            throw new Error('Firebase not initialized. Call initialize() first.');
        }
        return this.db;
    }
    /**
     * Get Auth instance
     */
    getAuth() {
        if (!this.auth) {
            throw new Error('Firebase not initialized. Call initialize() first.');
        }
        return this.auth;
    }
    /**
     * Check if authenticated
     */
    isAdminAuthenticated() {
        return this.isAuthenticated && this.auth?.currentUser !== null;
    }
    /**
     * Get current user
     */
    getCurrentUser() {
        return this.auth?.currentUser;
    }
    /**
     * Sign out
     */
    async signOut() {
        if (this.auth) {
            await this.auth.signOut();
            this.isAuthenticated = false;
        }
    }
}
// ============================================
// Singleton Instance
// ============================================
exports.firebaseAdminService = new FirebaseAdminService();
// ============================================
// Helper Functions
// ============================================
/**
 * Initialize Firebase Admin from environment variables
 */
async function initializeFirebaseAdminFromEnv() {
    const config = {
        apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY || '',
        authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN || '',
        projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID || '',
        storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET || '',
        messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || '',
        appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID || '',
        adminEmail: process.env.EXPO_PUBLIC_FIREBASE_ADMIN_EMAIL,
        adminPassword: process.env.EXPO_PUBLIC_FIREBASE_ADMIN_PASSWORD,
    };
    // Validate required fields
    if (!config.projectId) {
        throw new Error('Firebase Project ID is required');
    }
    await exports.firebaseAdminService.initialize(config);
}
/**
 * Initialize Firebase Admin with explicit config
 */
async function initializeFirebaseAdmin(config) {
    await exports.firebaseAdminService.initialize(config);
}
