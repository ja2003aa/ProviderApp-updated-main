"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.httpsCallable = exports.getFunctions = exports.functions = exports.storage = exports.auth = exports.db = exports.firebaseWebConfig = void 0;
const app_1 = require("firebase/app");
const firestore_1 = require("firebase/firestore");
const auth_1 = require("firebase/auth");
const storage_1 = require("firebase/storage");
const functions_1 = require("firebase/functions");
const async_storage_1 = __importDefault(require("@react-native-async-storage/async-storage"));
/** Same object used by `expo-firebase-recaptcha` (must match the Firebase project). */
exports.firebaseWebConfig = {
    apiKey: 'AIzaSyAY03nMGyJn2jZM8hbmNjMWFXzI5j6BBS0',
    authDomain: 'jana-algurashi.firebaseapp.com',
    projectId: 'jana-algurashi',
    storageBucket: 'jana-algurashi.firebasestorage.app',
    messagingSenderId: '176206536841',
    appId: '1:176206536841:web:bd10179a8f1ad03000e658',
};
// Initialize Firebase
const app = (0, app_1.initializeApp)(exports.firebaseWebConfig);
// Initialize Firestore
exports.db = (0, firestore_1.getFirestore)(app);
// Initialize Firebase Auth with AsyncStorage persistence
exports.auth = (0, auth_1.initializeAuth)(app, {
    persistence: (0, auth_1.getReactNativePersistence)(async_storage_1.default)
});
// Initialize Firebase Storage
// Explicitly set the bucket URL to ensure it's correctly initialized
exports.storage = (0, storage_1.getStorage)(app);
// Initialize Firebase Functions
exports.functions = (0, functions_1.getFunctions)(app);
// Export getFunctions and httpsCallable for dynamic imports
var functions_2 = require("firebase/functions");
Object.defineProperty(exports, "getFunctions", { enumerable: true, get: function () { return functions_2.getFunctions; } });
Object.defineProperty(exports, "httpsCallable", { enumerable: true, get: function () { return functions_2.httpsCallable; } });
console.log("projectId:", app.options.projectId);
console.log("storageBucket:", app.options.storageBucket);
