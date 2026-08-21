import React, { createContext, useContext, useState, useEffect, useRef, useCallback, ReactNode } from "react";
import { Alert } from "react-native";
import { firebaseAuthApi } from "../lib/auth/firebase-auth";
import { NotificationService } from "../lib/services/NotificationService";
import { clearClientAvatarCache } from "../lib/avatar/clientAvatarService";
import type { User } from "../lib/auth/types";
import {
  ensureProviderAuthAttempt,
  finishProviderAuthAttempt,
  getActiveProviderAuthAttemptId,
  safeAuthError,
  traceProviderAuthEvent,
} from "../lib/auth/provider-auth-trace";

type AuthContextType = {
  user: User | null;
  firebaseUser: any | null; // Firebase Auth user
  loading: boolean;
  /** True while phone OTP succeeded but business registration form not finished */
  providerRegistrationInProgress: boolean;
  setProviderRegistrationInProgress: (value: boolean) => void;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  refreshUser: () => Promise<User | null>;
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUserState] = useState<User | null>(null);
  const [firebaseUser, setFirebaseUser] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [providerRegistrationInProgress, setProviderRegistrationInProgressState] = useState(false);
  const providerRegistrationRef = useRef(false);

  const setProviderRegistrationInProgress = useCallback((value: boolean) => {
    providerRegistrationRef.current = value;
    setProviderRegistrationInProgressState(value);
  }, []);

  const loadUserData = async (userId: string): Promise<User | null> => {
    const attemptId = getActiveProviderAuthAttemptId();
    try {
      traceProviderAuthEvent('AUTH_CONTEXT_PROFILE_LOAD_STARTED', { uid: userId }, attemptId);
      // Do not setLoading(true) here: RootLayout unmounts the whole Stack while loading,
      // which remounts provider-register / phone screens and wipes step + ConfirmationResult.
      const userData = await firebaseAuthApi.getUserData(userId);

      if (!userData) {
        traceProviderAuthEvent('AUTH_CONTEXT_PROFILE_NOT_FOUND', { uid: userId }, attemptId);
        if (providerRegistrationRef.current) {
          setUserState(null);
          return null;
        }
        setUserState(null);
        return null;
      }

      setUserState(userData);
      traceProviderAuthEvent(
        'AUTH_CONTEXT_PROFILE_READY',
        {
          uid: userId,
          stylistId: userData.stylistId || 'missing',
          accountStatus: userData.accountStatus || 'missing',
        },
        attemptId
      );
      if (userData?.id) {
        const salonId = userData.stylistId || userData.id;
        NotificationService.getInstance()
          .persistPushTokenForUser(userData.id, salonId)
          .catch((err) => console.warn('Push token save failed:', err));
      }
      return userData;
    } catch (error: any) {
      traceProviderAuthEvent(
        'AUTH_CONTEXT_PROFILE_LOAD_FAILED',
        { uid: userId, ...safeAuthError(error) },
        attemptId
      );
      console.error("Error loading user data:", error);
      console.error("Error details:", {
        message: error.message,
        code: error.code,
        stack: error.stack
      });
      
      // Handle disabled account
      if (error.message === 'ACCOUNT_DISABLED') {
        // Show error and sign out
        Alert.alert(
          "حساب معطل",
          "حسابك معطل أو غير موجود. يرجى التواصل مع المدير.",
          [
            {
              text: "موافق",
              onPress: async () => {
                await firebaseAuthApi.signOut();
              }
            }
          ]
        );
        setUserState(null);
      } else {
        // For other errors, don't show alert here - let login screen handle it
        // But still set user state to null
        setUserState(null);
        // Re-throw the error so login screen can show it
        throw error;
      }
      return null;
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let settled = false;
    const finishInitialLoad = () => {
      if (!settled) {
        settled = true;
        setLoading(false);
      }
    };

    // If Firebase Auth never fires (network / persistence), don't block the UI forever.
    const authTimeout = setTimeout(() => {
      traceProviderAuthEvent(
        'FIREBASE_AUTH_RESTORE_TIMEOUT',
        { timeoutMs: 12000 },
        getActiveProviderAuthAttemptId()
      );
      console.warn("⚠️ Auth: onAuthStateChanged did not settle in time — unblocking UI");
      finishInitialLoad();
    }, 12000);

    const unsubscribe = firebaseAuthApi.onAuthStateChanged(async (authUser) => {
      const attemptId = authUser
        ? ensureProviderAuthAttempt('session_restore')
        : getActiveProviderAuthAttemptId();
      traceProviderAuthEvent(
        authUser ? 'FIREBASE_AUTH_STATE_AUTHENTICATED' : 'FIREBASE_AUTH_STATE_SIGNED_OUT',
        authUser ? { uid: authUser.uid, phone: authUser.phoneNumber || null } : {},
        attemptId
      );
      setFirebaseUser(authUser);

      try {
        if (authUser) {
          await loadUserData(authUser.uid);
        } else {
          setUserState(null);
          setProviderRegistrationInProgress(false);
          finishInitialLoad();
        }
      } catch (e) {
        traceProviderAuthEvent('AUTH_STATE_HANDLER_FAILED', safeAuthError(e), attemptId);
        console.error("Auth state handler error:", e);
        finishInitialLoad();
      } finally {
        clearTimeout(authTimeout);
      }
    });

    return () => {
      settled = true;
      clearTimeout(authTimeout);
      unsubscribe();
    };
  }, []);

  const refreshUser = async (): Promise<User | null> => {
    const attemptId = getActiveProviderAuthAttemptId();
    try {
      const currentAuthUser = firebaseAuthApi.getCurrentAuthUser();
      if (currentAuthUser) {
        traceProviderAuthEvent('AUTH_CONTEXT_REFRESH_STARTED', { uid: currentAuthUser.uid }, attemptId);
        return await loadUserData(currentAuthUser.uid);
      } else {
        setUserState(null);
        return null;
      }
    } catch (error: any) {
      traceProviderAuthEvent('AUTH_CONTEXT_REFRESH_FAILED', safeAuthError(error), attemptId);
      console.error("Error refreshing user:", error);
      // Don't throw here - let the caller handle it
      // But set user state to null
      setUserState(null);
      throw error; // Re-throw so login screen can show error
    }
  };

  const signIn = async (email: string, password: string) => {
    await firebaseAuthApi.signIn(email, password);
    // Auth state change listener will handle loading user data
  };

  const signOut = async () => {
    const attemptId = ensureProviderAuthAttempt('logout');
    traceProviderAuthEvent('AUTH_LOGOUT_STARTED', {}, attemptId);
    setProviderRegistrationInProgress(false);
    clearClientAvatarCache();
    try {
      await firebaseAuthApi.signOut();
      finishProviderAuthAttempt('AUTH_LOGOUT_COMPLETED');
    } catch (error) {
      traceProviderAuthEvent('AUTH_LOGOUT_FAILED', safeAuthError(error), attemptId);
      throw error;
    }
    // Auth state change listener will handle clearing user data
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        firebaseUser,
        loading,
        providerRegistrationInProgress,
        setProviderRegistrationInProgress,
        signIn,
        signOut,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}

