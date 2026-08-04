"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.requestImagePermissions = requestImagePermissions;
exports.pickImage = pickImage;
exports.validateImageSize = validateImageSize;
exports.uploadImage = uploadImage;
exports.deleteImage = deleteImage;
exports.formatFileSize = formatFileSize;
const ImagePicker = __importStar(require("expo-image-picker"));
const storage_1 = require("firebase/storage");
const firebase_1 = require("../firebase");
const firebase_2 = require("../firebase");
const FileSystem = __importStar(require("expo-file-system/legacy"));
const MAX_IMAGE_SIZE = 5 * 1024 * 1024; // 5MB in bytes
/**
 * Request camera and media library permissions
 */
async function requestImagePermissions() {
    const { status: cameraStatus } = await ImagePicker.requestCameraPermissionsAsync();
    const { status: mediaStatus } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (cameraStatus !== 'granted' || mediaStatus !== 'granted') {
        return false;
    }
    return true;
}
/**
 * Pick an image from the device
 */
async function pickImage(allowsEditing = true, aspect = [1, 1]) {
    const hasPermission = await requestImagePermissions();
    if (!hasPermission) {
        throw new Error('Permission to access camera roll is required!');
    }
    const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing,
        aspect,
        quality: 0.8,
    });
    if (result.canceled || !result.assets || result.assets.length === 0) {
        return null;
    }
    return result.assets[0].uri;
}
/**
 * Get file size from URI
 */
async function getFileSize(uri) {
    const fileInfo = await FileSystem.getInfoAsync(uri);
    if (fileInfo.exists && 'size' in fileInfo) {
        return fileInfo.size;
    }
    return 0;
}
/**
 * Check if image size is within limit
 */
async function validateImageSize(uri) {
    const size = await getFileSize(uri);
    return {
        valid: size <= MAX_IMAGE_SIZE,
        size,
        maxSize: MAX_IMAGE_SIZE,
    };
}
/**
 * Upload image to Firebase Storage
 * @param imageUri - Local URI of the image
 * @param path - Storage path (e.g., 'stylists/logo' or 'stylists/image')
 * @returns Download URL of the uploaded image
 */
async function uploadImage(imageUri, path) {
    try {
        // Validate image size
        const validation = await validateImageSize(imageUri);
        if (!validation.valid) {
            const sizeMB = (validation.size / (1024 * 1024)).toFixed(2);
            const maxMB = (validation.maxSize / (1024 * 1024)).toFixed(2);
            throw new Error(`حجم الصورة ${sizeMB} MB يتجاوز الحد الأقصى ${maxMB} MB`);
        }
        // Wait for auth to be ready and get current user
        // Use onAuthStateChanged to wait for auth if needed
        let user = firebase_2.auth.currentUser;
        if (!user) {
            // Wait a bit for auth to initialize
            await new Promise(resolve => setTimeout(resolve, 500));
            user = firebase_2.auth.currentUser;
            if (!user) {
                throw new Error('المستخدم غير مسجل الدخول. يرجى تسجيل الدخول أولاً');
            }
        }
        // Verify user has valid token
        console.log('Current user UID:', user.uid);
        console.log('User email:', user.email);
        // Convert URI to blob first to detect actual image format
        const response = await fetch(imageUri);
        if (!response.ok) {
            throw new Error(`فشل قراءة الصورة: ${response.statusText}`);
        }
        const blob = await response.blob();
        // Check blob size
        if (blob.size > MAX_IMAGE_SIZE) {
            throw new Error(`حجم الصورة كبير جداً`);
        }
        // Detect image format from blob type or URI
        // Get the actual content type from the blob
        const contentType = blob.type || 'image/jpeg';
        // Map content types to file extensions
        const getFileExtension = (mimeType) => {
            const typeMap = {
                'image/jpeg': 'jpg',
                'image/jpg': 'jpg',
                'image/png': 'png',
                'image/gif': 'gif',
                'image/webp': 'webp',
                'image/heic': 'heic',
                'image/heif': 'heif',
            };
            return typeMap[mimeType.toLowerCase()] || 'jpg'; // Default to jpg if unknown
        };
        const fileExtension = getFileExtension(contentType);
        // Create unique filename with correct extension
        // Path structure: stylists/logo/{userId}/{timestamp}.{extension}
        // This structure works better with Firebase Storage security rules
        const timestamp = Date.now();
        const filename = `${timestamp}.${fileExtension}`;
        const fullPath = `${path}/${user.uid}/${filename}`; // User ID as folder segment
        console.log('=== UPLOAD DETAILS ===');
        console.log('Upload path:', path);
        console.log('Full Storage path:', fullPath);
        console.log('User UID:', user.uid);
        console.log('Filename:', filename);
        console.log('Original blob type:', blob.type);
        console.log('Detected content type:', contentType);
        console.log('File extension:', fileExtension);
        // Create storage reference
        const storageRef = (0, storage_1.ref)(firebase_1.storage, fullPath);
        // Get auth token to ensure user is authenticated
        console.log('Getting auth token...');
        try {
            const token = await user.getIdToken();
            console.log('Auth token obtained:', token ? 'Yes (length: ' + token.length + ')' : 'No');
            if (token) {
                console.log('Token preview:', token.substring(0, 20) + '...');
            }
        }
        catch (tokenError) {
            console.error('Error getting auth token:', tokenError);
            throw new Error('فشل الحصول على رمز المصادقة. يرجى تسجيل الدخول مرة أخرى');
        }
        // Verify storage reference and bucket
        try {
            // Try multiple ways to get bucket name
            const bucketName = firebase_1.storage._location?.bucket ||
                firebase_1.storage.bucket ||
                firebase_1.storage._delegate?._host ||
                'unknown';
            console.log('Storage bucket:', bucketName);
            console.log('Storage instance:', firebase_1.storage ? 'Initialized' : 'NOT initialized');
            console.log('Expected path structure: stylists/logo/{userId}/{filename}');
            // Verify the storage reference
            console.log('Storage ref created:', storageRef ? 'Yes' : 'No');
            console.log('Storage ref path:', storageRef?._location?.path_ || 'unknown');
        }
        catch (e) {
            console.log('Could not get bucket info:', e);
        }
        // Upload to Firebase Storage
        console.log('Starting upload...');
        console.log('Storage path:', fullPath);
        console.log('Blob size:', blob.size, 'bytes');
        console.log('Content type to upload:', contentType);
        console.log('User UID for auth check:', user.uid);
        console.log('Path matches pattern? stylists/logo/{userId}/{fileName}:', fullPath.startsWith('stylists/logo/'));
        await (0, storage_1.uploadBytes)(storageRef, blob, {
            contentType: contentType,
        });
        console.log('Upload successful, getting download URL...');
        // Get download URL
        const downloadURL = await (0, storage_1.getDownloadURL)(storageRef);
        console.log('Download URL:', downloadURL);
        return downloadURL;
    }
    catch (error) {
        console.error('========== UPLOAD ERROR DETAILS ==========');
        console.error('Error type:', typeof error);
        console.error('Error code:', error?.code);
        console.error('Error message:', error?.message);
        console.error('Error name:', error?.name);
        // Try to extract all possible error properties
        console.error('Error keys:', Object.keys(error || {}));
        // Check nested properties that Firebase errors might have
        if (error?.customData) {
            console.error('Custom data:', error.customData);
        }
        if (error?.serverResponse) {
            console.error('Server response:', error.serverResponse);
        }
        if (error?.serverResponseText) {
            console.error('Server response text:', error.serverResponseText);
        }
        if (error?.status) {
            console.error('HTTP status:', error.status);
        }
        if (error?.statusText) {
            console.error('HTTP status text:', error.statusText);
        }
        // Try to stringify the whole error (may not work for all errors)
        try {
            console.error('Full error JSON:', JSON.stringify(error, Object.getOwnPropertyNames(error), 2));
        }
        catch (e) {
            console.error('Could not stringify error:', e);
        }
        console.error('Full error object:', error);
        console.error('==========================================');
        // Provide user-friendly error messages
        if (error?.code === 'storage/unauthorized') {
            throw new Error('ليس لديك صلاحية للرفع. تحقق من أن قواعد Firebase Storage منشورة بشكل صحيح');
        }
        else if (error?.code === 'storage/quota-exceeded') {
            throw new Error('تم تجاوز مساحة التخزين المتاحة');
        }
        else if (error?.code === 'storage/unauthenticated') {
            throw new Error('غير مصرح. يرجى تسجيل الدخول أولاً');
        }
        else if (error?.code === 'storage/unknown') {
            // For unknown errors, provide helpful troubleshooting info
            const statusCode = error?.status || error?.serverResponse?.statusCode || 'N/A';
            const serverMsg = error?.serverResponse?.message || error?.serverResponseText || 'N/A';
            console.error('HTTP Status Code:', statusCode);
            console.error('Server Message:', serverMsg);
            throw new Error(`خطأ غير معروف في رفع الصورة.\n` +
                `الكود: ${error?.code}\n` +
                `الحالة: ${statusCode}\n\n` +
                `الحلول المقترحة:\n` +
                `1. تحقق من نشر قواعد Firebase Storage\n` +
                `2. تأكد من تسجيل الدخول\n` +
                `3. أعد تشغيل التطبيق`);
        }
        else if (error?.message) {
            throw error; // Re-throw with original message if it's user-friendly
        }
        else {
            throw new Error(`خطأ في رفع الصورة: ${error?.code || 'خطأ غير معروف'}`);
        }
    }
}
/**
 * Delete image from Firebase Storage
 */
async function deleteImage(imageUrl) {
    try {
        // Extract path from URL
        const url = new URL(imageUrl);
        const path = decodeURIComponent(url.pathname.split('/o/')[1].split('?')[0]);
        const storageRef = (0, storage_1.ref)(firebase_1.storage, path);
        await (0, storage_1.deleteObject)(storageRef);
    }
    catch (error) {
        console.error('Error deleting image:', error);
        // Don't throw - image might already be deleted
    }
}
/**
 * Format file size for display
 */
function formatFileSize(bytes) {
    if (bytes < 1024)
        return bytes + ' B';
    if (bytes < 1024 * 1024)
        return (bytes / 1024).toFixed(2) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(2) + ' MB';
}
