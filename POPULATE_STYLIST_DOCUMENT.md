# Populate Admin Stylist Document in Firestore

Since you've already created the document with ID `bhpMweuj3KQlVIyX8J97TLzZvkn1`, you need to populate it with the correct schema structure.

## Step 1: Go to Firestore Console

1. Open: https://console.firebase.google.com/project/jana-algurashi/firestore/databases/-default-/data
2. Click on the **`stylists`** collection
3. Click on document: **`bhpMweuj3KQlVIyX8J97TLzZvkn1`**

## Step 2: Add Required Fields

Add these fields (click "+ Add field" for each):

### Required Fields:

| Field Name | Type | Value |
|------------|------|-------|
| `id` | string | `bhpMweuj3KQlVIyX8J97TLzZvkn1` |
| `name` | string | `مديرة النظام` |
| `city` | string | `الرياض` |
| `serviceType` | string | `both` |
| `userId` | string | `bhpMweuj3KQlVIyX8J97TLzZvkn1` |
| `authUserId` | string | `bhpMweuj3KQlVIyX8J97TLzZvkn1` |
| `email` | string | `admin@yourdomain.com` |
| `phone` | string | `+966501234567` |

### Optional Fields (add later or leave empty):

| Field Name | Type | Value |
|------------|------|-------|
| `area` | string | (leave empty or set later) |
| `category` | string | (leave empty or set later) |
| `image` | string | (leave empty or set later) |
| `logo` | string | (leave empty or set later) |
| `coords` | map | (leave empty or set later) |
| `rating` | number | `0` |
| `reviews` | number | `0` |
| `bio` | string | (leave empty or set later) |
| `workingHours` | array | `[]` (empty array) |
| `contact` | map | Create map, then add:<br>- `whatsappNumber`: (string, leave empty)<br>- `instagramUrl`: (string, leave empty) |

## Step 3: Save

Click **"Update"** to save the document.

## Step 4: Verify

You should now have a document with the correct schema structure. The app will be able to:
- Read the stylist data
- Convert it to ProviderProfile format
- Display it in the profile page
- Save edits back to Firestore

## Next Steps

After populating the document:
1. ✅ Update the app code to use Firestore (we'll do this next)
2. ✅ Connect Firebase Auth
3. ✅ Test editing from the app
4. ✅ Verify changes reflect in Firestore



