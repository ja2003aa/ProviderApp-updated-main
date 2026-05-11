# Employee Authentication & Role-Based Access Control Implementation Plan

## Overview
This document outlines the steps needed to implement real Firebase Authentication for employees with role-based access control, allowing employees to sign in with email/password and see only certain screens based on their role.

---

## Step 1: Create Cloud Function for Employee Creation (Backend)

### 1.1 Create Cloud Function `createEmployee`
**File:** `functions/src/createEmployee.ts`

**Purpose:** Backend-only employee creation to avoid auth switching and keep admin logged in

**Implementation:**
```typescript
import * as functions from 'firebase-functions';
import * as admin from 'firebase-admin';

export const createEmployee = functions.https.onCall(async (data, context) => {
  // Verify admin is authenticated
  if (!context.auth) {
    throw new functions.https.HttpsError('unauthenticated', 'User must be authenticated');
  }

  const { email, teamMemberId, stylistId, employeeRole, teamMemberName } = data;

  // Validate input
  if (!email || !teamMemberId || !stylistId || !employeeRole) {
    throw new functions.https.HttpsError('invalid-argument', 'Missing required fields');
  }

  // Verify caller is admin of this stylist
  const callerUserDoc = await admin.firestore().doc(`users/${context.auth.uid}`).get();
  if (!callerUserDoc.exists) {
    throw new functions.https.HttpsError('permission-denied', 'Caller user not found');
  }

  const callerData = callerUserDoc.data();
  if (callerData?.stylistId !== stylistId || callerData?.employeeRole !== 'admin') {
    throw new functions.https.HttpsError('permission-denied', 'Only admins can create employees');
  }

  try {
    // Generate secure password (12 characters, alphanumeric + special)
    const password = generateSecurePassword();

    // Create Firebase Auth user using Admin SDK
    const userRecord = await admin.auth().createUser({
      email: email,
      password: password,
      emailVerified: false,
      disabled: false,
    });

    const firebaseUid = userRecord.uid;

    // Create user document in Firestore
    await admin.firestore().doc(`users/${firebaseUid}`).set({
      email: email,
      name: teamMemberName || '',
      role: employeeRole === 'admin' ? 'admin' : 'employee',
      employeeRole: employeeRole,
      teamMemberId: teamMemberId,
      stylistId: stylistId,
      isActive: true,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    // Log audit event
    await admin.firestore().collection('audit_logs').add({
      action: 'employee_created',
      adminUid: context.auth.uid,
      employeeUid: firebaseUid,
      employeeEmail: email,
      teamMemberId: teamMemberId,
      stylistId: stylistId,
      timestamp: admin.firestore.FieldValue.serverTimestamp(),
    });

    // Return credentials (password only returned once, never stored)
    return {
      success: true,
      email: email,
      password: password, // Only returned here, never stored
      firebaseUid: firebaseUid,
    };
  } catch (error: any) {
    // Log error
    await admin.firestore().collection('audit_logs').add({
      action: 'employee_creation_failed',
      adminUid: context.auth.uid,
      error: error.message,
      timestamp: admin.firestore.FieldValue.serverTimestamp(),
    });

    if (error.code === 'auth/email-already-exists') {
      throw new functions.https.HttpsError('already-exists', 'Email already registered');
    }
    throw new functions.https.HttpsError('internal', 'Failed to create employee', error);
  }
});

function generateSecurePassword(): string {
  const length = 12;
  const charset = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%^&*';
  let password = '';
  for (let i = 0; i < length; i++) {
    password += charset.charAt(Math.floor(Math.random() * charset.length));
  }
  return password;
}
```

### 1.2 Export the function
**File:** `functions/src/index.ts`

```typescript
import { createEmployee } from './createEmployee';

export { createEmployee };
```

---

## Step 2: Update Client to Call Cloud Function

### 2.1 Update `generateInviteCredentials` function
**File:** `app/more/profile.tsx`

**Current behavior:** Generates username/password locally
**New behavior:** Calls Cloud Function to create employee

**Changes needed:**
- Remove any `createUserWithEmailAndPassword` imports
- Call Cloud Function instead
- Handle errors properly

**Code location:** Line ~1774 in `generateInviteCredentials` function

**Implementation:**
```typescript
import { getFunctions, httpsCallable } from 'firebase/functions';
import { functions } from '../lib/firebase'; // or getFunctions() if needed

const generateInviteCredentials = async () => {
  if (!member?.id || !profile?.id) {
    Alert.alert("خطأ", "بيانات العضو غير مكتملة");
    return;
  }

  try {
    // Show loading
    setGeneratingCredentials(true);

    // Generate email format: teamMemberId@stylist-{stylistId}.app
    const email = `${member.id}@stylist-${profile.id}.app`;

    // Call Cloud Function
    const createEmployeeFn = httpsCallable(functions, 'createEmployee');
    const result = await createEmployeeFn({
      email: email,
      teamMemberId: member.id,
      stylistId: profile.id,
      employeeRole: employeeRole,
      teamMemberName: name.trim(),
    });

    const data = result.data as {
      success: boolean;
      email: string;
      password: string;
      firebaseUid: string;
    };

    if (data.success) {
      // Store credentials (password shown once, never stored in Firestore)
      const credentials = {
        username: data.email,
        password: data.password, // Only in memory, never persisted
        firebaseUid: data.firebaseUid,
        inviteLink: `https://app.zaina.com/invite/${member.id}`,
      };

      setInviteCredentials(credentials);
      setShowInviteCredentials(true);

      Alert.alert(
        "نجح",
        `تم إنشاء حساب الموظف بنجاح\nالبريد: ${data.email}\nكلمة المرور: ${data.password}\n\n⚠️ احفظي كلمة المرور الآن، لن تظهر مرة أخرى`
      );
    }
  } catch (error: any) {
    console.error('Error creating employee:', error);
    
    let errorMessage = "فشل إنشاء حساب الموظف";
    if (error.code === 'already-exists') {
      errorMessage = "البريد الإلكتروني مسجل مسبقاً";
    } else if (error.code === 'permission-denied') {
      errorMessage = "ليس لديك صلاحية لإنشاء موظفين";
    }
    
    Alert.alert("خطأ", errorMessage);
  } finally {
    setGeneratingCredentials(false);
  }
};
```

**Important:** 
- Password is only shown in Alert, never stored in Firestore
- Admin stays logged in throughout the process
- No auth switching occurs

---

## Step 3: Update User Data Loading to Include Role from Firestore

### 3.1 Update `firebaseAuthApi.getUserData` with Error Handling
**File:** `lib/auth/firebase-auth.ts`

**Current:** Reads from `users` collection but doesn't include `employeeRole` or `stylistId`
**New:** Include `employeeRole`, `teamMemberId`, and `stylistId` in User type
**Important:** Handle case where auth user exists but `users/{uid}` doc is missing

**Changes:**
1. Update `User` type in `lib/auth/types.ts`:
```typescript
export type User = {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: UserRole;
  employeeRole?: "admin" | "employee"; // NEW
  teamMemberId?: string; // NEW - links to team member in stylist document
  stylistId?: string; // NEW - links to parent stylist/business
  employeeId?: string;
  isActive: boolean;
  createdAt: string;
};
```

2. Update `getUserData` to include new fields and handle missing user doc:
```typescript
async getUserData(userId: string): Promise<User | null> {
  const userRef = doc(db, USERS_COLLECTION, userId);
  const userSnap = await getDoc(userRef);
  
  if (!userSnap.exists()) {
    // Auth user exists but users/{uid} doc is missing
    // This means account was disabled or deleted
    // Log this event for audit
    console.error(`User ${userId} authenticated but user document missing`);
    
    // Return special error state (handle in AuthContext)
    throw new Error('ACCOUNT_DISABLED');
  }
  
  const data = userSnap.data();
  
  // Check if account is disabled
  if (data.isActive === false) {
    throw new Error('ACCOUNT_DISABLED');
  }
  
  return {
    id: userId,
    name: data.name || '',
    email: data.email || '',
    phone: data.phone || '',
    role: data.role || 'employee',
    employeeRole: data.employeeRole || undefined, // NEW
    teamMemberId: data.teamMemberId || undefined, // NEW
    stylistId: data.stylistId || undefined, // NEW
    employeeId: data.employeeId || undefined,
    isActive: data.isActive !== false,
    createdAt: data.createdAt || new Date().toISOString(),
  };
}
```

### 3.2 Handle Account Disabled Error in AuthContext
**File:** `context/AuthContext.tsx`

**Update `loadUserData` to handle missing user doc:**
```typescript
const loadUserData = async (userId: string) => {
  try {
    setLoading(true);
    const userData = await firebaseAuthApi.getUserData(userId);
    setUserState(userData);
  } catch (error: any) {
    console.error("Error loading user data:", error);
    
    if (error.message === 'ACCOUNT_DISABLED') {
      // Show error and sign out
      Alert.alert(
        "حساب معطل",
        "حسابك معطل أو غير موجود. يرجى التواصل مع المدير.",
        [
          {
            text: "موافق",
            onPress: async () => {
              await signOut();
            }
          }
        ]
      );
      setUserState(null);
    } else {
      setUserState(null);
    }
  } finally {
    setLoading(false);
  }
};
```

---

## Step 4: Load Team Member Data for Employees

### 4.1 Create function to load team member data
**File:** `lib/stylist/firebase-service.ts` or create new `lib/employee/employee-service.ts`

**Purpose:** When an employee logs in, load their team member data from the stylist document

**Implementation:**
```typescript
export async function getEmployeeTeamMemberData(
  stylistId: string,
  teamMemberId: string
): Promise<StylistTeamMember | null> {
  const stylistRef = doc(db, STYLISTS_COLLECTION, stylistId);
  const stylistSnap = await getDoc(stylistRef);
  
  if (!stylistSnap.exists()) {
    return null;
  }
  
  const stylistData = stylistSnap.data() as StylistDocument;
  const teamMember = stylistData.team?.find(m => m.id === teamMemberId);
  
  return teamMember || null;
}
```

### 4.2 Update AuthContext to load team member data
**File:** `context/AuthContext.tsx`

After loading user data, if user is an employee, also load their team member data:
```typescript
const loadUserData = async (userId: string) => {
  try {
    setLoading(true);
    const userData = await firebaseAuthApi.getUserData(userId);
    
    // If employee, load team member data
    if (userData?.employeeRole === "employee" && userData.stylistId && userData.teamMemberId) {
      const teamMemberData = await getEmployeeTeamMemberData(
        userData.stylistId,
        userData.teamMemberId
      );
      // Merge team member data into user object or store separately
      userData.teamMember = teamMemberData;
    }
    
    setUserState(userData);
  } catch (error) {
    console.error("Error loading user data:", error);
    setUserState(null);
  } finally {
    setLoading(false);
  }
};
```

---

## Step 5: Update Firestore Security Rules

### 5.1 Update `firestore.rules`
**File:** `firestore.rules`

**Current:** Basic rules that allow authenticated users to read/write
**New:** Role-based rules that restrict employee access

**Changes needed:**

1. **Helper functions for role checking:**
```javascript
rules_version = '2';

service cloud.firestore {
  match /databases/{database}/documents {
    
    // Helper function to get user role
    function getUserRole() {
      return get(/databases/$(database)/documents/users/$(request.auth.uid)).data.employeeRole;
    }
    
    function isAdmin() {
      return getUserRole() == 'admin';
    }
    
    function isEmployee() {
      return getUserRole() == 'employee';
    }
    
    function getUserStylistId() {
      return get(/databases/$(database)/documents/users/$(request.auth.uid)).data.stylistId;
    }
    
    function getUserTeamMemberId() {
      return get(/databases/$(database)/documents/users/$(request.auth.uid)).data.teamMemberId;
    }
    
    // Stylists collection
    match /stylists/{stylistId} {
      // Admins can read/write their own stylist document
      allow read: if request.auth != null && (
        isAdmin() && getUserStylistId() == stylistId
      );
      allow write: if request.auth != null && (
        isAdmin() && getUserStylistId() == stylistId
      );
      
      // Employees can only read their own stylist document (to see their team member data)
      allow read: if request.auth != null && (
        isEmployee() && getUserStylistId() == stylistId
      );
      
      // Services subcollection
      match /services/{serviceId} {
        allow read: if request.auth != null && (
          isAdmin() && getUserStylistId() == stylistId
        );
        allow write: if request.auth != null && (
          isAdmin() && getUserStylistId() == stylistId
        );
      }
    }
    
    // Users collection
    match /users/{userId} {
      // Users can only read/write their own data
      allow read: if request.auth != null && request.auth.uid == userId;
      allow write: if request.auth != null && request.auth.uid == userId;
    }
    
    // Bookings - employees can only see their own
    match /bookings/{bookingId} {
      // Admins can see all bookings for their stylist
      allow read: if request.auth != null && (
        isAdmin() && resource.data.stylistId == getUserStylistId()
      );
      // Employees can only see their own bookings
      allow read: if request.auth != null && (
        isEmployee() && resource.data.employeeId == getUserTeamMemberId()
      );
      // Only admins can create/update bookings
      allow create, update: if request.auth != null && (
        isAdmin() && request.resource.data.stylistId == getUserStylistId()
      );
    }
    
    // Add other collections with role-based rules...
  }
}
```

---

## Step 6: Create Permission System Hook

### 6.1 Update `usePermissions` hook
**File:** `hooks/usePermissions.ts`

**Current:** Uses mock permissions
**New:** Check user role from AuthContext and return real permissions

**Implementation:**
```typescript
import { useAuth } from '../context/AuthContext';

export function usePermissions() {
  const { user } = useAuth();
  
  const isAdmin = user?.employeeRole === "admin";
  const isEmployee = user?.employeeRole === "employee";
  
  return {
    canManageAccount: isAdmin,
    canViewAllSales: isAdmin,
    canViewOwnSales: isEmployee || isAdmin,
    canViewAllAppointments: isAdmin,
    canViewOwnAppointments: isEmployee || isAdmin,
    canEditOthersAppointments: isAdmin,
    canManageServices: isAdmin,
    canManageTeam: isAdmin,
    canViewAnalytics: isAdmin,
    canManageInventory: isAdmin,
    canAccessAccountManagement: isAdmin,
    isAdmin,
    isEmployee,
  };
}
```

---

## Step 7: Update Navigation to Hide Screens for Employees

### 7.1 Update bottom navigation
**File:** `app/_layout.tsx` or wherever bottom navigation is defined

**Changes:** Hide certain tabs for employees

**Implementation:**
```typescript
import { usePermissions } from '../hooks/usePermissions';

// In navigation component:
const { canAccessAccountManagement, canViewAllSales } = usePermissions();

// Conditionally render tabs:
{canAccessAccountManagement && (
  <Tab.Screen name="more" ... />
)}
```

### 7.2 Update route protection
**File:** `app/_layout.tsx`

Add route guards to redirect employees away from restricted screens:
```typescript
import { useAuth } from '../context/AuthContext';
import { usePermissions } from '../hooks/usePermissions';
import { useRouter, useSegments } from 'expo-router';

function RootLayoutNav() {
  const { user, loading } = useAuth();
  const { canAccessAccountManagement } = usePermissions();
  const router = useRouter();
  const segments = useSegments();
  
  useEffect(() => {
    if (loading) return;
    
    if (!user) {
      router.replace('/login');
      return;
    }
    
    // Protect account management route
    if (segments[0] === 'more' && segments[1] === 'profile') {
      if (!canAccessAccountManagement) {
        Alert.alert('غير مصرح', 'ليس لديك صلاحية للوصول إلى هذه الصفحة');
        router.replace('/');
      }
    }
  }, [user, loading, segments]);
  
  // ... rest of component
}
```

---

## Step 8: Filter Data Based on Role

### 8.1 Update sales screen
**File:** `app/sales.tsx` or `screens/SalesScreen.js`

**Changes:** Employees only see their own sales

**Implementation:**
```typescript
import { useAuth } from '../context/AuthContext';
import { usePermissions } from '../hooks/usePermissions';

// In component:
const { user } = useAuth();
const { canViewAllSales, isEmployee } = usePermissions();

// When fetching sales:
const fetchSales = async () => {
  if (isEmployee && user?.teamMemberId) {
    // Only fetch sales for this employee
    const sales = await getSalesForEmployee(user.teamMemberId);
    setSales(sales);
  } else if (canViewAllSales) {
    // Fetch all sales for admin
    const sales = await getAllSales(user?.stylistId);
    setSales(sales);
  }
};
```

### 8.2 Update calendar/appointments screen
**File:** `app/calendar.tsx`

**Changes:** Employees can only see their own appointments, cannot edit others

**Implementation:**
```typescript
const { canEditOthersAppointments, isEmployee } = usePermissions();

// When rendering appointments:
{appointments.map(appointment => {
  const canEdit = canEditOthersAppointments || 
    (isEmployee && appointment.employeeId === user?.teamMemberId);
  
  return (
    <AppointmentCard 
      appointment={appointment}
      canEdit={canEdit}
    />
  );
})}
```

---

## Step 9: Update Profile Screen for Employees

### 9.1 Create employee profile view
**File:** `app/more/profile.tsx` or create new `app/more/employee-profile.tsx`

**Changes:** Employees see a simplified profile view (only their own data, no account management)

**Implementation:**
```typescript
const { isEmployee } = usePermissions();

if (isEmployee) {
  // Show simplified employee profile
  return <EmployeeProfileView />;
} else {
  // Show full admin account management
  return <AccountManagementView />;
}
```

---

## Step 10: Update Login Screen

### 10.1 Remove hardcoded credentials
**File:** `app/login.tsx`

**Changes:** Remove the info section showing default credentials

**Implementation:**
- Remove lines showing `admin@yourdomain.com` and `123456`
- Update placeholder text to be more generic

---

## Step 11: Handle Email Format

### 11.1 Update invite credentials generation
**File:** `app/more/profile.tsx`

**Changes:** Use proper email format instead of username

**Options:**
1. Use format: `{teamMemberId}@stylist-{stylistId}.app`
2. Use format: `{name}-{random}@stylist.app`
3. Ask admin to provide email when creating employee

**Recommended:** Option 1 (most reliable)
```typescript
const email = `${teamMemberId}@stylist-${stylistId}.app`;
```

---

## Step 12: Add Logging Throughout the System

### 12.1 Cloud Function Logging
**File:** `functions/src/createEmployee.ts`

**Already implemented in Step 1.1:**
- ✅ Log employee creation success
- ✅ Log employee creation failures
- ✅ Include admin UID, employee UID, email, timestamps

### 12.2 Client-Side Logging for Login Failures
**File:** `app/login.tsx`

**Add logging when login fails:**
```typescript
const handleLogin = async () => {
  try {
    setLoading(true);
    await firebaseAuthApi.signIn(email.trim(), password);
    await refreshUser();
    router.replace('/');
  } catch (error: any) {
    console.error('Login error:', error);
    
    // Log login failure to Firestore (via Cloud Function or directly)
    try {
      await logLoginFailure(email.trim(), error.code || error.message);
    } catch (logError) {
      console.error('Failed to log login failure:', logError);
    }
    
    Alert.alert('خطأ', error.message || 'فشل تسجيل الدخول');
  } finally {
    setLoading(false);
  }
};
```

**Create Cloud Function for logging:**
**File:** `functions/src/logEvent.ts`
```typescript
export const logEvent = functions.https.onCall(async (data, context) => {
  if (!context.auth) {
    throw new functions.https.HttpsError('unauthenticated', 'Must be authenticated');
  }

  const { eventType, details } = data;

  await admin.firestore().collection('audit_logs').add({
    eventType: eventType, // 'login_failure', 'permission_denied', etc.
    userId: context.auth.uid,
    details: details,
    timestamp: admin.firestore.FieldValue.serverTimestamp(),
  });
});
```

### 12.3 Log Permission Denied Events
**File:** `hooks/usePermissions.ts` or wherever permissions are checked

**When permission is denied, log it:**
```typescript
import { logEvent } from '../lib/logging'; // Create this helper

// In components where permissions are checked:
if (!canAccessAccountManagement) {
  // Log permission denied
  await logEvent('permission_denied', {
    screen: 'account_management',
    userId: user?.id,
    userRole: user?.employeeRole,
  });
  
  Alert.alert('غير مصرح', 'ليس لديك صلاحية للوصول إلى هذه الصفحة');
  router.replace('/');
}
```

### 12.4 Log Order/Appointment Lifecycle Failures
**File:** Wherever orders/appointments are created/updated

**Log failures in order/appointment operations:**
```typescript
try {
  await createOrder(orderData);
} catch (error) {
  // Log order creation failure
  await logEvent('order_creation_failed', {
    userId: user?.id,
    stylistId: user?.stylistId,
    error: error.message,
    orderData: orderData,
  });
  
  Alert.alert('خطأ', 'فشل إنشاء الطلب');
}
```

### 12.5 Create Logging Helper
**File:** `lib/logging.ts`

```typescript
import { getFunctions, httpsCallable } from 'firebase/functions';
import { functions } from './firebase';

export async function logEvent(eventType: string, details: any) {
  try {
    const logEventFn = httpsCallable(functions, 'logEvent');
    await logEventFn({
      eventType,
      details,
    });
  } catch (error) {
    console.error('Failed to log event:', error);
    // Don't throw - logging failures shouldn't break the app
  }
}
```

---

## Step 13: Testing Checklist

### 12.1 Test Admin Flow
- [ ] Admin can create employee with invite link
- [ ] Firebase Auth user is created
- [ ] User document is created in Firestore
- [ ] Admin can access all screens
- [ ] Admin can see all data

### 12.2 Test Employee Flow
- [ ] Employee can sign in with email/password from invite
- [ ] Employee sees only allowed screens
- [ ] Employee can only see their own appointments
- [ ] Employee can only see their own sales
- [ ] Employee cannot access account management
- [ ] Employee cannot edit others' appointments
- [ ] Employee can view their own profile

### 12.3 Test Security
- [ ] Employee cannot access admin routes
- [ ] Employee cannot see other employees' data
- [ ] Firestore rules prevent unauthorized access
- [ ] Employee cannot modify stylist document

---

## Step 14: Migration for Existing Data

### 13.1 Create migration script
**File:** `scripts/migrate-existing-employees.ts`

**Purpose:** If there are existing team members with invite credentials, create Firebase Auth users for them

**Implementation:**
```typescript
// Script to migrate existing employees
// 1. Read all stylist documents
// 2. For each team member with inviteCredentials but no firebaseUid
// 3. Create Firebase Auth user
// 4. Update team member with firebaseUid
// 5. Create user document in users collection
```

---

## Summary

### ✅ Key Changes (Backend-First Approach):

1. **✅ Cloud Function for Employee Creation** (Step 1)
   - Backend-only employee creation via Cloud Function
   - Admin stays logged in (no auth switching)
   - Password generated server-side, never stored
   - Audit logging built-in

2. **✅ Client Calls Cloud Function** (Step 2)
   - Client calls `createEmployee` Cloud Function
   - Password shown once in Alert, never persisted
   - No `createUserWithEmailAndPassword` on client

3. **✅ User Document Creation** (Step 3)
   - Cloud Function creates `users/{uid}` document
   - Handle missing user doc → show "Account disabled"
   - Proper error handling and user feedback

4. **✅ Firestore Security Rules** (Step 5)
   - Role-based access control
   - Employees can only access their own data
   - Admins can access all data for their stylist

5. **✅ Permissions System** (Step 6)
   - Real permissions based on `employeeRole`
   - Hide/restrict screens for employees
   - Route protection

6. **✅ Data Filtering** (Step 8)
   - Employees see only their own appointments/sales
   - Admins see all data
   - Filter queries based on role

7. **✅ Logging System** (Step 12)
   - Log employee creation
   - Log login failures
   - Log permission denied events
   - Log order/appointment lifecycle failures

### ❌ What NOT to Do:

1. **❌ DON'T use `createUserWithEmailAndPassword` on client**
   - Causes auth switching
   - Admin gets logged out
   - Messy state management

2. **❌ DON'T store passwords anywhere**
   - Never in Firestore
   - Never in local storage
   - Only shown once in Alert

3. **❌ DON'T create employees from client**
   - Everything goes through Cloud Function
   - Backend handles all user creation

### ⚠️ Important Handling:

1. **Auth user exists but `users/{uid}` doc missing**
   - Show "Account disabled / contact admin"
   - Sign out user
   - Log the event

2. **Logging Requirements:**
   - Employee created ✅
   - Login failures ✅
   - Permission denied ✅
   - Order lifecycle failures ✅

**Files to Modify:**
- `app/more/profile.tsx` - Generate Firebase Auth users
- `lib/auth/firebase-auth.ts` - Update getUserData
- `lib/auth/types.ts` - Update User type
- `context/AuthContext.tsx` - Load team member data
- `hooks/usePermissions.ts` - Use real permissions
- `firestore.rules` - Add role-based rules
- `app/_layout.tsx` - Route protection
- `app/sales.tsx` - Filter sales by role
- `app/calendar.tsx` - Restrict appointment editing
- `app/login.tsx` - Remove hardcoded credentials

**New Files to Create:**
- `lib/auth/create-employee-user.ts` - Create user documents
- `lib/employee/employee-service.ts` - Employee-specific functions
- `app/more/employee-profile.tsx` - Employee profile view (optional)

---

## Next Steps

### Implementation Order:

1. **Step 1: Create Cloud Function** (Backend)
   - Create `functions/src/createEmployee.ts`
   - Ensure Firebase Admin is initialized in `functions/src/index.ts`
   - Deploy function: `firebase deploy --only functions:createEmployee`
   - Test function in Firebase Console

2. **Step 2: Update Client to Call Function** (Frontend)
   - Update `generateInviteCredentials` in `app/more/profile.tsx`
   - Test employee creation flow
   - Verify admin stays logged in

3. **Step 3: Update User Data Loading** (Frontend)
   - Update `getUserData` with error handling
   - Update `AuthContext` to handle disabled accounts
   - Test login with disabled account

4. **Step 5: Update Firestore Rules** (Backend)
   - Update `firestore.rules`
   - Test rules in Firebase Console Rules Playground
   - Deploy: `firebase deploy --only firestore:rules`

5. **Step 6-8: Permissions & Data Filtering** (Frontend)
   - Update permissions hook
   - Add route protection
   - Filter data queries
   - Test as both admin and employee

6. **Step 12: Add Logging** (Backend + Frontend)
   - Create `logEvent` Cloud Function
   - Add logging throughout app
   - Verify logs in Firestore `audit_logs` collection

### Prerequisites:

1. **Firebase Admin Initialization**
   - Ensure `functions/src/index.ts` initializes Firebase Admin:
   ```typescript
   import * as admin from 'firebase-admin';
   
   if (!admin.apps.length) {
     admin.initializeApp();
   }
   ```

2. **Firebase Functions Setup**
   - Install dependencies: `cd functions && npm install`
   - Ensure `functions/package.json` has required dependencies

3. **Testing Environment**
   - Test Cloud Functions locally with Firebase Emulator
   - Test on real devices after deployment
   - Test both admin and employee flows

### Important Notes:

- ✅ **Never create users from client** - Always use Cloud Function
- ✅ **Password shown once** - Never store in Firestore or local storage
- ✅ **Admin stays logged in** - No auth switching during employee creation
- ✅ **Handle missing user docs** - Show "Account disabled" message
- ✅ **Log everything** - Employee creation, login failures, permission denials
