# Provider onboarding — phone auth & activation

A short summary of what's in the app today for **Welcome → Phone OTP → Business form → Activation gate**.

---

## Flow at a glance

```
Welcome
  ├─ Sign in        → phone + OTP → /home
  └─ Register new   → phone + OTP → business form → /home (locked by activation modal)
```

---

## What was built

### 1. Welcome screen
- `app/welcome.tsx`
- Two paths: **Sign in** (existing business) or **Register new business**.

### 2. Authentica OTP (via Cloud Functions)
- Same stack as the customer app: `sendUserOtp` / `verifyUserOtp` in `my-app/functions`.
- `lib/auth/authentica-phone-auth.ts` — `sendAuthenticaOtp` / `verifyAuthenticaOtpAndSignIn` with `app: 'provider'`.
- No Firebase Phone Auth and no reCAPTCHA.

### 3. Sign-in screen
- `app/provider-sign-in.tsx`
- Existing stylist phone → Authentica OTP → bridge `users/{uid}` → `/home`.
- Unknown phone → `providerApplications` (no OTP) → "application sent".

### 4. Register screen
- `app/provider-register.tsx`
- Phone → OTP → small form (`ownerName`, `businessName`, `businessType`, `city`).
- Uses `providerRegistrationInProgress` flag so the navigator doesn't bounce the user mid-flow.

### 5. Stylist resolver + user bridge
- `lib/provider/provider-stylist-auth.ts`
  - `findStylistForProviderAuth` lookup chain: `stylists/{uid}` → `linkedPhoneUid` → `authPhoneNumber` / `phone`.
  - `ensureProviderUserBridge` creates/merges `users/{uid}` with `stylistId`, role `admin`, `accountStatus`.
  - `createStylistForNewRegistration` writes a fresh `stylists/{uid}` with `accountStatus: "waiting_documents"`, `isLive: false`, plus `legal` and `billing` skeletons.
  - `markStylistWhatsappOpened` stamps `legal.whatsappOpenedAt = serverTimestamp()`.
  - `buildActivationWhatsappMessage` builds the prefilled Arabic WhatsApp message.

### 6. Auth context wiring
- `context/AuthContext.tsx` — listens to `onAuthStateChanged`, runs `getUserData(uid)`, exposes `providerRegistrationInProgress`.
- `lib/auth/firebase-auth.ts > getUserData` — when `users/{uid}` is missing and the user is phone-authed, runs the stylist resolver and bridges the user doc.

### 7. Routing brain
- `app/_layout.tsx` — sends users to `/welcome`, `/provider-sign-in`, `/provider-register`, or `/home` based on `firebaseUser`, `user`, and `providerRegistrationInProgress`.

### 8. Tabs split out
- `app/(tabs)/_layout.tsx` and `app/(tabs)/home.tsx` — tab bar lives only inside `(tabs)`, so Welcome / Sign-in / Register render full-screen with no tab bar.

### 9. Activation gate (the latest piece)
- `components/onboarding/AccountActivationModal.tsx` — bottom-sheet modal:
  - Title + message: account created, not active yet, not visible to customers.
  - 5 steps: ✅ create · ⏳ verify docs · 🔒 activate · 🔒 setup page · 🔒 publish.
  - Primary CTA **"إرسال المستندات عبر واتساب"**:
    1. opens `whatsapp://send` (falls back to `https://wa.me/...`),
    2. calls `markStylistWhatsappOpened(stylistId)`,
    3. keeps `accountStatus = "waiting_documents"` and `isLive = false`.
  - Optional sign-out link.
- `components/onboarding/ActivationGate.tsx` — subscribes to `stylists/{stylistId}`, shows the modal when `accountStatus === "waiting_documents"` **or** `isLive === false`. Mounted once in `(tabs)/_layout.tsx`, so it covers every tab.
- `lib/config/support.ts` + `app.json → extra.support.whatsappNumber` — configurable WhatsApp desk number.

---

## Files added / changed

**New**
- `app/welcome.tsx`
- `app/provider-sign-in.tsx`
- `app/provider-register.tsx`
- `lib/provider/provider-stylist-auth.ts`
- `lib/config/support.ts`
- `components/onboarding/AccountActivationModal.tsx`
- `components/onboarding/ActivationGate.tsx`
- `app/(tabs)/_layout.tsx` + `app/(tabs)/home.tsx` (and the rest of the moved tab screens)

**Updated**
- `app/_layout.tsx` — auth-aware routing + AuthProvider.
- `app/index.tsx` — redirects `/` → `/welcome`.
- `context/AuthContext.tsx` — adds `providerRegistrationInProgress`, removes the `setLoading(true)` that caused the OTP to be asked twice.
- `lib/auth/firebase-auth.ts` — bridges phone-auth users to stylists.
- `lib/auth/types.ts` — adds `accountStatus` to `User`.
- `lib/stylist/types.ts` — adds `ownerUid`, `accountStatus`, `isLive`, `legal`, `billing`, `linkedPhoneUid`, `authPhoneNumber`.
- `lib/firebase.ts` — exports `firebaseWebConfig`.
- `app.json` — adds `extra.support.whatsappNumber`.

---

## Today's behavior

| State                                                           | Result                                                                |
| --------------------------------------------------------------- | --------------------------------------------------------------------- |
| Not signed in                                                   | `/welcome`                                                            |
| Phone-authed, no `users/{uid}`, not in registration             | `/provider-sign-in` (shows "no business" if resolver returns nothing) |
| Phone-authed, no `users/{uid}`, **in** registration             | `/provider-register` (form step)                                      |
| Signed in, `accountStatus === "waiting_documents"` or `!isLive` | `/home` with the **activation modal** on top                          |
| Signed in, active stylist                                       | `/home`, no modal                                                     |

---

## Not built yet (next steps)

- Admin verification of the WhatsApp documents.
- Payment / subscription portal.
+ Stylist subscription billing engine (phase 1 dummy): see `my-app/docs/schemas/stylist-billing.md`.
  Collections `billingPlans`, `stylistSubscriptions`, `stylistBillingPayments`, `billingPaymentMethods`.
  Callables `adminAssignStylistBillingPlan` / `adminRunStylistBillingAction` (no Tap yet).
  `stylists/{id}.billing` remains a lightweight summary; missing → `not_started`.
- Unlocking the dashboard once `accountStatus` advances past `waiting_documents`.
- Production phone-auth hardening (turn off `appVerificationDisabledForTesting` outside dev).
