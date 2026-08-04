import React, { createContext, useContext, useState, useEffect, useRef, useCallback, ReactNode } from "react";
import { Alert } from "react-native";
import { firebaseAuthApi } from "../lib/auth/firebase-auth";
import { NotificationService } from "../lib/services/NotificationService";
import { clearClientAvatarCache } from "../lib/avatar/clientAvatarService";
import type { User } from "../lib/auth/types";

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
    try {
      // Do not setLoading(true) here: RootLayout unmounts the whole Stack while loading,
      // which remounts provider-register / phone screens and wipes step + ConfirmationResult.
      const userData = await firebaseAuthApi.getUserData(userId);

      if (!userData) {
        if (providerRegistrationRef.current) {
          setUserState(null);
          return null;
        }
        setUserState(null);
        return null;
      }

      setUserState(userData);
      if (userData?.id) {
        const salonId = userData.stylistId || userData.id;
        NotificationService.getInstance()
          .persistPushTokenForUser(userData.id, salonId)
          .catch((err) => console.warn('Push token save failed:', err));
      }
      return userData;
    } catch (error: any) {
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
      console.warn("⚠️ Auth: onAuthStateChanged did not settle in time — unblocking UI");
      finishInitialLoad();
    }, 12000);

    const unsubscribe = firebaseAuthApi.onAuthStateChanged(async (authUser) => {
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
    try {
      const currentAuthUser = firebaseAuthApi.getCurrentAuthUser();
      if (currentAuthUser) {
        return await loadUserData(currentAuthUser.uid);
      } else {
        setUserState(null);
        return null;
      }
    } catch (error: any) {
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
    setProviderRegistrationInProgress(false);
    clearClientAvatarCache();
    await firebaseAuthApi.signOut();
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

