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
exports.ActivationGate = ActivationGate;
const react_1 = __importStar(require("react"));
const firestore_1 = require("firebase/firestore");
const firebase_1 = require("../../lib/firebase");
const AuthContext_1 = require("../../context/AuthContext");
const AccountActivationModal_1 = require("./AccountActivationModal");
/**
 * Watches the current provider's stylist document and overlays the
 * account-activation modal whenever:
 *   - `accountStatus === "waiting_documents"`, OR
 *   - `isLive === false` (explicit; legacy docs without `isLive` are ignored).
 *
 * Renders nothing for employees, customers, or providers without a stylistId.
 */
function ActivationGate() {
    const { user, signOut } = (0, AuthContext_1.useAuth)();
    const stylistId = user?.stylistId;
    const [stylist, setStylist] = (0, react_1.useState)(null);
    (0, react_1.useEffect)(() => {
        if (!stylistId) {
            setStylist(null);
            return;
        }
        const ref = (0, firestore_1.doc)(firebase_1.db, 'stylists', stylistId);
        const unsub = (0, firestore_1.onSnapshot)(ref, (snap) => {
            if (!snap.exists()) {
                setStylist(null);
                return;
            }
            const d = snap.data();
            setStylist({
                accountStatus: d.accountStatus,
                isLive: d.isLive,
                ownerName: d.ownerName,
                name: d.name,
                businessType: d.businessType,
                city: d.city,
            });
        }, (err) => {
            // Permission errors during sign-out are normal; just stop showing the modal.
            console.warn('ActivationGate snapshot error:', err);
            setStylist(null);
        });
        return () => unsub();
    }, [stylistId]);
    // Only providers (admins with a stylistId) get the activation gate.
    const isProvider = !!stylistId && user?.role === 'admin';
    const shouldShow = (0, react_1.useMemo)(() => {
        if (!isProvider || !stylist)
            return false;
        if (stylist.accountStatus === 'waiting_documents')
            return true;
        if (stylist.isLive === false)
            return true;
        return false;
    }, [isProvider, stylist]);
    if (!shouldShow || !stylistId) {
        return null;
    }
    return (<AccountActivationModal_1.AccountActivationModal visible context={{
            stylistId,
            ownerName: stylist?.ownerName || user?.name,
            businessName: stylist?.name,
            businessType: stylist?.businessType,
            city: stylist?.city,
        }} onSignOut={signOut}/>);
}
