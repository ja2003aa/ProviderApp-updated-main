"use strict";
/**
 * Phone number normalization utilities
 * Converts phone numbers to E164 format for consistent storage
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.normalizeToE164 = normalizeToE164;
exports.getClientId = getClientId;
/**
 * Normalize phone number to E164 format
 * E164 format: +[country code][number] (e.g., +966501234567)
 *
 * @param phone - Phone number in any format
 * @returns E164 formatted phone number (e.g., +966501234567)
 */
function normalizeToE164(phone) {
    if (!phone)
        return '';
    // Remove all non-digit characters except +
    let cleaned = phone.replace(/[^\d+]/g, '');
    // Remove leading + if present (we'll add it back)
    const hasPlus = cleaned.startsWith('+');
    if (hasPlus) {
        cleaned = cleaned.substring(1);
    }
    // Handle Saudi Arabia numbers (966)
    // If starts with 0, replace with 966
    if (cleaned.startsWith('0')) {
        cleaned = '966' + cleaned.substring(1);
    }
    // If starts with 966, keep it
    else if (!cleaned.startsWith('966')) {
        // If it's a 9-digit number (Saudi mobile), add 966
        if (cleaned.length === 9) {
            cleaned = '966' + cleaned;
        }
        // If it's a 10-digit number starting with 5 (Saudi mobile), add 966
        else if (cleaned.length === 10 && cleaned.startsWith('5')) {
            cleaned = '966' + cleaned;
        }
    }
    // Add + prefix
    return '+' + cleaned;
}
/**
 * Get deterministic client ID from stylistId and phone
 * Format: ${stylistId}_${phoneE164}
 *
 * @param stylistId - Provider/salon ID
 * @param phone - Phone number (will be normalized)
 * @returns Deterministic client ID
 */
function getClientId(stylistId, phone) {
    const phoneE164 = normalizeToE164(phone);
    // Remove + from phoneE164 for use in document ID (Firestore doesn't allow + in IDs)
    const phoneForId = phoneE164.replace(/\+/g, '');
    return `${stylistId}_${phoneForId}`;
}
