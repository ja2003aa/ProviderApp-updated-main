# Create Admin Stylist Document in Firestore

## Step 1: Get Firebase Auth UID

1. Go to [Firebase Console](https://console.firebase.google.com/project/jana-algurashi/authentication/users)
2. Navigate to **Authentication → Users**
3. Find the user: **admin@yourdomain.com**
4. Click on the user to see details
5. **Copy the User UID** (it looks like: `abc123xyz456...`)

## Step 2: Create Stylist Document

Run the script with the UID:

```bash
npx ts-node scripts/create-admin-stylist.ts <YOUR_FIREBASE_AUTH_UID>
```

**Example:**
```bash
npx ts-node scripts/create-admin-stylist.ts abc123xyz456def789
```

## What the Script Does

✅ **Creates a NEW document** in the `stylists` collection  
✅ **Uses the Firebase Auth UID as the document ID**  
✅ **Links the stylist to the admin user** via `userId` and `authUserId` fields  
✅ **WILL NOT overwrite** any existing stylist documents  
✅ **Initial profile** with basic admin information (can be edited later in the app)

## After Running the Script

1. ✅ The stylist document will be created in Firestore
2. ✅ You can view it in Firebase Console → Firestore → `stylists` collection
3. ✅ You can now log in to the app and edit the profile
4. ✅ All edits will be saved to Firestore automatically

## Next Steps

After creating the document, you'll need to:

1. **Update the app code** to use Firestore instead of mock data
2. **Connect Firebase Auth** so the app knows which stylist to load
3. **Test editing** the profile from the app

## Important Notes

⚠️ **The script will NOT overwrite existing documents**  
⚠️ **If the document already exists, the script will exit with an error**  
⚠️ **All existing stylists (1, 2, 3, etc.) are preserved for testing**



