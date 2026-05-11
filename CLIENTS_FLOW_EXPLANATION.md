# Clients Flow Explanation

## 📍 Where Clients Are Saved

**Firestore Collection:** `clients`

**Document ID Format:** `${stylistId}_${phoneE164}`

**Example:** If stylistId = `bhpMweuj3KQlVIyX8J97TLzZvkn1` and phone = `0501234567`
- Phone normalized to E164: `+966501234567`
- Document ID: `bhpMweuj3KQlVIyX8J97TLzZvkn1_966501234567`

**Document Structure:**
```typescript
{
  stylistId: "bhpMweuj3KQlVIyX8J97TLzZvkn1",  // Required: Salon/Provider ID
  phoneE164: "+966501234567",                 // Required: Normalized phone
  nameSnapshot: "نورة مالك",                  // Required: Cached name
  userId: "abc123...",                        // Optional: User ID if registered
  source: "registered",                      // "manual" or "registered"
  email: "...",
  city: "...",
  district: "...",
  totalVisits: 0,
  totalMoneySpent: 0,
  // ... other fields
}
```

---

## 🔄 Flow 1: Loading Existing Bookings → Auto-Create Clients

**When:** Calendar screen loads and finds bookings

**Steps:**
1. Calendar loads bookings from `bookings` collection
2. For each booking, extract `userId` (client who booked)
3. Fetch user info from `users` collection using `userId`
4. **AUTOMATICALLY** upsert client in `clients` collection:
   - Document ID: `${stylistId}_${phoneE164}`
   - `userId` = booking's userId
   - `source` = "registered"
   - `nameSnapshot` = from users collection

**Code Location:** `lib/calendar/firebase.ts` → `subscribeToBookings()` function

**Console Logs to Look For:**
```
👤 Fetching user info from users collection for 2 users...
   ✓ Fetched user [userId]: { name: "...", phone: "..." }
   🔄 Upserting client for user [userId] (phone: [phone], stylistId: [stylistId])...
   ✅ Client upserted for user [userId]
```

---

## 🔄 Flow 2: Manual Client Creation (Admin Adds Client)

**When:** Admin clicks "عميلة جديدة" in Clients page

**Steps:**
1. Admin fills form (name, phone, etc.)
2. Click "حفظ"
3. System calls `clientsFirebaseApi.upsertClient()`:
   - Document ID: `${stylistId}_${phoneE164}`
   - `userId` = `null` (not a registered user)
   - `source` = "manual"
   - `nameSnapshot` = from form

**Code Location:** `app/clients.tsx` → `AddClientModal` → `onSubmit`

**Console Logs to Look For:**
```
💾 Creating client: { stylistId: "...", phone: "...", name: "...", source: "manual" }
🔄 Upserting client: { clientId: "[stylistId]_[phone]", ... }
✅ Client upserted to Firestore: { ... }
✅ Client created successfully: { id: "...", ... }
```

---

## 🔄 Flow 3: New Booking Created → Auto-Create/Update Client

**When:** Admin creates a new booking in Calendar

**Steps:**
1. Admin creates booking with `clientId` (userId from users collection)
2. Booking saved to `bookings` collection
3. Calendar's real-time listener detects new booking
4. **AUTOMATICALLY** upsert client (same as Flow 1)

**Code Location:** `lib/calendar/firebase.ts` → `subscribeToBookings()` → onSnapshot callback

---

## 🔄 Flow 4: Loading Clients List

**When:** User opens "العميلات" page

**Steps:**
1. Load `stylistId` from provider profile
2. Query `clients` collection: `where('stylistId', '==', stylistId)`
3. Display all clients for this salon

**Code Location:** `app/clients.tsx` → `load()` function

**Console Logs to Look For:**
```
📥 Loading provider profile to get stylistId...
✅ Got stylistId from profile: [stylistId]
🔄 Loading clients for stylistId: [stylistId]
✅ Loaded clients: X clients
```

---

## ❓ Do You Need to Submit a New Booking?

**NO!** If you already have bookings, the system should automatically create clients when:
1. Calendar screen loads (Flow 1)
2. You navigate to Calendar page

**BUT** if clients are not showing:
1. **Check Console** - Look for the logs above
2. **Verify stylistId** - Make sure it's loaded correctly
3. **Check Firestore** - Go to Firebase Console → Firestore → `clients` collection
4. **Try refreshing Calendar** - Go to Calendar page to trigger Flow 1

---

## 🔍 How to Debug

### Step 1: Check Console Logs
Look for these logs when opening Calendar:
```
👤 Fetching user info from users collection for X users...
   🔄 Upserting client for user [userId]...
   ✅ Client upserted for user [userId]
```

### Step 2: Check Firestore Console
1. Go to [Firebase Console](https://console.firebase.google.com/)
2. Select your project
3. Go to Firestore Database
4. Open `clients` collection
5. Look for documents with ID format: `[stylistId]_[phone]`

### Step 3: Check stylistId
In Clients page console, look for:
```
✅ Got stylistId from profile: [your-stylist-id]
🔄 Loading clients for stylistId: [your-stylist-id]
```

### Step 4: Verify Bookings Have userId
In Firestore `bookings` collection, check that bookings have `userId` field (the client who booked).

---

## 🚨 Common Issues

### Issue 1: No clients showing
**Possible causes:**
- `stylistId` not loaded (check console)
- No bookings with `userId` field
- Firestore query failing (check console errors)

### Issue 2: Clients not auto-created from bookings
**Possible causes:**
- Calendar not loaded yet (go to Calendar page)
- Bookings don't have `userId` field
- User not found in `users` collection

### Issue 3: Wrong stylistId
**Solution:** Check that `providerFirebaseApi.getProfile()` returns correct `id`

---

## ✅ Quick Test

1. **Open Calendar page** - This triggers Flow 1
2. **Check Console** - Should see client upsert logs
3. **Open Clients page** - Should see clients listed
4. **Check Firestore** - Should see documents in `clients` collection
