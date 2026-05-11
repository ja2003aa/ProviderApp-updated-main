import React, { createContext, useContext, useRef, type ReactNode } from 'react';
import { FirebaseRecaptchaVerifierModal } from 'expo-firebase-recaptcha';
import { firebaseWebConfig } from '../lib/firebase';

type VerifierModal = InstanceType<typeof FirebaseRecaptchaVerifierModal>;

const PhoneRecaptchaRefContext = createContext<React.RefObject<VerifierModal | null> | null>(null);

/**
 * Hosts Firebase phone auth reCAPTCHA for React Native. Required for
 * `signInWithPhoneNumber` on iOS/Android with the JS SDK (avoids auth/argument-error).
 */
export function PhoneRecaptchaProvider({ children }: { children: ReactNode }) {
  const recaptchaRef = useRef<VerifierModal>(null);

  return (
    <PhoneRecaptchaRefContext.Provider value={recaptchaRef}>
      <FirebaseRecaptchaVerifierModal
        ref={recaptchaRef}
        firebaseConfig={firebaseWebConfig}
        attemptInvisibleVerification
        /** Lets Firebase test phone numbers work without full app attestation in dev */
        appVerificationDisabledForTesting={__DEV__}
      />
      {children}
    </PhoneRecaptchaRefContext.Provider>
  );
}

export function usePhoneRecaptchaRef(): React.RefObject<VerifierModal | null> {
  const ctx = useContext(PhoneRecaptchaRefContext);
  if (!ctx) {
    throw new Error('usePhoneRecaptchaRef must be used within PhoneRecaptchaProvider');
  }
  return ctx;
}
