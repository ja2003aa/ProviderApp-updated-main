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
exports.BookingLinkCard = BookingLinkCard;
const react_1 = __importStar(require("react"));
const react_native_1 = require("react-native");
const vector_icons_1 = require("@expo/vector-icons");
const firestore_1 = require("firebase/firestore");
const firebase_1 = require("../../lib/firebase");
const bookingLink_1 = require("../../lib/booking/bookingLink");
const designSystem_1 = require("../../utils/designSystem");
const ACCENT = designSystem_1.DesignSystem.colors.primary;
function BookingLinkCard({ stylistId }) {
    const [gate, setGate] = (0, react_1.useState)(null);
    (0, react_1.useEffect)(() => {
        if (!stylistId)
            return;
        const ref = (0, firestore_1.doc)(firebase_1.db, 'stylists', stylistId);
        const unsub = (0, firestore_1.onSnapshot)(ref, (snap) => {
            if (!snap.exists()) {
                setGate(null);
                return;
            }
            const d = snap.data();
            setGate({
                isLive: d.isLive,
                accountStatus: d.accountStatus,
            });
        });
        return () => unsub();
    }, [stylistId]);
    const isActive = (0, react_1.useMemo)(() => {
        if (!gate)
            return false;
        if (gate.accountStatus === 'waiting_documents')
            return false;
        if (gate.isLive === false)
            return false;
        return true;
    }, [gate]);
    const bookingUrl = (0, bookingLink_1.getStylistBookingUrl)(stylistId);
    const handleCopy = async () => {
        try {
            await react_native_1.Share.share({ message: bookingUrl, title: 'رابط الحجز' });
        }
        catch {
            react_native_1.Alert.alert('رابط الحجز', bookingUrl);
        }
    };
    if (!gate)
        return null;
    return (<react_native_1.View style={styles.section}>
      <react_native_1.Text style={styles.sectionTitle}>رابط الحجز الإلكتروني</react_native_1.Text>
      {isActive ? (<>
          <react_native_1.Text style={styles.hint}>
            شاركي هذا الرابط مع عميلاتك — يحجزن مباشرة ويظهر الحجز في تقويمك.
          </react_native_1.Text>
          <react_native_1.View style={styles.urlBox}>
            <react_native_1.Text style={styles.urlText} selectable>
              {bookingUrl}
            </react_native_1.Text>
          </react_native_1.View>
          <react_native_1.View style={styles.actions}>
            <react_native_1.TouchableOpacity style={styles.primaryBtn} onPress={handleCopy}>
              <vector_icons_1.Ionicons name="share-outline" size={18} color="#fff"/>
              <react_native_1.Text style={styles.primaryBtnText}>نسخ / مشاركة الرابط</react_native_1.Text>
            </react_native_1.TouchableOpacity>
          </react_native_1.View>
        </>) : (<react_native_1.View style={styles.lockedBox}>
          <vector_icons_1.Ionicons name="lock-closed-outline" size={22} color="#9b93a3"/>
          <react_native_1.Text style={styles.lockedText}>
            يظهر رابط الحجز بعد تفعيل حسابك من زينة.
          </react_native_1.Text>
        </react_native_1.View>)}
    </react_native_1.View>);
}
const styles = react_native_1.StyleSheet.create({
    section: {
        backgroundColor: '#fff',
        borderRadius: 16,
        padding: 16,
        marginBottom: 24,
        shadowColor: "#000000", shadowOffset: { width: 0, height: 0 }, shadowOpacity: 0.08, shadowRadius: 6, elevation: 2,
    },
    sectionTitle: {
        fontSize: 16,
        fontWeight: '700',
        color: '#2d2733',
        marginBottom: 8,
        textAlign: 'left',
    },
    hint: {
        fontSize: 13,
        color: '#6b6374',
        lineHeight: 20,
        marginBottom: 12,
        textAlign: 'left',
    },
    urlBox: {
        backgroundColor: '#f8f6fa',
        borderRadius: 10,
        padding: 12,
        borderWidth: 1,
        borderColor: '#ebe7f0',
        marginBottom: 12,
    },
    urlText: {
        fontSize: 12,
        color: ACCENT,
        textAlign: 'left',
        writingDirection: 'ltr',
    },
    actions: {
        flexDirection: 'row',
        gap: 8,
    },
    primaryBtn: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 6,
        backgroundColor: ACCENT,
        paddingVertical: 12,
        borderRadius: 10,
    },
    primaryBtnText: {
        color: '#fff',
        fontWeight: '700',
        fontSize: 14,
    },
    lockedBox: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        backgroundColor: '#f9fafb',
        padding: 14,
        borderRadius: 10,
        borderWidth: 1,
        borderColor: '#ebe7f0',
    },
    lockedText: {
        flex: 1,
        fontSize: 13,
        color: '#6b6374',
        textAlign: 'left',
        lineHeight: 20,
    },
});
