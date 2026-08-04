"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.inventoryApi = void 0;
const notConfigured = () => {
    throw new Error('المخزون غير مفعّل بعد — سيتم ربطه بقاعدة البيانات لاحقاً');
};
exports.inventoryApi = {
    async listProducts(_opts) {
        return [];
    },
    async createProduct(_input) {
        notConfigured();
        throw new Error('unreachable');
    },
    async receiveStock(_args) {
        notConfigured();
        throw new Error('unreachable');
    },
    async adjustStock(_args) {
        notConfigured();
        throw new Error('unreachable');
    },
    async deleteProduct(_productId) {
        notConfigured();
        throw new Error('unreachable');
    },
    async listMovements(_opts) {
        return [];
    },
};
