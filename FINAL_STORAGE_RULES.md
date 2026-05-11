# Final Storage Rules - MUST COPY EXACTLY

## The Exact Rules to Paste in Firebase Console

Go to: **Firebase Console → Storage → Rules**

**Replace EVERYTHING** with these exact rules:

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
    
    match /{fileName} {
      allow read: if true;
      allow write: if false;
      allow delete: if false;
    }
    
    match /{allPaths=**} {
      allow read: if true;
      allow write: if false;
    }
  }
}
```

## Critical Steps

1. **Copy ALL the rules above** (from `rules_version` to the last `}`)
2. **In Firebase Console**, select ALL existing rules (Ctrl+A / Cmd+A)
3. **Delete** the old rules
4. **Paste** the new rules
5. **Click "Publish"** button
6. **Wait for** "Rules published successfully" message
7. **Verify** the rules show `match /stylists/logo/{userId}/{fileName}`

## Test in Rules Playground

After publishing, test with:

1. **Simulation type**: `write` (NOT "read" or "get")
2. **Location path**: `stylists/logo/bhpMweuj3KQlVIyX8J97TLzZvkn1/test.jpg`
3. **Authenticated**: ON (checked)
4. **Firebase UID**: `bhpMweuj3KQlVIyX8J97TLzZvkn1` (fill this in!)
5. **Click "Run"**

**Expected result**: ✅ "Simulated write allowed"

If you see "Denied", the rules don't match - double-check you pasted them correctly.

## Why 404 Error?

HTTP 404 from Storage usually means:
- Rules don't match the path structure
- Rules weren't published
- Path format is wrong

Since your path is correct (`stylists/logo/bhpMweuj3KQlVIyX8J97TLzZvkn1/1767840937218.jpg`), the issue is likely that the rules aren't matching or weren't published correctly.

## Quick Checklist

- [ ] Copied the exact rules above
- [ ] Pasted into Firebase Console Rules editor
- [ ] Clicked "Publish" button
- [ ] Saw "Rules published successfully"
- [ ] Tested "write" in Rules Playground
- [ ] Got "Simulated write allowed"


