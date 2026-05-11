# Simple Method: Copy Existing Stylist to Admin Auth ID

## Steps:

1. **Go to Firestore Console**
   - https://console.firebase.google.com/project/jana-algurashi/firestore/databases/-default-/data
   - Click on **`stylists`** collection

2. **Pick an Existing Stylist**
   - Click on one that has good data (e.g., "1", "2", etc.)
   - Note all the fields you see

3. **Delete the Empty Document (if you created it)**
   - If document `bhpMweuj3KQlVIyX8J97TLzZvkn1` exists but is empty
   - Delete it: Click on it → Click "..." menu → Delete

4. **Copy the Document**
   - **Option A: Rename (if Firebase allows)**
     - Some Firebase consoles allow renaming
     - Change document ID from "1" to `bhpMweuj3KQlVIyX8J97TLzZvkn1`
   
   - **Option B: Create New with Copied Data**
     - Create new document with ID: `bhpMweuj3KQlVIyX8J97TLzZvkn1`
     - Copy ALL fields from the existing stylist
     - **Update these fields:**
       - `id`: Change to `bhpMweuj3KQlVIyX8J97TLzZvkn1`
       - `userId`: Change to `bhpMweuj3KQlVIyX8J97TLzZvkn1`
       - `authUserId`: Change to `bhpMweuj3KQlVIyX8J97TLzZvkn1` (add if not exists)
       - `email`: Change to `admin@yourdomain.com`
       - `phone`: Update if needed

5. **Copy Services Subcollection**
   - In the original stylist document (e.g., "1")
   - Click on the **`services`** subcollection
   - For each service document:
     - Note all fields
     - Go to your new document (`bhpMweuj3KQlVIyX8J97TLzZvkn1`)
     - Click "Start collection" → name it `services`
     - Add document with same ID (service name)
     - Copy all fields

6. **Done!**
   - Your admin auth ID now has all the dummy data
   - The app will read from this document
   - Services subcollection is preserved (correct structure)

## Important Notes:

✅ **Services are a subcollection** - This is correct! The code doesn't write services as an array.  
✅ **All other data is preserved** - Images, working hours, team, contact, etc.  
✅ **Only ID and auth fields change** - Everything else stays the same.  

## Quick Checklist:

- [ ] Delete empty document (if exists)
- [ ] Copy all fields from existing stylist
- [ ] Update: `id`, `userId`, `authUserId`, `email`
- [ ] Copy `services` subcollection (each service document)
- [ ] Verify document structure



