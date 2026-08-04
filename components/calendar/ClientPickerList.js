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
exports.ClientPickerList = ClientPickerList;
const react_1 = __importStar(require("react"));
const react_native_1 = require("react-native");
const vector_icons_1 = require("@expo/vector-icons");
const firebase_clients_api_1 = require("../../lib/clients/firebase-clients-api");
const calendar_styles_1 = require("./calendar-styles");
const CustomTextInput_1 = require("../../components/ui/CustomTextInput");
function ClientPickerList({ stylistId, onSelect, }) {
    const [list, setList] = (0, react_1.useState)([]);
    const [q, setQ] = (0, react_1.useState)('');
    const [loading, setLoading] = (0, react_1.useState)(false);
    const [loadError, setLoadError] = (0, react_1.useState)(null);
    const normalizeArabicDigits = (0, react_1.useCallback)((input) => {
        const arabicDigits = '٠١٢٣٤٥٦٧٨٩';
        return input.replace(/[٠-٩]/g, (d) => String(arabicDigits.indexOf(d)));
    }, []);
    (0, react_1.useEffect)(() => {
        let mounted = true;
        if (!stylistId) {
            setList([]);
            setLoading(false);
            setLoadError(null);
            return;
        }
        const normalizedQuery = normalizeArabicDigits(q);
        setLoading(true);
        setLoadError(null);
        firebase_clients_api_1.clientsFirebaseApi
            .listClients(stylistId, { query: normalizedQuery })
            .then((res) => {
            if (mounted) {
                setList(res);
                setLoading(false);
            }
        })
            .catch((err) => {
            console.error('ClientPickerList listClients:', err);
            if (mounted) {
                setList([]);
                setLoading(false);
                setLoadError('تعذر تحميل قائمة العملاء');
            }
        });
        return () => {
            mounted = false;
        };
    }, [q, stylistId, normalizeArabicDigits]);
    return (<react_native_1.View style={{ gap: 8 }}>
      <CustomTextInput_1.CustomTextInput placeholder="ابحث بالاسم أو الجوال" style={[calendar_styles_1.styles.input, { marginBottom: 8 }]} textAlign="right" value={q} onChangeText={setQ}/>
      <react_native_1.ScrollView style={{ maxHeight: 400 }} showsVerticalScrollIndicator={true}>
        {!stylistId ? (<react_native_1.Text style={{ textAlign: 'center', color: '#999', padding: 20, fontFamily: 'NotoNaskhArabic_400Regular' }}>
            جاري تحميل بيانات الصالون…
          </react_native_1.Text>) : loadError ? (<react_native_1.Text style={{ textAlign: 'center', color: '#c62828', padding: 20, fontFamily: 'NotoNaskhArabic_400Regular' }}>
            {loadError}
          </react_native_1.Text>) : loading ? (<react_native_1.View style={{ paddingVertical: 24, alignItems: 'center' }}>
            <react_native_1.ActivityIndicator size="large" color="#9884b4"/>
          </react_native_1.View>) : list.length === 0 ? (<react_native_1.Text style={{ textAlign: 'center', color: '#999', padding: 20, fontFamily: 'NotoNaskhArabic_400Regular' }}>
            {q ? 'لا توجد نتائج' : 'لا يوجد عملاء'}
          </react_native_1.Text>) : (list.map((c) => (<react_native_1.Pressable key={c.id} onPress={() => {
                if (c.isBlocked) {
                    react_native_1.Alert.alert("عميلة محظورة", `${c.name} محظورة ولا يمكنها حجز مواعيد.\n\nيرجى إلغاء الحظر من صفحة العملاء أولاً.`, [{ text: "حسناً" }]);
                    return;
                }
                onSelect(c.id, c.name);
            }} style={{
                paddingVertical: 14,
                paddingHorizontal: 12,
                borderBottomWidth: 1,
                borderBottomColor: 'rgba(255, 255, 255, 0.06)',
                backgroundColor: c.isBlocked
                    ? 'rgba(255, 235, 238, 0.75)'
                    : 'rgba(255, 255, 255, 0.16)',
                opacity: c.isBlocked ? 0.9 : 1,
                borderRadius: 12,
                marginBottom: 6,
            }}>
              <react_native_1.View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <react_native_1.View style={{ flex: 1 }}>
                  <react_native_1.View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <react_native_1.Text style={{ fontSize: 16, fontFamily: 'NotoNaskhArabic_500Medium', color: c.isBlocked ? '#c62828' : '#111111' }}>
                      {c.name}
                    </react_native_1.Text>
                    {c.isBlocked && (<react_native_1.View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(244, 67, 54, 0.15)', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 999, borderWidth: 1, borderColor: 'rgba(244, 67, 54, 0.6)' }}>
                        <vector_icons_1.Ionicons name="ban" size={14} color="#ff5252"/>
                        <react_native_1.Text style={{ fontSize: 11, color: '#ff5252', fontFamily: 'NotoNaskhArabic_600SemiBold', marginRight: 4 }}>
                          محظورة
                        </react_native_1.Text>
                      </react_native_1.View>)}
                  </react_native_1.View>
                  {c.phone && (<react_native_1.Text style={{ fontSize: 12, color: '#555555', marginTop: 4, fontFamily: 'NotoNaskhArabic_400Regular' }}>
                      {c.phone}
                    </react_native_1.Text>)}
                </react_native_1.View>
              </react_native_1.View>
            </react_native_1.Pressable>)))}
      </react_native_1.ScrollView>
    </react_native_1.View>);
}
