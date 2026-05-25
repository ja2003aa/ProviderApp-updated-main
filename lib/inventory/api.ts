/**
 * Inventory — Firestore not wired yet; empty data only (no seeded mock products).
 */
import type { ID, InventoryMovement, Product } from './types';

const notConfigured = () => {
  throw new Error('المخزون غير مفعّل بعد — سيتم ربطه بقاعدة البيانات لاحقاً');
};

export const inventoryApi = {
  async listProducts(_opts?: {
    query?: string;
    kind?: 'all' | 'retail' | 'backbar' | 'low';
  }): Promise<Product[]> {
    return [];
  },

  async createProduct(
    _input: Omit<Product, 'id' | 'stockQty'> & { stockQty?: number }
  ): Promise<Product> {
    notConfigured();
    throw new Error('unreachable');
  },

  async receiveStock(_args: {
    productId: ID;
    qty: number;
    costPerUnit?: number | null;
    note?: string | null;
  }): Promise<{ ok: boolean; newQty: number }> {
    notConfigured();
    throw new Error('unreachable');
  },

  async adjustStock(_args: {
    productId: ID;
    delta: number;
    note?: string;
  }): Promise<{ ok: boolean; newQty: number }> {
    notConfigured();
    throw new Error('unreachable');
  },

  async deleteProduct(_productId: ID): Promise<{ ok: boolean }> {
    notConfigured();
    throw new Error('unreachable');
  },

  async listMovements(_opts?: { limit?: number }): Promise<InventoryMovement[]> {
    return [];
  },
};
