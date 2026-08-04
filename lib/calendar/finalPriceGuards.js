"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.FINAL_PRICE_LOCKED_MESSAGE = void 0;
exports.isArtistFinalPriceLocked = isArtistFinalPriceLocked;
const finalPriceStatus_1 = require("../constants/finalPriceStatus");
const orderItemFinalPrice_1 = require("../constants/orderItemFinalPrice");
exports.FINAL_PRICE_LOCKED_MESSAGE = 'تم تثبيت السعر النهائي مسبقاً ولا يمكن تعديله.';
function isArtistFinalPriceLocked(finalPriceStatus, finalPrice) {
    const s = String(finalPriceStatus ?? '').trim().toLowerCase();
    if (s === finalPriceStatus_1.FinalPriceStatus.PRICE_UPDATED ||
        s === finalPriceStatus_1.FinalPriceStatus.FINAL_PRICE_DONE_BY_ADMIN ||
        s === orderItemFinalPrice_1.OrderItemFinalPriceStatus.FINALIZED ||
        s === 'finalized') {
        return true;
    }
    if (typeof finalPrice === 'number' && Number.isFinite(finalPrice) && finalPrice > 0) {
        return true;
    }
    return false;
}
