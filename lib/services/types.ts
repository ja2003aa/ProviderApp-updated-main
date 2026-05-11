/**
 * Service Document Type for Firestore services collection
 */
export interface ServiceDocument {
  id: string;
  name: string;
  priceType: "fixed" | "range"; // Price type: fixed or range
  price?: number; // Price for fixed type
  minPrice?: number; // Minimum price for range type
  maxPrice?: number; // Maximum price for range type
  group: string;
  duration: number; // Duration in minutes
  image?: string; // Image URL (optional)
  description?: string; // Service description (optional)
  
  // Optional discount fields
  discountStartDate?: string; // ISO date string
  discountEndDate?: string; // ISO date string
  discountPercentage?: number; // 0-100
  /** Fixed-price service: single price after discount */
  discountedPrice?: number;
  /** Range service: bounds after applying `discountPercentage` to min/max (e.g. 50–150 → 45–135) */
  discountedMinPrice?: number;
  discountedMaxPrice?: number;
  
  // Metadata
  createdAt?: string; // ISO date string
  updatedAt?: string; // ISO date string
  userId?: string; // User who created the service
}

/**
 * Service input type for creating/updating services
 */
export type ServiceInput = Omit<ServiceDocument, 'id' | 'createdAt' | 'updatedAt'> & {
  id?: string; // Optional for updates
};
