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
exports.PhoneRecaptchaProvider = PhoneRecaptchaProvider;
exports.usePhoneRecaptchaRef = usePhoneRecaptchaRef;
const react_1 = __importStar(require("react"));
const expo_firebase_recaptcha_1 = require("expo-firebase-recaptcha");
const firebase_1 = require("../lib/firebase");
const PhoneRecaptchaRefContext = (0, react_1.createContext)(null);
/**
 * Hosts Firebase phone auth reCAPTCHA for React Native. Required for
 * `signInWithPhoneNumber` on iOS/Android with the JS SDK (avoids auth/argument-error).
 */
function PhoneRecaptchaProvider({ children }) {
    const recaptchaRef = (0, react_1.useRef)(null);
    return (<PhoneRecaptchaRefContext.Provider value={recaptchaRef}>
      <expo_firebase_recaptcha_1.FirebaseRecaptchaVerifierModal ref={recaptchaRef} firebaseConfig={firebase_1.firebaseWebConfig} attemptInvisibleVerification 
    /** Lets Firebase test phone numbers work without full app attestation in dev */
    appVerificationDisabledForTesting={__DEV__}/>
      {children}
    </PhoneRecaptchaRefContext.Provider>);
}
function usePhoneRecaptchaRef() {
    const ctx = (0, react_1.useContext)(PhoneRecaptchaRefContext);
    if (!ctx) {
        throw new Error('usePhoneRecaptchaRef must be used within PhoneRecaptchaProvider');
    }
    return ctx;
}
