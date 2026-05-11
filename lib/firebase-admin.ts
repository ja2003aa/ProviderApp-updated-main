/**
 * Firebase Admin Configuration
 * 
 * This file handles admin-level Firebase operations
 * It can use either:
 * 1. Admin SDK (for backend/cloud functions)
 * 2. Client SDK with admin authentication (for React Native)
 */

import { initializeApp, getApps, FirebaseApp } from 'firebase/app';
import { getAuth, signInWithEmailAndPassword, Auth } from 'firebase/auth';
import { getFirestore, Firestore } from 'firebase/firestore';

// ============================================
// Configuration Interface
// ============================================

export interface FirebaseAdminConfig {
  // Firebase Project Configuration
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
  
  // Admin Credentials
  adminEmail?: string;
  adminPassword?: string;
  
  // Service Account (alternative to email/password)
  serviceAccountPath?: string;
}

// ============================================
// Admin Firebase Service
// ============================================

class FirebaseAdminService {
  private app: FirebaseApp | null = null;
  private auth: Auth | null = null;
  private db: Firestore | null = null;
  private isInitialized: boolean = false;
  private isAuthenticated: boolean = false;

  /**
   * Initialize Firebase Admin with configuration
   */
  async initialize(config: FirebaseAdminConfig): Promise<void> {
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
      const existingApps = getApps();
      if (existingApps.length > 0) {
        this.app = existingApps[0];
      } else {
        this.app = initializeApp(firebaseConfig, 'admin');
      }

      // Initialize Auth and Firestore
      this.auth = getAuth(this.app);
      this.db = getFirestore(this.app);

      this.isInitialized = true;
      console.log('Firebase Admin initialized successfully');

      // Authenticate if credentials provided
      if (config.adminEmail && config.adminPassword) {
        await this.authenticate(config.adminEmail, config.adminPassword);
      }
    } catch (error) {
      console.error('Error initializing Firebase Admin:', error);
      throw error;
    }
  }

  /**
   * Authenticate as admin user
   */
  async authenticate(email: string, password: string): Promise<void> {
    try {
      if (!this.auth) {
        throw new Error('Firebase not initialized. Call initialize() first.');
      }

      const userCredential = await signInWithEmailAndPassword(
        this.auth,
        email,
        password
      );

      this.isAuthenticated = true;
      console.log('Admin authenticated successfully:', userCredential.user.email);
    } catch (error: any) {
      console.error('Error authenticating admin:', error);
      throw new Error(`Authentication failed: ${error.message}`);
    }
  }

  /**
   * Get Firestore instance
   */
  getFirestore(): Firestore {
    if (!this.db) {
      throw new Error('Firebase not initialized. Call initialize() first.');
    }
    return this.db;
  }

  /**
   * Get Auth instance
   */
  getAuth(): Auth {
    if (!this.auth) {
      throw new Error('Firebase not initialized. Call initialize() first.');
    }
    return this.auth;
  }

  /**
   * Check if authenticated
   */
  isAdminAuthenticated(): boolean {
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
  async signOut(): Promise<void> {
    if (this.auth) {
      await this.auth.signOut();
      this.isAuthenticated = false;
    }
  }
}

// ============================================
// Singleton Instance
// ============================================

export const firebaseAdminService = new FirebaseAdminService();

// ============================================
// Helper Functions
// ============================================

/**
 * Initialize Firebase Admin from environment variables
 */
export async function initializeFirebaseAdminFromEnv(): Promise<void> {
  const config: FirebaseAdminConfig = {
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

  await firebaseAdminService.initialize(config);
}

/**
 * Initialize Firebase Admin with explicit config
 */
export async function initializeFirebaseAdmin(
  config: FirebaseAdminConfig
): Promise<void> {
  await firebaseAdminService.initialize(config);
}


