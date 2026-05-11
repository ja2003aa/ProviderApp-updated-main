# Fix 404 Error - Storage Rules Not Matching

The **HTTP 404** error means Firebase Storage rules don't match your upload path.

## The Problem

Your app is uploading to: `stylists/logo/{userId}/{filename}.jpg`

But your Storage rules might not match this path structure.

## The Fix

### Step 1: Go to Firebase Console

1. Open: **https://console.firebase.google.com/project/jana-algurashi/storage**
2. Click the **"Rules"** tab

### Step 2: Check Current Rules

Look at your current rules. Do they show:

```firestore
match /stylists/logo/{userId}/{fileName} {
```

OR do they show something like:

```firestore
match /stylists/logo/{fileName} {
```

OR something else entirely?

### Step 3: Replace with These EXACT Rules

Copy and paste these rules (replace everything):

```firestore
rules_version = '2';

service firebase.storage {
  match /b/{bucket}/o {
    // Helper function to check if user is authenticated
    function isAuthenticated() {
      return request.auth != null;
    }
    
    // Stylist logo uploads - users can ONLY upload to their own folder
    // Path structure: stylists/logo/{userId}/{fileName}
    // Security: userId path segment MUST match the authenticated user's UID
    match /stylists/logo/{userId}/{fileName} {
      // Allow read to anyone (for displaying logos)
      allow read: if true;
      
      // STRICT: Only allow write if:
      // 1. User is authenticated
      // 2. The userId path segment matches their auth.uid (CRITICAL SECURITY CHECK)
      // 3. File size is under 5MB
      // 4. File is an image
      allow write: if isAuthenticated() && 
                      request.auth.uid == userId && // ENFORCE: Path must match user's UID
                      request.resource.size < 5 * 1024 * 1024 && // Max 5MB
                      request.resource.contentType.matches('image/.*');
      
      // Allow delete only by the owner
      allow delete: if isAuthenticated() && request.auth.uid == userId;
    }
    
    // Stylist image uploads - users can ONLY upload to their own folder
    // Path structure: stylists/image/{userId}/{fileName}
    // Security: userId path segment MUST match the authenticated user's UID
    match /stylists/image/{userId}/{fileName} {
      // Allow read to anyone (for displaying images)
      allow read: if true;
      
      // STRICT: Only allow write if:
      // 1. User is authenticated
      // 2. The userId path segment matches their auth.uid (CRITICAL SECURITY CHECK)
      // 3. File size is under 5MB
      // 4. File is an image
      allow write: if isAuthenticated() && 
                      request.auth.uid == userId && // ENFORCE: Path must match user's UID
                      request.resource.size < 5 * 1024 * 1024 && // Max 5MB
                      request.resource.contentType.matches('image/.*');
      
      // Allow delete only by the owner
      allow delete: if isAuthenticated() && request.auth.uid == userId;
    }
    
    // Default rule - deny all other access
    match /{allPaths=**} {
      allow read, write: if false;
    }
  }
}
```

### Step 4: CRITICAL - Click "Publish"

After pasting, you **MUST** click the **"Publish"** button!

Wait for confirmation: ✅ "Rules published successfully"

### Step 5: Verify Rules Match

After publishing, check that the rules show:
- ✅ `match /stylists/logo/{userId}/{fileName}` (with TWO path segments: userId AND fileName)
- ✅ `request.auth.uid == userId` (this checks ownership)

### Step 6: Test Again

1. Go back to your app
2. Try uploading an image
3. Check the console - you should see success!

## Why This Happened

The 404 error occurs when:
- ❌ Rules don't match the upload path
- ❌ Rules weren't published
- ❌ Rules are using old format without `{userId}` segment

Your upload path is: `stylists/logo/bhpMweuj3KQlVIyX8J97TLzZvkn1/1767834789097.jpg`

This has **TWO segments** after `stylists/logo`:
1. `bhpMweuj3KQlVIyX8J97TLzZvkn1` (userId)
2. `1767834789097.jpg` (fileName)

So your rules **MUST** have: `match /stylists/logo/{userId}/{fileName}`

## Quick Test (If Still Not Working)

If it still doesn't work, try these **temporary test rules** first:

```firestore
rules_version = '2';

service firebase.storage {
  match /b/{bucket}/o {
    match /{allPaths=**} {
      allow read, write: if request.auth != null;
    }
  }
}
```

**If this works**, then switch back to the secure rules above.
**If this doesn't work**, the issue is with authentication or Storage setup.


