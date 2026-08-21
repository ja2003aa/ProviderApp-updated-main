# Client ↔ Provider profile split — agent handoff

## What changed

Phone OTP still resolves to **one Firebase Auth `uid` per phone**, but Firestore identity is split:

```text
users/{uid}
  phoneNumber          # shared lookup only
  clientProfile        # customer app ONLY
  providerProfile      # provider app ONLY
```

OTP verify sets a custom claim on the session:

| App | Callable payload | Token claim |
|-----|------------------|-------------|
| Customer | `{ phone, otp, app: 'client' }` | `app: 'client'` |
| Provider | `{ phone, otp, app: 'provider' }` | `app: 'provider'` |

Firestore rules require `request.auth.token.app == 'provider'` for salon/staff access.

## Customer app (my-app) — already updated

- `lib/userProfileSchema.js` — read/write helpers
- `lib/clientAppProfile.js` — `hasClientAppAccount` ignores provider data
- `services/userService.js` — reads/writes **only** `clientProfile`
- `contexts/AuthContext.js` — exposes client view only
- `components/AuthModal.jsx` — after OTP, does **not** pre-fill name from provider doc
- `lib/auth/authentica-phone-auth.js` — passes `app: 'client'`
- `functions/authenticaOtp.js` — sets custom claims + separate `verifyProviderOtp`
- `firestore.rules` — provider session required for salon rules
- `scripts/migrate-user-profiles.js` — one-time data migration

## Stylist → customer flow (expected)

1. Stylist signs into **customer app** with same phone.
2. OTP returns `app: 'client'` claim.
3. `getUserData` returns empty client view (no salon name).
4. `hasClientAppAccount` → **false** → details step asks for **new client name**.
5. `markClientAppRegistered` writes `clientProfile.clientApp.registeredAt`.
6. Provider data stays in `providerProfile`; customer UI never sees it.

## Deploy checklist (from my-app)

```bash
cd ../my-app

# 1. Migrate existing users (dry run first)
node scripts/migrate-user-profiles.js
node scripts/migrate-user-profiles.js --apply

# 2. Deploy functions (OTP claims)
npm run deploy:functions   # or your usual functions deploy

# 3. Sync + deploy Firestore rules
npm run sync:firestore     # if you sync to provider repo
npm run deploy:firestore

# 4. Rebuild both apps — users must sign out and sign in again to refresh claims
```

## Provider app — already updated in ProviderApp-updated-main

- `lib/user/userProfileSchema.ts`
- `lib/provider/provider-stylist-auth.ts` — `ensureProviderUserBridge` → `providerProfile`
- `lib/auth/firebase-auth.ts` — reads `providerProfile` only
- `lib/auth/authentica-phone-auth.ts` — passes `app: 'provider'`
- `functions/src/createEmployee.ts` — writes `providerProfile`

## Optional follow-ups for customer app agent

1. Add Firestore index if needed: `users` collection, field `clientProfile.email` (for `checkEmailExists`).
2. Audit any screen that still reads `userProfile.stylistId` or root `name` after auth.
3. Update `docs/auth-otp.md` with `app: 'client'` requirement.
4. After deploy, test: stylist phone → customer app → must see empty name form, not salon profile.

## Do NOT

- Delete `stylistId` from existing docs without migration.
- Edit `firestore.rules` only in provider repo — canonical copy is **my-app** (run `npm run sync:firestore`).
