# Copy Existing Stylist to Admin Auth ID

This is much simpler! We'll copy an existing stylist document (like "1" or "2") to your admin auth ID.

## Step 1: Choose an Existing Stylist

1. Go to: https://console.firebase.google.com/project/jana-algurashi/firestore/databases/-default-/data
2. Click on **`stylists`** collection
3. Pick one of the existing documents (e.g., "1", "2", "3", etc.)
4. Click on it to view its data

## Step 2: Copy the Document

1. While viewing the existing stylist document (e.g., "1")
2. **Option A: Export/Import (if available)**
   - Use the export/import feature if Firebase Console has it
   
3. **Option B: Manual Copy (Recommended)**
   - Note down all the field names and values from the existing document
   - Create a new document with ID: `bhpMweuj3KQlVIyX8J97TLzZvkn1`
   - Copy all fields EXCEPT:
     - Change `id` field to: `bhpMweuj3KQlVIyX8J97TLzZvkn1`
     - Add/Update `userId`: `bhpMweuj3KQlVIyX8J97TLzZvkn1`
     - Add/Update `authUserId`: `bhpMweuj3KQlVIyX8J97TLzZvkn1`
     - Update `email`: `admin@yourdomain.com`
     - Update `phone`: (your phone if different)

## Step 3: Copy Services Subcollection (Important!)

Services are stored as a **subcollection**, not an array field!

1. In the existing stylist document (e.g., "1"), look for the **`services`** subcollection
2. Click on it to see the service documents
3. For each service document:
   - Click on the service document
   - Note all fields (name, group, price, duration, image, description, etc.)
   - Go to your new document (`bhpMweuj3KQlVIyX8J97TLzZvkn1`)
   - Click "Start collection" → name it `services`
   - Create a new document with the same document ID (service name)
   - Copy all the fields

## Step 4: Verify

Your new document should have:
- ✅ All the same fields as the original (with updated id, userId, authUserId, email)
- ✅ All services in the `services` subcollection
- ✅ Any other subcollections (reviews, promoCodes, etc.) if needed

## Quick Method (Using Firebase Console UI)

1. Open the existing stylist document (e.g., "1")
2. Copy all field values (you might need to do this field by field)
3. Create new document: `bhpMweuj3KQlVIyX8J97TLzZvkn1`
4. Paste all fields
5. Update: `id`, `userId`, `authUserId`, `email`
6. Copy the `services` subcollection manually

## Notes

- Services are a **subcollection**, so they need to be copied separately
- The document structure stays the same, just the ID and auth fields change
- All existing data (images, working hours, team, etc.) will be preserved
- You can delete the old document ID ("1") later if you want, or keep it for testing



