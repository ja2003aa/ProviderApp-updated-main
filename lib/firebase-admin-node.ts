/**
 * Firebase Admin SDK for Node.js/Backend
 * 
 * This uses the Service Account to connect as admin
 * Use this for server-side operations or scripts
 */

import * as admin from 'firebase-admin';
import * as path from 'path';
import * as fs from 'fs';

// Path to service account key
const SERVICE_ACCOUNT_PATH = path.join(
  __dirname,
  '../scripts/serviceAccountKey.json'
);

let adminApp: admin.app.App | null = null;

/**
 * Initialize Firebase Admin SDK with Service Account
 */
export function initializeFirebaseAdmin(): admin.app.App {
  // Check if already initialized
  if (adminApp) {
    return adminApp;
  }

  try {
    // Check if service account file exists
    if (!fs.existsSync(SERVICE_ACCOUNT_PATH)) {
      throw new Error(
        `Service account file not found at: ${SERVICE_ACCOUNT_PATH}\n` +
        'Please ensure scripts/serviceAccountKey.json exists'
      );
    }

    // Read service account
    const serviceAccount = JSON.parse(
      fs.readFileSync(SERVICE_ACCOUNT_PATH, 'utf8')
    );

    // Initialize admin app
    adminApp = admin.initializeApp({
      credential: admin.credential.cert(serviceAccount as admin.ServiceAccount),
      projectId: 'jana-algurashi',
    });

    console.log('✅ Firebase Admin initialized successfully');
    console.log(`   Project: ${adminApp.options.projectId}`);
    console.log(`   Service Account: ${serviceAccount.client_email}`);

    return adminApp;
  } catch (error: any) {
    console.error('❌ Error initializing Firebase Admin:', error.message);
    throw error;
  }
}

/**
 * Get Firestore instance (admin)
 */
export function getAdminFirestore(): admin.firestore.Firestore {
  if (!adminApp) {
    adminApp = initializeFirebaseAdmin();
  }
  return admin.firestore();
}

/**
 * Get Auth instance (admin)
 */
export function getAdminAuth(): admin.auth.Auth {
  if (!adminApp) {
    adminApp = initializeFirebaseAdmin();
  }
  return admin.auth();
}

/**
 * Check if admin is initialized
 */
export function isAdminInitialized(): boolean {
  return adminApp !== null;
}

/**
 * Get admin app instance
 */
export function getAdminApp(): admin.app.App {
  if (!adminApp) {
    adminApp = initializeFirebaseAdmin();
  }
  return adminApp;
}


