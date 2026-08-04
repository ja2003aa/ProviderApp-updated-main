"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.inventoryApi = void 0;
const ACCENT = "#b499f2";
const delay = (ms = 200) => new Promise(res => setTimeout(res, ms));
const seedProducts = [
    {
        id: "p1", name: "شامبو مرطب 250 مل", sku: "HS-250",
        isRetail: true, unit: "مل", salePrice: 59, costPrice: 22,
        stockQty: 6, reorderPoint: 3, supplierId: null, barcode: "1234567890123",
        paoMonths: 12, expiryDate: null, batchNo: null
    },
    {
        id: "p2", name: "مطور 20 فولت 1 لتر", sku: "DEV20-1L",
        isRetail: false, unit: "مل", salePrice: null, costPrice: 18,
        stockQty: 2, reorderPoint: 3, supplierId: null, barcode: null,
        paoMonths: 12, expiryDate: null, batchNo: null
    },
    {
        id: "p3", name: "طلاء أظافر – لمعان وردي", sku: "NP-RG",
        isRetail: true, unit: "قطعة", salePrice: 39, costPrice: 12,
        stockQty: 0, reorderPoint: 2, supplierId: null, barcode: "9876543210001",
        paoMonths: 24, expiryDate: null, batchNo: null
    }
];
const products = new Map(seedProducts.map(p => [p.id, p]));
const movements = new Map();
function movementId() {
    return `mv_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
}
function addMovement(m) {
    const record = {
        id: movementId(),
        createdAt: new Date().toISOString(),
        ...m,
    };
    movements.set(record.id, record);
    return record;
}
exports.inventoryApi = {
    async listProducts(opts) {
        await delay();
        const { query = "", kind = "all" } = opts ?? {};
        const q = query.trim().toLowerCase();
        let items = Array.from(products.values());
        if (kind === "retail")
            items = items.filter(p => p.isRetail);
        if (kind === "backbar")
            items = items.filter(p => !p.isRetail);
        if (kind === "low")
            items = items.filter(p => (p.reorderPoint ?? -Infinity) >= p.stockQty);
        if (q)
            items = items.filter(p => p.name.toLowerCase().includes(q) ||
                (p.sku ?? "").toLowerCase().includes(q) ||
                (p.barcode ?? "").includes(q));
        items.sort((a, b) => a.name.localeCompare(b.name));
        return items;
    },
    async createProduct(input) {
        await delay();
        const id = `p_${Date.now()}`;
        const prod = { stockQty: 0, ...input, id };
        products.set(id, prod);
        addMovement({
            productId: id,
            action: "create-product",
            qty: prod.stockQty,
            oldQty: 0,
            newQty: prod.stockQty ?? 0,
            userId: "demo-user", // TODO: replace with real auth user
            userName: "Demo User",
            note: null,
            productName: prod.name,
        });
        return prod;
    },
    async receiveStock({ productId, qty, costPerUnit, note }) {
        await delay();
        if (qty <= 0)
            throw new Error("Quantity must be > 0");
        const p = products.get(productId);
        if (!p)
            throw new Error("Product not found");
        const oldQty = p.stockQty ?? 0;
        const newQty = oldQty + qty;
        products.set(productId, { ...p, stockQty: newQty });
        addMovement({
            productId,
            action: "receive",
            qty,
            oldQty,
            newQty,
            userId: "demo-user", // TODO: replace with real auth user
            userName: "Demo User",
            note: note ?? null,
            productName: p.name,
        });
        return { ok: true, newQty };
    },
    async adjustStock({ productId, delta, note }) {
        await delay();
        const p = products.get(productId);
        if (!p)
            throw new Error("Product not found");
        const oldQty = p.stockQty ?? 0;
        const newQty = Math.max(0, oldQty + delta);
        products.set(productId, { ...p, stockQty: newQty });
        addMovement({
            productId,
            action: "adjust",
            qty: Math.abs(delta),
            oldQty,
            newQty,
            userId: "demo-user", // TODO: replace with real auth user
            userName: "Demo User",
            note: note ?? null,
            productName: p.name,
        });
        return { ok: true, newQty };
    },
    async deleteProduct(productId) {
        await delay();
        const existing = products.get(productId);
        if (!existing)
            throw new Error("Product not found");
        const oldQty = existing.stockQty ?? 0;
        products.delete(productId);
        addMovement({
            productId,
            action: "delete-product",
            qty: oldQty,
            oldQty,
            newQty: 0,
            userId: "demo-user", // TODO: replace with real auth user
            userName: "Demo User",
            note: null,
            productName: existing.name,
        });
        return { ok: true };
    },
    async listMovements(opts) {
        await delay();
        const limit = opts?.limit ?? 100;
        return Array.from(movements.values())
            .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
            .slice(0, limit);
    }
};
// NOTE for later: create a firebase adapter with the SAME methods and swap imports.
