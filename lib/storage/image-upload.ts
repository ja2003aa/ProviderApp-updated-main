import * as ImagePicker from 'expo-image-picker';
import { ref, uploadBytes, getDownloadURL, deleteObject } from 'firebase/storage';
import { storage } from '../firebase';
import { auth } from '../firebase';
import * as FileSystem from 'expo-file-system/legacy';

const MAX_IMAGE_SIZE = 5 * 1024 * 1024; // 5MB in bytes

/**
 * Request camera and media library permissions
 */
export async function requestImagePermissions(): Promise<boolean> {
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
export async function pickImage(
  allowsEditing: boolean = true,
  aspect: [number, number] = [1, 1]
): Promise<string | null> {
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
async function getFileSize(uri: string): Promise<number> {
  const fileInfo = await FileSystem.getInfoAsync(uri);
  if (fileInfo.exists && 'size' in fileInfo) {
    return fileInfo.size;
  }
  return 0;
}

/**
 * Check if image size is within limit
 */
export async function validateImageSize(uri: string): Promise<{ valid: boolean; size: number; maxSize: number }> {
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
export async function uploadImage(
  imageUri: string,
  path: string
): Promise<string> {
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
    let user = auth.currentUser;
    if (!user) {
      // Wait a bit for auth to initialize
      await new Promise(resolve => setTimeout(resolve, 500));
      user = auth.currentUser;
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
    const getFileExtension = (mimeType: string): string => {
      const typeMap: { [key: string]: string } = {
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
    const storageRef = ref(storage, fullPath);

    // Get auth token to ensure user is authenticated
    console.log('Getting auth token...');
    try {
      const token = await user.getIdToken();
      console.log('Auth token obtained:', token ? 'Yes (length: ' + token.length + ')' : 'No');
      if (token) {
        console.log('Token preview:', token.substring(0, 20) + '...');
      }
    } catch (tokenError: any) {
      console.error('Error getting auth token:', tokenError);
      throw new Error('فشل الحصول على رمز المصادقة. يرجى تسجيل الدخول مرة أخرى');
    }

    // Verify storage reference and bucket
    try {
      // Try multiple ways to get bucket name
      const bucketName = (storage as any)._location?.bucket || 
                         (storage as any).bucket || 
                         (storage as any)._delegate?._host || 
                         'unknown';
      console.log('Storage bucket:', bucketName);
      console.log('Storage instance:', storage ? 'Initialized' : 'NOT initialized');
      console.log('Expected path structure: stylists/logo/{userId}/{filename}');
      
      // Verify the storage reference
      console.log('Storage ref created:', storageRef ? 'Yes' : 'No');
      console.log('Storage ref path:', (storageRef as any)?._location?.path_ || 'unknown');
    } catch (e) {
      console.log('Could not get bucket info:', e);
    }

    // Upload to Firebase Storage
    console.log('Starting upload...');
    console.log('Storage path:', fullPath);
    console.log('Blob size:', blob.size, 'bytes');
    console.log('Content type to upload:', contentType);
    console.log('User UID for auth check:', user.uid);
    console.log('Path matches pattern? stylists/logo/{userId}/{fileName}:', fullPath.startsWith('stylists/logo/'));
    
    await uploadBytes(storageRef, blob, {
      contentType: contentType,
    });

    console.log('Upload successful, getting download URL...');
    // Get download URL
    const downloadURL = await getDownloadURL(storageRef);
    console.log('Download URL:', downloadURL);

    return downloadURL;
  } catch (error: any) {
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
    } catch (e) {
      console.error('Could not stringify error:', e);
    }
    
    console.error('Full error object:', error);
    console.error('==========================================');
    
    // Provide user-friendly error messages
    if (error?.code === 'storage/unauthorized') {
      throw new Error('ليس لديكِ صلاحية للرفع. تحققي من أن قواعد Firebase Storage منشورة بشكل صحيح');
    } else if (error?.code === 'storage/quota-exceeded') {
      throw new Error('تم تجاوز مساحة التخزين المتاحة');
    } else if (error?.code === 'storage/unauthenticated') {
      throw new Error('غير مصرح. يرجى تسجيل الدخول أولاً');
    } else if (error?.code === 'storage/unknown') {
      // For unknown errors, provide helpful troubleshooting info
      const statusCode = error?.status || error?.serverResponse?.statusCode || 'N/A';
      const serverMsg = error?.serverResponse?.message || error?.serverResponseText || 'N/A';
      
      console.error('HTTP Status Code:', statusCode);
      console.error('Server Message:', serverMsg);
      
      throw new Error(
        `خطأ غير معروف في رفع الصورة.\n` +
        `الكود: ${error?.code}\n` +
        `الحالة: ${statusCode}\n\n` +
        `الحلول المقترحة:\n` +
        `1. تحققي من نشر قواعد Firebase Storage\n` +
        `2. تأكدي من تسجيل الدخول\n` +
        `3. أعد تشغيل التطبيق`
      );
    } else if (error?.message) {
      throw error; // Re-throw with original message if it's user-friendly
    } else {
      throw new Error(`خطأ في رفع الصورة: ${error?.code || 'خطأ غير معروف'}`);
    }
  }
}

/**
 * Delete image from Firebase Storage
 */
export async function deleteImage(imageUrl: string): Promise<void> {
  try {
    // Extract path from URL
    const url = new URL(imageUrl);
    const path = decodeURIComponent(url.pathname.split('/o/')[1].split('?')[0]);

    const storageRef = ref(storage, path);
    await deleteObject(storageRef);
  } catch (error: any) {
    console.error('Error deleting image:', error);
    // Don't throw - image might already be deleted
  }
}

/**
 * Format file size for display
 */
export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(2) + ' KB';
  return (bytes / (1024 * 1024)).toFixed(2) + ' MB';
}

