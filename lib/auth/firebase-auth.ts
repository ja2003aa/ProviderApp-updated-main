/**
 * Firebase Authentication Service
 */

import { 
  signInWithEmailAndPassword, 
  signOut, 
  onAuthStateChanged,
  updatePassword,
  reauthenticateWithCredential,
  EmailAuthProvider,
  User as FirebaseUser
} from 'firebase/auth';
import { auth } from '../firebase';
import { doc, getDoc, updateDoc } from 'firebase/firestore';
import { db } from '../firebase';
import type { User } from './types';
import { stylistFirebaseService } from '../stylist/firebase-service';
import { hasProviderAppAccount } from '../provider/provider-app-profile';
import {
  ensureProviderUserBridge,
  findStylistForProviderAuth,
} from '../provider/provider-stylist-auth';
import {
  buildProviderProfileWrite,
  providerProfileToSessionUser,
  readProviderProfile,
} from '../user/userProfileSchema';

const USERS_COLLECTION = 'users';

/**
 * Get error message from error code
 */
function getErrorMessage(errorCode: string): string {
  if (!errorCode) {
    return 'حدث خطأ غير معروف';
  }
  
  switch (errorCode) {
    case 'auth/user-not-found':
      return 'المستخدم غير موجود. تحققي من البريد الإلكتروني';
    case 'auth/wrong-password':
      return 'كلمة المرور غير صحيحة';
    case 'auth/invalid-email':
      return 'البريد الإلكتروني غير صحيح';
    case 'auth/user-disabled':
      return 'المستخدم غير مفعل. يرجى التواصل مع المدير';
    case 'auth/too-many-requests':
      return 'محاولات كثيرة. الرجاء المحاولة لاحقاً';
    case 'auth/network-request-failed':
      return 'خطأ في الاتصال. تحققي من اتصالك بالإنترنت';
    case 'auth/invalid-credential':
      return 'البريد الإلكتروني أو كلمة المرور غير صحيحة';
    case 'auth/email-already-in-use':
      return 'البريد الإلكتروني مستخدم بالفعل';
    case 'auth/weak-password':
      return 'كلمة المرور ضعيفة جداً';
    case 'auth/operation-not-allowed':
      return 'هذه العملية غير مسموحة';
    case 'auth/requires-recent-login':
      return 'يجب تسجيل الدخول مرة أخرى';
    default:
      return `حدث خطأ أثناء تسجيل الدخول (${errorCode})`;
  }
}

/**
 * Firebase Auth API
 */
export const firebaseAuthApi = {
  /**
   * Sign in with email and password
   */
  async signIn(email: string, password: string): Promise<FirebaseUser> {
    try {
      const userCredential = await signInWithEmailAndPassword(auth, email, password);
      return userCredential.user;
    } catch (error: any) {
      console.error('Sign in error:', error);
      // Preserve the original error with code and message
      const errorMessage = getErrorMessage(error.code);
      const enhancedError = new Error(errorMessage);
      (enhancedError as any).code = error.code;
      (enhancedError as any).originalError = error;
      throw enhancedError;
    }
  },

  /**
   * Sign out
   */
  async signOut(): Promise<void> {
    try {
      await signOut(auth);
    } catch (error) {
      console.error('Sign out error:', error);
      throw error;
    }
  },

  /**
   * Get current Firebase Auth user
   */
  getCurrentAuthUser(): FirebaseUser | null {
    return auth.currentUser;
  },

  /**
   * Listen to auth state changes
   */
  onAuthStateChanged(callback: (user: FirebaseUser | null) => void) {
    return onAuthStateChanged(auth, callback);
  },

  /**
   * Get user data from Firestore users collection
   */
  async getUserData(userId: string): Promise<User | null> {
    try {
      const userRef = doc(db, USERS_COLLECTION, userId);
      const userSnap = await getDoc(userRef);

      if (!userSnap.exists()) {
        const authUser = this.getCurrentAuthUser();
        if (!authUser) {
          throw new Error('ACCOUNT_DISABLED');
        }

        const authPhone = authUser.phoneNumber || null;
        const resolvedStylist = await findStylistForProviderAuth(userId, authPhone);

        if (resolvedStylist) {
          await ensureProviderUserBridge(userId, resolvedStylist, authPhone);
          return providerProfileToSessionUser(
            userId,
            {
              stylistId: resolvedStylist.stylistId,
              role: 'admin',
              name: resolvedStylist.ownerName || resolvedStylist.name || '',
              email: resolvedStylist.email || authUser.email || '',
              phone: authPhone || resolvedStylist.phone || '',
              mustChangePassword: false,
              isActive: true,
              accountStatus: resolvedStylist.accountStatus,
              providerApp: { stylistId: resolvedStylist.stylistId },
            },
            authPhone
          );
        }

        // Authentica / phone sign-in without a linked stylist
        if (authPhone || authUser.providerData?.some((p) => p.providerId === 'phone')) {
          return null;
        }
        // Custom-token phone users always have phoneNumber when created via Authentica;
        // if claim app=provider but no stylist yet, treat as unlinked.
        try {
          const token = await authUser.getIdTokenResult();
          if (token?.claims?.app === 'provider') {
            return null;
          }
        } catch {
          /* ignore */
        }

        // Legacy email/password admin with no users doc
        if (authUser.email) {
          console.warn(
            `User ${userId} authenticated but user document missing - treating as legacy admin`
          );
          return {
            id: userId,
            name: authUser.email?.split('@')[0] || 'Admin',
            email: authUser.email || '',
            phone: '',
            role: 'admin',
            employeeRole: undefined,
            teamMemberId: undefined,
            stylistId: undefined,
            employeeId: undefined,
            isActive: true,
            createdAt: new Date().toISOString(),
          };
        }

        return null;
      }
      
      let data = userSnap.data();

      if (data.isActive === false || readProviderProfile(data)?.isActive === false) {
        throw new Error('ACCOUNT_DISABLED');
      }

      const authUser = this.getCurrentAuthUser();
      if (authUser?.phoneNumber && !hasProviderAppAccount(data)) {
        const resolvedStylist = await findStylistForProviderAuth(
          userId,
          authUser.phoneNumber || null
        );
        if (resolvedStylist) {
          await ensureProviderUserBridge(
            userId,
            resolvedStylist,
            authUser.phoneNumber || null
          );
          const refreshed = await getDoc(userRef);
          if (refreshed.exists()) {
            data = refreshed.data();
          }
        } else {
          return null;
        }
      }

      const provider = readProviderProfile(data);
      if (!provider) {
        return null;
      }

      if (provider.isActive === false) {
        throw new Error('ACCOUNT_DISABLED');
      }

      // Determine role based on employeeRole
      let role: "admin" | "expert" = provider.role === 'expert' ? 'expert' : 'admin';
      if (provider.employeeRole === 'admin') {
        role = 'admin';
      } else if (provider.employeeRole === 'employee') {
        role = 'expert';
      }
      
      // For employees, fetch the actual name from team member data
      let employeeName = provider.name || '';
      if (provider.employeeRole === 'employee' && provider.stylistId && provider.teamMemberId) {
        try {
          const teamMemberData = await stylistFirebaseService.getEmployeeTeamMemberData(
            provider.stylistId,
            provider.teamMemberId
          );
          if (teamMemberData?.name) {
            employeeName = teamMemberData.name;
          } else {
            console.warn(`Team member ${provider.teamMemberId} not found in stylist ${provider.stylistId}`);
          }
        } catch (error: any) {
          console.warn('Could not fetch team member data for employee name:', error);
        }
      }
      
      let mustChangePassword = provider.mustChangePassword === true;
      
      if (
        provider.mustChangePassword === undefined &&
        provider.employeeRole === 'employee'
      ) {
        mustChangePassword = true;
        try {
          const userRef = doc(db, USERS_COLLECTION, userId);
          await updateDoc(userRef, buildProviderProfileWrite({
            ...provider,
            mustChangePassword: true,
          }) as Record<string, unknown>);
        } catch (updateError) {
          console.error('❌ Failed to update mustChangePassword in Firestore:', updateError);
        }
      }
      
      return providerProfileToSessionUser(
        userId,
        {
          ...provider,
          name: employeeName || provider.name || '',
          role,
          mustChangePassword,
        },
        data.phone as string | undefined
      );
    } catch (error: any) {
      console.error('Error getting user data:', error);
      
      // Re-throw ACCOUNT_DISABLED error to be handled by AuthContext
      if (error.message === 'ACCOUNT_DISABLED') {
        throw error;
      }
      
      // For other errors, throw a more descriptive error
      throw new Error(error.message || 'حدث خطأ أثناء تحميل بيانات المستخدم');
    }
  },

  /**
   * Update user password (for first-time password change after login)
   * Since user just logged in, we can update password directly without reauthentication
   */
  async updateUserPassword(newPassword: string): Promise<void> {
    try {
      const user = auth.currentUser;
      if (!user) {
        throw new Error('المستخدم غير مسجل دخول');
      }

      // Use Cloud Function to update password (no reauthentication needed)
      const { functions, httpsCallable } = await import('../firebase');
      const updatePasswordFunction = httpsCallable(functions, 'updateEmployeePassword');

      const result = await updatePasswordFunction({ newPassword });

      if (result.data && (result.data as any).success) {
      } else {
        throw new Error('فشل تحديث كلمة المرور');
      }
    } catch (error: any) {
      console.error('Error updating password:', error);
      console.error('Error type:', typeof error);
      console.error('Error keys:', error ? Object.keys(error) : 'error is null/undefined');
      console.error('Error.code:', error?.code);
      console.error('Error.message:', error?.message);
      console.error('Error.originalError:', (error as any)?.originalError);
      
      // Handle Cloud Function errors first
      if (error?.code === 'functions/permission-denied') {
        throw new Error('ليس لديكِ صلاحية لتغيير كلمة المرور');
      } else if (error?.code === 'functions/invalid-argument') {
        throw new Error(error?.message || 'كلمة المرور غير صالحة');
      } else if (error?.code === 'functions/unauthenticated') {
        throw new Error('يجب تسجيل الدخول لتغيير كلمة المرور');
      } else if (error?.code === 'functions/not-found') {
        throw new Error('دالة تغيير كلمة المرور غير موجودة. يرجى التأكد من نشر Cloud Functions.');
      } else if (error?.code === 'functions/internal') {
        throw new Error(error?.message || 'حدث خطأ داخلي في السيرفر');
      }
      
      // Fallback: Create a safe error message
      let errorCode = 'unknown';
      let errorMessage = 'حدث خطأ أثناء تغيير كلمة المرور';
      
      // Try to extract error code
      if (error?.code) {
        errorCode = String(error.code);
      } else if ((error as any)?.originalError?.code) {
        errorCode = String((error as any).originalError.code);
      }
      
      // Try to extract error message
      if (error?.message) {
        errorMessage = String(error.message);
      } else if ((error as any)?.originalError?.message) {
        errorMessage = String((error as any).originalError.message);
      } else {
        // Use getErrorMessage if we have a code
        const msg = getErrorMessage(errorCode);
        if (msg && msg !== `حدث خطأ أثناء تسجيل الدخول (${errorCode})`) {
          errorMessage = msg;
        }
      }
      
      // Ensure we always have a valid string
      const finalMessage = String(errorMessage || 'حدث خطأ أثناء تغيير كلمة المرور');
      
      // Create and throw the error
      const enhancedError = new Error(finalMessage);
      (enhancedError as any).code = errorCode;
      (enhancedError as any).originalError = error;
      throw enhancedError;
    }
  },

  /**
   * Get error message from error code
   */
  getErrorMessage(errorCode: string): string {
    return getErrorMessage(errorCode);
  },
};



