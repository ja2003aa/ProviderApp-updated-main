# 🎯 SIMPLE: Replace Your Storage Rules

## What You Need to Do

**Replace ALL the current rules** with the secure rules below.

---

## 📋 Step 1: Copy These Rules

Copy **ALL** of this code (from `rules_version` to the last `}`):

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

---

## 📝 Step 2: Go to Firebase Console

1. Open: **https://console.firebase.google.com/project/jana-algurashi/storage**
2. Click the **"Rules"** tab at the top

---

## 🔄 Step 3: Replace Everything

1. **Select ALL** the old rules in the editor:
   - Click inside the editor
   - Press `Ctrl + A` (Windows) or `Cmd + A` (Mac) to select all
   - You should see all the text highlighted

2. **Delete** the old rules:
   - Press `Delete` or `Backspace` key
   - Editor should now be empty

3. **Paste** the new rules:
   - Press `Ctrl + V` (Windows) or `Cmd + V` (Mac)
   - You should now see the new secure rules

---

## ✅ Step 4: Verify It's Correct

Look for these key lines in the new rules:

✅ You should see:
- `function isAuthenticated()`
- `match /stylists/logo/{userId}/{fileName}` (userId is a path segment - this is the security!)
- `request.auth.uid == userId` (validates userId path segment matches authenticated user's UID)
- `match /stylists/image/{userId}/{fileName}` (same structure for images)

❌ You should NOT see:
- `allow read, write: if request.time < timestamp.date(2026, 1, 2);` (old rule)

---

## 🚀 Step 5: Publish

1. Look for the **"Publish"** button (usually top-right)
2. Click **"Publish"**
3. Wait for the success message: ✅ **"Rules published successfully"**

---

## 🎉 Done!

Your Storage is now secure! Users can only upload to their own paths.

---

## ❓ What Changed?

**OLD RULES (Insecure):**
```
allow read, write: if request.time < timestamp.date(2026, 1, 2);
```
- ✅ Anyone could upload/delete anything (until Jan 2, 2026)
- ❌ No security checks
- ❌ Users could upload to other users' folders

**NEW RULES (Secure):**
```
match /stylists/logo/{userId}/{fileName} {
  allow write: if isAuthenticated() && 
                  request.auth.uid == userId && // ✅ Security check!
                  ...
}
```
- ✅ Only authenticated users
- ✅ Users can ONLY upload to their own folder (userId path segment must match their UID)
- ✅ File size limit (5MB)
- ✅ Only image files allowed
- ✅ Uses path segments (more reliable than regex matching)

---

**That's it! Simple as 1-2-3-4-5!** 🎯

