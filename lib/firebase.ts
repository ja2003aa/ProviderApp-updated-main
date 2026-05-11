import { initializeApp, type FirebaseOptions } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';
import { initializeAuth, getReactNativePersistence } from 'firebase/auth';
import { getStorage } from 'firebase/storage';
import { getFunctions } from 'firebase/functions';
import AsyncStorage from '@react-native-async-storage/async-storage';

/** Same object used by `expo-firebase-recaptcha` (must match the Firebase project). */
export const firebaseWebConfig: FirebaseOptions = {
  apiKey: 'AIzaSyAY03nMGyJn2jZM8hbmNjMWFXzI5j6BBS0',
  authDomain: 'jana-algurashi.firebaseapp.com',
  projectId: 'jana-algurashi',
  storageBucket: 'jana-algurashi.firebasestorage.app',
  messagingSenderId: '176206536841',
  appId: '1:176206536841:web:bd10179a8f1ad03000e658',
};

// Initialize Firebase
const app = initializeApp(firebaseWebConfig);

// Initialize Firestore
export const db = getFirestore(app);

// Initialize Firebase Auth with AsyncStorage persistence
export const auth = initializeAuth(app, {
  persistence: getReactNativePersistence(AsyncStorage)
});

// Initialize Firebase Storage
// Explicitly set the bucket URL to ensure it's correctly initialized
export const storage = getStorage(app);

// Initialize Firebase Functions
export const functions = getFunctions(app);

// Export getFunctions and httpsCallable for dynamic imports
export { getFunctions, httpsCallable } from 'firebase/functions';

console.log("projectId:", app.options.projectId);
console.log("storageBucket:", app.options.storageBucket);