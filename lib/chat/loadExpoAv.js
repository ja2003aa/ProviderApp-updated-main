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
exports.EXPO_AV_REBUILD_HINT = void 0;
exports.loadExpoAv = loadExpoAv;
let cache;
exports.EXPO_AV_REBUILD_HINT = 'التسجيل الصوتي يحتاج إعادة بناء تطبيق البروفايدر بعد إضافة الميكروفون:\n\nnpx expo run:ios\nأو\nnpx expo run:android';
async function loadExpoAv() {
    if (cache !== undefined)
        return cache;
    try {
        cache = await Promise.resolve().then(() => __importStar(require('expo-av')));
        return cache;
    }
    catch (e) {
        console.warn('[expo-av] unavailable — rebuild dev client required', e);
        cache = null;
        return null;
    }
}
