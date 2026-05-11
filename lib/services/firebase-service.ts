/**
 * Firebase Service API for managing services collection
 */
import {
  collection,
  doc,
  getDocs,
  getDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  deleteField,
  query,
  orderBy,
  where,
  serverTimestamp,
  Timestamp,
} from 'firebase/firestore';
import { onAuthStateChanged } from 'firebase/auth';
import { db, auth } from '../firebase';
import type { ServiceDocument, ServiceInput } from './types';

const SERVICES_COLLECTION = 'services';

/**
 * Get current user ID
 */
async function getCurrentUserId(): Promise<string> {
  return new Promise((resolve, reject) => {
    const currentUser = auth.currentUser;
    if (currentUser) {
      resolve(currentUser.uid);
      return;
    }

    // If not immediately available, wait for auth state to change
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      unsubscribe(); // Unsubscribe after the first event
      if (user) {
        resolve(user.uid);
      } else {
        reject(new Error('User not authenticated. Please log in.'));
      }
    });

    // Add a timeout in case onAuthStateChanged never resolves
    setTimeout(() => {
      unsubscribe(); // Ensure unsubscribe even if timeout occurs
      reject(new Error('Authentication timeout: No user found after 5 seconds.'));
    }, 5000); // 5 seconds timeout
  });
}

/**
 * Convert Firestore timestamp to ISO string
 */
function timestampToISO(timestamp: any): string | undefined {
  if (!timestamp) return undefined;
  if (timestamp instanceof Timestamp) {
    return timestamp.toDate().toISOString();
  }
  if (timestamp?.toDate) {
    return timestamp.toDate().toISOString();
  }
  if (typeof timestamp === 'string') {
    return timestamp;
  }
  return undefined;
}

/**
 * Convert Firestore document to ServiceDocument
 */
function firestoreToService(docId: string, data: any): ServiceDocument {
  return {
    id: docId,
    name: data.name || '',
    priceType: data.priceType || 'fixed', // Default to 'fixed' for backward compatibility
    price: data.price !== undefined ? data.price : undefined,
    minPrice: data.minPrice !== undefined ? data.minPrice : undefined,
    maxPrice: data.maxPrice !== undefined ? data.maxPrice : undefined,
    group: data.group || '',
    duration: data.duration || 0,
    image: data.image || undefined,
    discountStartDate: data.discountStartDate || undefined,
    discountEndDate: data.discountEndDate || undefined,
    discountPercentage: data.discountPercentage || undefined,
    discountedPrice: data.discountedPrice || undefined,
    discountedMinPrice: data.discountedMinPrice ?? undefined,
    discountedMaxPrice: data.discountedMaxPrice ?? undefined,
    createdAt: timestampToISO(data.createdAt),
    updatedAt: timestampToISO(data.updatedAt),
    userId: data.userId || undefined,
  };
}

/**
 * Get all services for the current user
 * Services are stored as subcollection: /stylists/{userId}/services/{serviceId}
 */
export async function getAllServices(): Promise<ServiceDocument[]> {
  try {
    const userId = await getCurrentUserId();
    const servicesCollection = collection(db, 'stylists', userId, 'services');
    const q = query(servicesCollection, orderBy('createdAt', 'desc'));
    const querySnapshot = await getDocs(q);
    
    return querySnapshot.docs.map((doc) => 
      firestoreToService(doc.id, doc.data())
    );
  } catch (error: any) {
    console.error('Error getting services:', error);
    // Return empty array if query fails
    return [];
  }
}

/**
 * Get service by ID
 * Services are stored as subcollection: /stylists/{userId}/services/{serviceId}
 */
export async function getServiceById(serviceId: string): Promise<ServiceDocument | null> {
  const userId = await getCurrentUserId();
  const docRef = doc(db, 'stylists', userId, 'services', serviceId);
  const docSnap = await getDoc(docRef);
  
  if (!docSnap.exists()) {
    return null;
  }
  
  return firestoreToService(docSnap.id, docSnap.data());
}

/**
 * Create a new service
 * Services are stored as subcollection: /stylists/{userId}/services/{serviceId}
 */
export async function createService(serviceInput: Omit<ServiceInput, 'id'>): Promise<ServiceDocument> {
  const userId = await getCurrentUserId();
  
  // Prepare service data
  const serviceData: any = {
    name: serviceInput.name,
    priceType: serviceInput.priceType || 'fixed',
    group: serviceInput.group,
    duration: serviceInput.duration,
    userId,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  
  // Add price fields based on priceType
  if (serviceInput.priceType === 'range') {
    if (serviceInput.minPrice !== undefined) {
      serviceData.minPrice = serviceInput.minPrice;
    }
    if (serviceInput.maxPrice !== undefined) {
      serviceData.maxPrice = serviceInput.maxPrice;
    }
  } else {
    // Fixed price type
    if (serviceInput.price !== undefined) {
      serviceData.price = serviceInput.price;
    }
  }
  
  // Add optional fields
  if (serviceInput.image) {
    serviceData.image = serviceInput.image;
  }
  if (serviceInput.description) {
    serviceData.description = serviceInput.description;
  }
  if (serviceInput.discountStartDate) {
    serviceData.discountStartDate = serviceInput.discountStartDate;
  }
  if (serviceInput.discountEndDate) {
    serviceData.discountEndDate = serviceInput.discountEndDate;
  }
  if (serviceInput.discountPercentage !== undefined && serviceInput.discountPercentage !== null) {
    serviceData.discountPercentage = serviceInput.discountPercentage;
  }
  if (serviceInput.discountedPrice !== undefined && serviceInput.discountedPrice !== null) {
    serviceData.discountedPrice = serviceInput.discountedPrice;
  }
  if (serviceInput.discountedMinPrice !== undefined && serviceInput.discountedMinPrice !== null) {
    serviceData.discountedMinPrice = serviceInput.discountedMinPrice;
  }
  if (serviceInput.discountedMaxPrice !== undefined && serviceInput.discountedMaxPrice !== null) {
    serviceData.discountedMaxPrice = serviceInput.discountedMaxPrice;
  }
  
  // Add to Firestore SUBCOLLECTION: /stylists/{userId}/services/{serviceId}
  console.log('📝 Adding service to Firestore subcollection: /stylists/' + userId + '/services');
  console.log('📝 Service data:', serviceData);
  const servicesCollection = collection(db, 'stylists', userId, 'services');
  console.log('📝 Collection reference created, adding document...');
  const docRef = await addDoc(servicesCollection, serviceData);
  console.log('✅ Service document created with ID:', docRef.id);
  console.log('✅ Full document path:', `/stylists/${userId}/services/${docRef.id}`);
  
  // Fetch and return the created service
  const createdDoc = await getDoc(docRef);
  if (!createdDoc.exists()) {
    throw new Error(`Service document ${docRef.id} was not found after creation!`);
  }
  const docData = createdDoc.data();
  console.log('✅ Document exists:', createdDoc.exists());
  console.log('✅ Document path:', createdDoc.ref.path);
  console.log('✅ Document data:', docData);
  const service = firestoreToService(createdDoc.id, docData);
  console.log('✅ Service fetched and converted:', service);
  
  // Verify by querying the subcollection
  try {
    const verifyCollection = collection(db, 'stylists', userId, 'services');
    const verifySnapshot = await getDocs(verifyCollection);
    console.log(`✅ Verification: Found ${verifySnapshot.size} service(s) for user ${userId} in subcollection '/stylists/${userId}/services'`);
    verifySnapshot.forEach((doc) => {
      console.log(`  - Service ID: ${doc.id}, Name: ${doc.data().name}`);
    });
  } catch (verifyError) {
    console.warn('⚠️ Verification query failed (non-critical):', verifyError);
  }
  
  return service;
}

/**
 * Update an existing service
 * Services are stored as subcollection: /stylists/{userId}/services/{serviceId}
 */
export async function updateService(serviceId: string, serviceInput: Partial<ServiceInput>): Promise<ServiceDocument> {
  const userId = await getCurrentUserId();
  const serviceRef = doc(db, 'stylists', userId, 'services', serviceId);
  
  // Prepare update data
  const updateData: any = {
    updatedAt: serverTimestamp(),
  };
  
  // Add fields that are being updated
  if (serviceInput.name !== undefined) {
    updateData.name = serviceInput.name;
  }
  if (serviceInput.priceType !== undefined) {
    updateData.priceType = serviceInput.priceType;
    
    // When priceType changes, we need to clear the opposite fields
    if (serviceInput.priceType === 'range') {
      // Clear price field when switching to range
      updateData.price = null;
    } else if (serviceInput.priceType === 'fixed') {
      // Clear minPrice and maxPrice when switching to fixed
      updateData.minPrice = null;
      updateData.maxPrice = null;
    }
  }
  
  // Add price fields based on priceType
  if (serviceInput.priceType === 'range') {
    if (serviceInput.minPrice !== undefined) {
      updateData.minPrice = serviceInput.minPrice;
    }
    if (serviceInput.maxPrice !== undefined) {
      updateData.maxPrice = serviceInput.maxPrice;
    }
  } else {
    // Fixed price type
    if (serviceInput.price !== undefined) {
      updateData.price = serviceInput.price;
    }
  }
  
  if (serviceInput.group !== undefined) {
    updateData.group = serviceInput.group;
  }
  if (serviceInput.duration !== undefined) {
    updateData.duration = serviceInput.duration;
  }
  if (serviceInput.image !== undefined) {
    updateData.image = serviceInput.image || null;
  }
  if (serviceInput.description !== undefined) {
    updateData.description = serviceInput.description || null;
  }
  if (serviceInput.discountStartDate !== undefined) {
    updateData.discountStartDate = serviceInput.discountStartDate || null;
  }
  if (serviceInput.discountEndDate !== undefined) {
    updateData.discountEndDate = serviceInput.discountEndDate || null;
  }
  if (serviceInput.discountPercentage !== undefined) {
    updateData.discountPercentage = serviceInput.discountPercentage !== null ? serviceInput.discountPercentage : null;
  }
  if (serviceInput.discountedPrice !== undefined) {
    updateData.discountedPrice =
      serviceInput.discountedPrice === null ? deleteField() : serviceInput.discountedPrice;
  }
  if (serviceInput.discountedMinPrice !== undefined) {
    updateData.discountedMinPrice =
      serviceInput.discountedMinPrice === null ? deleteField() : serviceInput.discountedMinPrice;
  }
  if (serviceInput.discountedMaxPrice !== undefined) {
    updateData.discountedMaxPrice =
      serviceInput.discountedMaxPrice === null ? deleteField() : serviceInput.discountedMaxPrice;
  }
  /** Legacy: range services used a single `discountedPrice` (e.g. max only). Remove it when bounds are set. */
  if (
    serviceInput.discountedMinPrice != null &&
    serviceInput.discountedMaxPrice != null &&
    Number.isFinite(serviceInput.discountedMinPrice) &&
    Number.isFinite(serviceInput.discountedMaxPrice)
  ) {
    updateData.discountedPrice = deleteField();
  }

  // Update in Firestore
  await updateDoc(serviceRef, updateData);
  
  // Fetch and return the updated service
  const updatedDoc = await getDoc(serviceRef);
  return firestoreToService(updatedDoc.id, updatedDoc.data());
}

/**
 * Delete a service
 * Services are stored as subcollection: /stylists/{userId}/services/{serviceId}
 */
export async function deleteService(serviceId: string): Promise<void> {
  const userId = await getCurrentUserId();
  const serviceRef = doc(db, 'stylists', userId, 'services', serviceId);
  await deleteDoc(serviceRef);
}

/**
 * Calculate discount percentage from price and discounted price
 */
export function calculateDiscountPercentage(price: number, discountedPrice: number): number {
  if (!price || price <= 0) return 0;
  const discount = ((price - discountedPrice) / price) * 100;
  return Math.round(discount * 100) / 100; // Round to 2 decimal places
}

/**
 * Calculate discounted price from price and discount percentage
 */
export function calculateDiscountedPrice(price: number, discountPercentage: number): number {
  if (!price || price <= 0) return 0;
  const discount = (price * discountPercentage) / 100;
  const discounted = price - discount;
  return Math.round(discounted * 100) / 100; // Round to 2 decimal places
}

/** Apply the same discount % to both ends of a price range (e.g. 50–150 & 10% → 45–135). */
export function applyDiscountToRangeBounds(
  minPrice: number,
  maxPrice: number,
  discountPercentage: number
): { discountedMin: number; discountedMax: number } {
  return {
    discountedMin: calculateDiscountedPrice(minPrice, discountPercentage),
    discountedMax: calculateDiscountedPrice(maxPrice, discountPercentage),
  };
}
