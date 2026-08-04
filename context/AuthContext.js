"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.AuthProvider = AuthProvider;
exports.useAuth = useAuth;
const react_1 = __importStar(require("react"));
const react_native_1 = require("react-native");
const firebase_auth_1 = require("../lib/auth/firebase-auth");
const NotificationService_1 = require("../lib/services/NotificationService");
const AuthContext = (0, react_1.createContext)(undefined);
function AuthProvider({ children }) {
    const [user, setUserState] = (0, react_1.useState)(null);
    const [firebaseUser, setFirebaseUser] = (0, react_1.useState)(null);
    const [loading, setLoading] = (0, react_1.useState)(true);
    const [providerRegistrationInProgress, setProviderRegistrationInProgressState] = (0, react_1.useState)(false);
    const providerRegistrationRef = (0, react_1.useRef)(false);
    const setProviderRegistrationInProgress = (0, react_1.useCallback)((value) => {
        providerRegistrationRef.current = value;
        setProviderRegistrationInProgressState(value);
    }, []);
    const loadUserData = async (userId) => {
        try {
            // Do not setLoading(true) here: RootLayout unmounts the whole Stack while loading,
            // which remounts provider-register / phone screens and wipes step + ConfirmationResult.
            const userData = await firebase_auth_1.firebaseAuthApi.getUserData(userId);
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
                NotificationService_1.NotificationService.getInstance()
                    .persistPushTokenForUser(userData.id)
                    .catch((err) => console.warn('Push token save failed:', err));
            }
            return userData;
        }
        catch (error) {
            console.error("Error loading user data:", error);
            console.error("Error details:", {
                message: error.message,
                code: error.code,
                stack: error.stack
            });
            // Handle disabled account
            if (error.message === 'ACCOUNT_DISABLED') {
                // Show error and sign out
                react_native_1.Alert.alert("حساب معطل", "حسابك معطل أو غير موجود. يرجى التواصل مع المدير.", [
                    {
                        text: "موافق",
                        onPress: async () => {
                            await firebase_auth_1.firebaseAuthApi.signOut();
                        }
                    }
                ]);
                setUserState(null);
            }
            else {
                // For other errors, don't show alert here - let login screen handle it
                // But still set user state to null
                setUserState(null);
                // Re-throw the error so login screen can show it
                throw error;
            }
            return null;
        }
        finally {
            setLoading(false);
        }
    };
    (0, react_1.useEffect)(() => {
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
        const unsubscribe = firebase_auth_1.firebaseAuthApi.onAuthStateChanged(async (authUser) => {
            setFirebaseUser(authUser);
            try {
                if (authUser) {
                    await loadUserData(authUser.uid);
                }
                else {
                    setUserState(null);
                    setProviderRegistrationInProgress(false);
                    finishInitialLoad();
                }
            }
            catch (e) {
                console.error("Auth state handler error:", e);
                finishInitialLoad();
            }
            finally {
                clearTimeout(authTimeout);
            }
        });
        return () => {
            settled = true;
            clearTimeout(authTimeout);
            unsubscribe();
        };
    }, []);
    const refreshUser = async () => {
        try {
            const currentAuthUser = firebase_auth_1.firebaseAuthApi.getCurrentAuthUser();
            if (currentAuthUser) {
                return await loadUserData(currentAuthUser.uid);
            }
            else {
                setUserState(null);
                return null;
            }
        }
        catch (error) {
            console.error("Error refreshing user:", error);
            // Don't throw here - let the caller handle it
            // But set user state to null
            setUserState(null);
            throw error; // Re-throw so login screen can show error
        }
    };
    const signIn = async (email, password) => {
        await firebase_auth_1.firebaseAuthApi.signIn(email, password);
        // Auth state change listener will handle loading user data
    };
    const signOut = async () => {
        setProviderRegistrationInProgress(false);
        await firebase_auth_1.firebaseAuthApi.signOut();
        // Auth state change listener will handle clearing user data
    };
    return (<AuthContext.Provider value={{
            user,
            firebaseUser,
            loading,
            providerRegistrationInProgress,
            setProviderRegistrationInProgress,
            signIn,
            signOut,
            refreshUser,
        }}>
      {children}
    </AuthContext.Provider>);
}
function useAuth() {
    const context = (0, react_1.useContext)(AuthContext);
    if (context === undefined) {
        throw new Error("useAuth must be used within an AuthProvider");
    }
    return context;
}
