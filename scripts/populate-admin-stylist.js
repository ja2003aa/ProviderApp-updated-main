"use strict";
/**
 * Script to populate admin stylist document with correct schema structure
 *
 * This script updates the existing stylist document (bhpMweuj3KQlVIyX8J97TLzZvkn1)
 * with the correct schema structure based on STYLIST_SCHEMA.md
 *
 * Run from Firebase Console manually or use this as reference
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.adminStylistData = void 0;
// This is a reference script - actual creation should be done in Firebase Console
// due to Firestore security rules requiring authentication
exports.adminStylistData = {
    id: 'bhpMweuj3KQlVIyX8J97TLzZvkn1',
    name: 'مديرة النظام',
    area: null, // Can be set later
    city: 'الرياض', // Default city
    category: null, // Can be set later
    image: null,
    logo: null,
    coords: null, // Can be set later
    serviceType: 'both', // Default to both home and at location
    rating: 0,
    reviews: 0,
    deliveryFee: null,
    depositPercent: null,
    bookingAdvanceMonths: null,
    scheduleTemplate: null,
    workingHours: [],
    team: [],
    contact: {
        whatsappNumber: null,
        instagramUrl: null,
    },
    userId: 'bhpMweuj3KQlVIyX8J97TLzZvkn1',
    authUserId: 'bhpMweuj3KQlVIyX8J97TLzZvkn1',
    email: 'admin@yourdomain.com',
    phone: '+966501234567',
    bio: null,
};
/**
 * Instructions for manual creation in Firebase Console:
 *
 * 1. Go to: https://console.firebase.google.com/project/jana-algurashi/firestore/databases/-default-/data
 * 2. Click on "stylists" collection
 * 3. Click on document ID: bhpMweuj3KQlVIyX8J97TLzZvkn1 (if it exists) or create new
 * 4. Add/Update these fields:
 *
 * Required fields (minimum):
 * - id (string): bhpMweuj3KQlVIyX8J97TLzZvkn1
 * - name (string): مديرة النظام
 * - city (string): الرياض
 * - serviceType (string): both
 * - userId (string): bhpMweuj3KQlVIyX8J97TLzZvkn1
 * - authUserId (string): bhpMweuj3KQlVIyX8J97TLzZvkn1
 * - email (string): admin@yourdomain.com
 * - phone (string): +966501234567
 *
 * Optional fields (can add later):
 * - area, category, image, logo, coords, rating, reviews, deliveryFee,
 *   depositPercent, bookingAdvanceMonths, scheduleTemplate, workingHours,
 *   team, contact, bio
 */
