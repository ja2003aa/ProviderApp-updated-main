# Firebase Authentication Setup Guide

## Step 1: Enable Email/Password Authentication in Firebase Console

1. **Go to Firebase Console**
   - Open: https://console.firebase.google.com/
   - Select your project: **jana-algurashi**

2. **Navigate to Authentication**
   - Click on **Authentication** in the left sidebar
   - If you haven't set up Authentication before, click **Get started**

3. **Enable Email/Password Sign-in Method**
   - Click on the **Sign-in method** tab
   - Find **Email/Password** in the list
   - Click on it
   - Toggle **Enable** to ON (green)
   - **Important:** Keep Email/Password enabled (this is what you're adding)
   - Click **Save**

4. **Verify Phone Auth is Still Enabled** (if you're using it)
   - Make sure **Phone** authentication is still enabled if you need it
   - Both Email/Password and Phone can be enabled at the same time

---

## Step 2: Create Admin User in Firebase Console

1. **Go to Authentication → Users tab**
   - In Firebase Console, stay in the **Authentication** section
   - Click on the **Users** tab

2. **Add a New User**
   - Click the **Add user** button (top right)
   - Enter your admin email address (e.g., `admin@yourdomain.com`)
   - Enter a secure password (at least 6 characters)
   - Click **Add user**

3. **Note the User UID**
   - After creating the user, you'll see a User UID (e.g., `abc123xyz...`)
   - Save this UID - you'll need it later to mark the user as admin in Firestore

---

## Step 3: Mark User as Admin (Optional - for now)

Since you're using the app with mock data for now, you don't need to do this immediately. But when you're ready to integrate Firebase Auth:

You can add a custom claim or store admin role in Firestore:

### Option A: Custom Claims (Recommended for production)
- Use Firebase Admin SDK to set custom claims: `{ role: "admin" }`
- This requires backend/admin access

### Option B: Firestore Document (Easier for now)
- Create a document in `users/{userId}` collection
- Add field: `role: "admin"`

---

## Your Firebase Project Details

Based on your current configuration:

- **Project ID:** jana-algurashi
- **Auth Domain:** jana-algurashi.firebaseapp.com
- **Project:** https://console.firebase.google.com/project/jana-algurashi

---

## Next Steps (For Later Integration)

When you're ready to integrate Firebase Auth into the app:

1. Update `lib/firebase.ts` to initialize Firebase Auth:
   ```typescript
   import { getAuth } from 'firebase/auth';
   export const auth = getAuth(app);
   ```

2. Create Firebase Auth service to replace `lib/auth/mock.ts`

3. Update `context/AuthContext.tsx` to use Firebase Auth instead of mock

4. Create login screen that uses Firebase Auth signInWithEmailAndPassword()

---

## Summary

✅ **What you need to do now:**
1. Enable Email/Password in Firebase Console → Authentication → Sign-in method
2. Create one admin user in Firebase Console → Authentication → Users
3. Save the user's email, password, and UID

✅ **What's done:**
- Firebase project is configured (`lib/firebase.ts`)
- Firebase config points to `jana-algurashi` project

✅ **What's next (later):**
- Integrate Firebase Auth into the app code
- Replace mock authentication with real Firebase Auth
- Connect app data to Firestore

---

## Quick Checklist

- [ ] Enabled Email/Password authentication in Firebase Console
- [ ] Verified Phone authentication is still enabled (if needed)
- [ ] Created admin user with email and password
- [ ] Saved admin credentials securely
- [ ] Noted the User UID for future reference



