# Troubleshooting Storage Upload "Unknown Error"

If you're getting `storage/unknown` error, follow these steps:

## Step 1: Verify Storage Rules are Deployed

1. Go to: https://console.firebase.google.com/project/jana-algurashi/storage
2. Click **"Rules"** tab
3. Verify you see these rules (with path segments `{userId}/{fileName}`):
   ```firestore
   match /stylists/logo/{userId}/{fileName} {
     allow write: if isAuthenticated() && 
                     request.auth.uid == userId && ...
   }
   ```
4. Check the **"Last published"** timestamp - it should be recent
5. If rules look old or different, **re-publish** them

## Step 2: Check Console Logs

After the improved error logging, check your terminal/console for:

```
=== UPLOAD DETAILS ===
Upload path: stylists/logo
Full Storage path: stylists/logo/{your-uid}/{timestamp}.jpg
User UID: {your-uid}
```

And look for:
```
========== UPLOAD ERROR DETAILS ==========
Server response: ...
```

**Share these logs** - they'll show the exact error.

## Step 3: Verify Authentication

1. Make sure you're logged in to the app
2. Check that your Firebase Auth UID matches:
   - Go to: https://console.firebase.google.com/project/jana-algurashi/authentication/users
   - Find your admin user
   - Copy the UID
   - It should match: `bhpMweuj3KQlVIyX8J97TLzZvkn1`

## Step 4: Test with Simple Rules (Temporary)

If still not working, try these **temporary test rules** to verify Storage is working:

```firestore
rules_version = '2';

service firebase.storage {
  match /b/{bucket}/o {
    // TEMPORARY TEST RULES - REMOVE AFTER TESTING!
    match /stylists/{allPaths=**} {
      allow read, write: if request.auth != null;
    }
    
    // Default deny
    match /{allPaths=**} {
      allow read, write: if false;
    }
  }
}
```

**If this works**, the issue is with the path segment matching.
**If this doesn't work**, the issue is with authentication or Storage setup.

## Step 5: Common Issues

### Issue: Rules not matching path
**Solution:** Verify the path in code matches rules:
- Code creates: `stylists/logo/{uid}/{timestamp}.jpg`
- Rules expect: `stylists/logo/{userId}/{fileName}` ✅

### Issue: Auth token expired
**Solution:** 
- Logout and login again
- Restart the app

### Issue: Storage bucket not initialized
**Solution:** Check `lib/firebase.ts` has:
```typescript
export const storage = getStorage(app);
```

### Issue: Network/CORS errors
**Solution:** 
- Check internet connection
- Try on different network
- Clear app cache: `npx expo start -c`

## Step 6: Manual Test in Firebase Console

1. Go to: https://console.firebase.google.com/project/jana-algurashi/storage
2. Click **"Files"** tab
3. Try manually creating folder: `stylists/logo/{your-uid}/`
4. Try uploading a test file there
5. If this works, the issue is in the app code
6. If this fails, the issue is with Storage rules or permissions

## Next Steps

After following these steps:
1. **Share the console logs** (the detailed error output)
2. **Share the Storage rules** (screenshot or copy)
3. **Share the upload path** (from console logs)
4. **Share the user UID** (from console logs)

This will help identify the exact issue!


