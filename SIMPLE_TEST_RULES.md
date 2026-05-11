# Simple Test Rules - No Restrictions

## Very Simple Rules to Test

Copy these SIMPLE rules to Firebase Console:

```firestore
rules_version = '2';

service firebase.storage {
  match /b/{bucket}/o {
    // VERY SIMPLE: Allow authenticated users to upload anywhere in stylists folder
    match /stylists/{allPaths=**} {
      allow read, write: if request.auth != null;
    }
    
    // Allow read to existing files at root
    match /{fileName} {
      allow read: if true;
      allow write: if false;
    }
  }
}
```

## What These Rules Do

- ✅ **Any authenticated user** can upload to `stylists/` folder
- ✅ **No size limit** check
- ✅ **No file type** check
- ✅ **No user ID** check
- ✅ **Very simple** - just checks if user is logged in

## Steps to Test

1. **Go to Firebase Console → Storage → Rules**
2. **Replace ALL rules** with the simple rules above
3. **Click "Publish"**
4. **Wait for** "Rules published successfully"
5. **Try uploading** from your app

## Expected Result

**If upload works:**
- ✅ Rules were the problem
- ✅ Now we know it's the strict rules causing issues
- ✅ We can add restrictions back one by one

**If upload still fails:**
- ❌ Rules are NOT the problem
- ❌ Issue is something else (auth, network, etc.)

## After Testing

Once you confirm upload works with simple rules, we can:
1. Add back user ID check: `request.auth.uid == userId`
2. Add back file size check: `request.resource.size < 5 * 1024 * 1024`
3. Add back file type check: `request.resource.contentType.matches('image/.*')`

But first, let's see if simple rules work!


