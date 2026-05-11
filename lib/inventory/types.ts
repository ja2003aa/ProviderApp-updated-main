export type ID = string;
export type MovementType = "receive" | "sale" | "adjust" | "use";

export type Product = {
  id: ID;
  name: string;
  sku?: string;
  barcode?: string | null;
  isRetail: boolean;          // true = retail, false = backbar
  unit: string;               // "ml" | "pcs" | etc.
  costPrice?: number | null;
  salePrice?: number | null;
  stockQty: number;           // on-hand
  reorderPoint?: number | null;
  supplierId?: ID | null;
  paoMonths?: number | null;
  expiryDate?: string | null; // ISO date string (UI-only for now)
  batchNo?: string | null;
};

export type StockMovement = {
  id: ID;
  productId: ID;
  type: MovementType;
  qty: number;                // always positive
  costPerUnit?: number | null;
  note?: string | null;
  createdAt: string;          // ISO timestamp
  createdBy?: ID | null;
};

export type InventoryAction =
  | "create-product"
  | "delete-product"
  | "receive"
  | "adjust"
  | "sale"
  | "use";

export type InventoryMovement = {
  id: string;
  productId: string;
  action: InventoryAction;
  qty: number;          // positive number
  oldQty: number;
  newQty: number;
  userId: string;
  userName?: string;
  note?: string | null;
  createdAt: string;    // ISO string for now
  productName?: string | null;
};

export type InventoryExportFilter = "all" | "retail" | "backbar" | "low";

