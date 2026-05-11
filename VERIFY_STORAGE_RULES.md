# Verify Storage Rules are Working

The "storage/unknown" error usually means **Storage rules are not matching the upload path**.

## Quick Test: Use Simple Rules First

To verify Storage is working, temporarily use these **simple test rules**:

```firestore
rules_version = '2';

service firebase.storage {
  match /b/{bucket}/o {
    // TEST RULES - Allow any authenticated user to upload anywhere
    match /{allPaths=**} {
      allow read, write: if request.auth != null;
    }
  }
}
```

**Steps:**
1. Copy the test rules above
2. Go to Firebase Console → Storage → Rules
3. Paste and **Publish**
4. Try uploading from the app
5. **If it works**: The issue is with the path matching in your rules
6. **If it doesn't work**: The issue is with authentication or Storage setup

## After Test Rules Work

Once the simple rules work, replace with the correct secure rules:

```firestore
rules_version = '2';

service firebase.storage {
  match /b/{bucket}/o {
    function isAuthenticated() {
      return request.auth != null;
    }
    
    match /stylists/logo/{userId}/{fileName} {
      allow read: if true;
      allow write: if isAuthenticated() && 
                      request.auth.uid == userId && 
                      request.resource.size < 5 * 1024 * 1024 && 
                      request.resource.contentType.matches('image/.*');
      allow delete: if isAuthenticated() && request.auth.uid == userId;
    }
    
    match /stylists/image/{userId}/{fileName} {
      allow read: if true;
      allow write: if isAuthenticated() && 
                      request.auth.uid == userId && 
                      request.resource.size < 5 * 1024 * 1024 && 
                      request.resource.contentType.matches('image/.*');
      allow delete: if isAuthenticated() && request.auth.uid == userId;
    }
    
    match /{allPaths=**} {
      allow read, write: if false;
    }
  }
}
```

## Common Issues

### Issue 1: Rules Not Published
**Symptom**: Upload fails with "storage/unknown"
**Fix**: Make sure you clicked "Publish" after pasting rules

### Issue 2: Path Mismatch
**Symptom**: Upload fails even with test rules
**Fix**: Check the upload path in console logs - should be `stylists/logo/{uid}/{filename}.jpg`

### Issue 3: Authentication Token
**Symptom**: Works with test rules but not secure rules
**Fix**: Logout and login again, then try

### Issue 4: Rules Syntax Error
**Symptom**: Rules won't publish (red error in editor)
**Fix**: Check for typos, missing braces, incorrect syntax

## Verify Your Setup

1. ✅ **Storage Rules Published?**
   - Go to Firebase Console → Storage → Rules
   - Check "Last published" timestamp
   - Should be very recent

2. ✅ **Path Structure Correct?**
   - Code creates: `stylists/logo/{userId}/{timestamp}.jpg`
   - Rules match: `stylists/logo/{userId}/{fileName}`
   - These should match!

3. ✅ **User Authenticated?**
   - Check app is logged in
   - UID should be: `bhpMweuj3KQlVIyX8J97TLzZvkn1`
   - Check console logs for "User UID"

4. ✅ **Storage Bucket Correct?**
   - Should be: `jana-algurashi.appspot.com`
   - Check in `lib/firebase.ts`

## Next Steps

1. Try the **test rules** first to verify Storage works
2. If test rules work, switch to **secure rules**
3. Check console logs for the exact path being used
4. Verify the path matches the rules exactly


