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
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.default = LocationPicker;
const react_1 = __importStar(require("react"));
const react_native_1 = require("react-native");
const vector_icons_1 = require("@expo/vector-icons");
const noto_naskh_arabic_1 = require("@expo-google-fonts/noto-naskh-arabic");
const GoogleMapView_1 = __importDefault(require("./maps/GoogleMapView"));
const MapCenterPin_1 = __importDefault(require("./maps/MapCenterPin"));
const constants_1 = require("../lib/maps/constants");
const coordinates_1 = require("../lib/maps/coordinates");
const location_1 = require("../lib/maps/location");
const ACCENT = '#9884b4';
const DEFAULT_REGION = (0, coordinates_1.regionFromCoordinate)(constants_1.DEFAULT_MAP_CENTER, constants_1.MAP_REGION_DELTA_WIDE);
function LocationPicker({ visible, initialCoords, onSelect, onClose, }) {
    const [fontsLoaded] = (0, noto_naskh_arabic_1.useFonts)({
        NotoNaskhArabic_400Regular: noto_naskh_arabic_1.NotoNaskhArabic_400Regular,
        NotoNaskhArabic_500Medium: noto_naskh_arabic_1.NotoNaskhArabic_500Medium,
        NotoNaskhArabic_600SemiBold: noto_naskh_arabic_1.NotoNaskhArabic_600SemiBold,
    });
    const mapRef = (0, react_1.useRef)(null);
    const [selectedCoords, setSelectedCoords] = (0, react_1.useState)(initialCoords ?? null);
    const [loading, setLoading] = (0, react_1.useState)(false);
    const animateTo = (0, react_1.useCallback)((coord, wide = false) => {
        mapRef.current?.animateToRegion((0, coordinates_1.regionFromCoordinate)(coord, wide ? constants_1.MAP_REGION_DELTA_WIDE : constants_1.MAP_REGION_DELTA), 500);
    }, []);
    (0, react_1.useEffect)(() => {
        if (!visible)
            return;
        if (initialCoords && (0, coordinates_1.isValidCoordinate)(initialCoords)) {
            setSelectedCoords(initialCoords);
            setTimeout(() => animateTo(initialCoords), 300);
        }
        else {
            setSelectedCoords(null);
            (async () => {
                setLoading(true);
                const coord = await (0, location_1.getCurrentCoordinates)();
                if (coord) {
                    setSelectedCoords(coord);
                    animateTo(coord);
                }
                setLoading(false);
            })();
        }
    }, [visible, initialCoords, animateTo]);
    const handleMapPress = (event) => {
        const { latitude, longitude } = event.nativeEvent.coordinate;
        const coord = { latitude, longitude };
        setSelectedCoords(coord);
        animateTo(coord);
    };
    const handleRegionChangeComplete = (region) => {
        setSelectedCoords({
            latitude: region.latitude,
            longitude: region.longitude,
        });
    };
    const handleCurrentLocation = async () => {
        setLoading(true);
        const granted = await (0, location_1.ensureForegroundLocationPermission)();
        if (!granted) {
            react_native_1.Alert.alert('الإذن مطلوب', 'نحتاج إذن الموقع لتحديد موقع الاستديو على الخريطة.', [
                { text: 'حسناً' },
            ]);
            setLoading(false);
            return;
        }
        const coord = await (0, location_1.getCurrentCoordinates)();
        if (coord) {
            setSelectedCoords(coord);
            animateTo(coord);
        }
        else {
            react_native_1.Alert.alert('تنبيه', 'تعذّر تحديد الموقع الحالي. جرّبي النقر على الخريطة.');
        }
        setLoading(false);
    };
    const handleConfirm = () => {
        if ((0, coordinates_1.isValidCoordinate)(selectedCoords)) {
            onSelect(selectedCoords);
            onClose();
        }
        else {
            react_native_1.Alert.alert('تنبيه', 'يرجى تحديد موقع على الخريطة أو استخدام «موقعي الحالي».');
        }
    };
    if (!fontsLoaded)
        return null;
    const initialRegion = (0, coordinates_1.regionFromCoordinate)(selectedCoords ?? initialCoords, constants_1.MAP_REGION_DELTA) ?? DEFAULT_REGION;
    return (<react_native_1.Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <react_native_1.View style={styles.container}>
        <react_native_1.View style={styles.header}>
          <react_native_1.TouchableOpacity onPress={onClose} style={styles.iconButton} accessibilityLabel="إغلاق">
            <vector_icons_1.Ionicons name="close" size={24} color="#333"/>
          </react_native_1.TouchableOpacity>
          <react_native_1.Text style={styles.headerTitle}>تحديد موقع الاستديو</react_native_1.Text>
          <react_native_1.View style={styles.headerSpacer}/>
        </react_native_1.View>

        <react_native_1.View style={styles.mapWrap}>
          <GoogleMapView_1.default ref={mapRef} style={styles.map} initialRegion={initialRegion} showsUserLocation showsMyLocationButton={false} onPress={handleMapPress} onLongPress={handleMapPress} onRegionChangeComplete={handleRegionChangeComplete}/>
          <MapCenterPin_1.default />

          {loading ? (<react_native_1.View style={styles.loadingOverlay}>
              <react_native_1.ActivityIndicator size="large" color={ACCENT}/>
            </react_native_1.View>) : null}

          <react_native_1.TouchableOpacity style={styles.locateFab} onPress={handleCurrentLocation} disabled={loading} activeOpacity={0.85}>
            <vector_icons_1.Ionicons name="locate" size={22} color="#fff"/>
            <react_native_1.Text style={styles.locateFabText}>موقعي الحالي</react_native_1.Text>
          </react_native_1.TouchableOpacity>
        </react_native_1.View>

        <react_native_1.View style={styles.footer}>
          <react_native_1.Text style={styles.hint}>
            انقري على الخريطة لوضع الدبوس، أو استخدمي موقعك الحالي ثم اضغطي تأكيد.
          </react_native_1.Text>
          {selectedCoords ? (<react_native_1.Text style={styles.coordsText}>
              {selectedCoords.latitude.toFixed(6)}, {selectedCoords.longitude.toFixed(6)}
            </react_native_1.Text>) : null}
          <react_native_1.TouchableOpacity style={[styles.confirmButton, !selectedCoords && styles.confirmDisabled]} onPress={handleConfirm} disabled={!selectedCoords}>
            <react_native_1.Text style={styles.confirmText}>تأكيد الموقع</react_native_1.Text>
          </react_native_1.TouchableOpacity>
        </react_native_1.View>
      </react_native_1.View>
    </react_native_1.Modal>);
}
const styles = react_native_1.StyleSheet.create({
    container: { flex: 1, backgroundColor: '#ffffff' },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 16,
        paddingVertical: 12,
        borderBottomWidth: 1,
        borderBottomColor: '#e8e8e8',
    },
    headerTitle: {
        fontFamily: 'NotoNaskhArabic_600SemiBold',
        fontSize: 18,
        color: '#333',
    },
    iconButton: { padding: 8 },
    headerSpacer: { width: 40 },
    mapWrap: { flex: 1, position: 'relative' },
    map: { flex: 1 },
    loadingOverlay: {
        ...react_native_1.StyleSheet.absoluteFillObject,
        backgroundColor: 'rgba(255,255,255,0.5)',
        alignItems: 'center',
        justifyContent: 'center',
    },
    locateFab: {
        position: 'absolute',
        bottom: 20,
        right: 16,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        backgroundColor: '#666',
        paddingHorizontal: 16,
        paddingVertical: 12,
        borderRadius: 24,
        elevation: 4,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.2,
        shadowRadius: 4,
    },
    locateFabText: {
        fontFamily: 'NotoNaskhArabic_500Medium',
        fontSize: 14,
        color: '#fff',
    },
    footer: {
        padding: 16,
        borderTopWidth: 1,
        borderTopColor: '#e8e8e8',
        gap: 10,
    },
    hint: {
        fontFamily: 'NotoNaskhArabic_400Regular',
        fontSize: 14,
        color: '#666',
        textAlign: 'right',
        lineHeight: 22,
    },
    coordsText: {
        fontFamily: 'NotoNaskhArabic_500Medium',
        fontSize: 13,
        color: ACCENT,
        textAlign: 'center',
    },
    confirmButton: {
        backgroundColor: ACCENT,
        paddingVertical: 14,
        borderRadius: 10,
        alignItems: 'center',
    },
    confirmDisabled: { opacity: 0.5 },
    confirmText: {
        fontFamily: 'NotoNaskhArabic_600SemiBold',
        fontSize: 16,
        color: '#fff',
    },
});
