# Secure Storage Rules - Now That Upload Works!

Since your upload is working with simple rules, let's add security back!

## Current Simple Rules (Working but Not Secure)

```firestore
match /stylists/{allPaths=**} {
  allow read, write: if request.auth != null;
}
```

**Problems:**
- ❌ Any authenticated user can upload to ANY user's folder
- ❌ No file size limit
- ❌ No file type check
- ❌ Not secure!

## Secure Rules (Recommended)

Replace your current rules with these:

```firestore
rules_version = '2';

service firebase.storage {
  match /b/{bucket}/o {
    function isAuthenticated() {
      return request.auth != null;
    }
    
    // Stylist logo uploads - users can ONLY upload to their own folder
    match /stylists/logo/{userId}/{fileName} {
      allow read: if true;
      allow write: if isAuthenticated() && 
                      request.auth.uid == userId && 
                      request.resource.size < 5 * 1024 * 1024 && 
                      request.resource.contentType.matches('image/.*');
      allow delete: if isAuthenticated() && request.auth.uid == userId;
    }
    
    // Stylist image uploads - users can ONLY upload to their own folder
    match /stylists/image/{userId}/{fileName} {
      allow read: if true;
      allow write: if isAuthenticated() && 
                      request.auth.uid == userId && 
                      request.resource.size < 5 * 1024 * 1024 && 
                      request.resource.contentType.matches('image/.*');
      allow delete: if isAuthenticated() && request.auth.uid == userId;
    }
    
    // Existing files at root level - read only
    match /{fileName} {
      allow read: if true;
      allow write: if false;
      allow delete: if false;
    }
    
    // Default - deny all other writes
    match /{allPaths=**} {
      allow read: if true;
      allow write: if false;
    }
  }
}
```

## Security Features

✅ **User ownership:** Users can only upload to their own folder (`request.auth.uid == userId`)  
✅ **File size limit:** Maximum 5MB per file  
✅ **File type check:** Only image files allowed  
✅ **Read access:** Anyone can read (for displaying images)  
✅ **Delete protection:** Only owner can delete  

## Steps to Update

1. Go to Firebase Console → Storage → Rules
2. Replace all rules with the secure rules above
3. Click "Publish"
4. Test upload again (should still work!)

## Why Update?

**Current simple rules allow:**
- User A can upload to User B's folder ❌
- No size limits ❌
- Any file type ❌

**Secure rules enforce:**
- Users can only upload to their own folder ✅
- 5MB size limit ✅
- Only images ✅

## Test After Updating

After publishing secure rules:
1. Try uploading from your app
2. Should still work! ✅
3. Try uploading to wrong user's folder (should fail) ✅

---

**Update to secure rules to protect your Storage!**


