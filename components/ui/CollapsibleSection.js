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
exports.CollapsibleSection = CollapsibleSection;
const react_1 = __importStar(require("react"));
const react_native_1 = require("react-native");
const vector_icons_1 = require("@expo/vector-icons");
const designSystem_1 = require("../../utils/designSystem");
function CollapsibleSection({ title, children, defaultExpanded = false, icon, onToggle, }) {
    const [expanded, setExpanded] = (0, react_1.useState)(defaultExpanded);
    const { colors, typography, spacing } = designSystem_1.DesignSystem;
    const handleToggle = () => {
        const newExpanded = !expanded;
        setExpanded(newExpanded);
        onToggle?.(newExpanded);
    };
    return (<react_native_1.View style={styles.container}>
      <react_native_1.TouchableOpacity style={styles.header} onPress={handleToggle} activeOpacity={0.7}>
        <react_native_1.View style={styles.headerContent}>
          {icon && (<vector_icons_1.Ionicons name={icon} size={20} color={colors.primary} style={styles.icon}/>)}
          <react_native_1.Text style={styles.title}>{title}</react_native_1.Text>
        </react_native_1.View>
        <vector_icons_1.Ionicons name={expanded ? 'chevron-up' : 'chevron-down'} size={20} color={colors.textSecondary}/>
      </react_native_1.TouchableOpacity>
      
      {expanded && (<react_native_1.View style={styles.content}>
          {children}
        </react_native_1.View>)}
    </react_native_1.View>);
}
const styles = react_native_1.StyleSheet.create({
    container: {
        marginBottom: 12,
    },
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingVertical: 14,
        paddingHorizontal: 16,
    },
    headerContent: {
        flexDirection: 'row',
        alignItems: 'center',
        flex: 1,
    },
    icon: {
        marginLeft: 12,
    },
    title: {
        fontFamily: designSystem_1.DesignSystem.typography.fontFamily.semiBold,
        fontSize: designSystem_1.DesignSystem.typography.fontSize.md,
        color: designSystem_1.DesignSystem.colors.textPrimary,
        flex: 1,
    },
    content: {
        paddingHorizontal: 16,
        paddingBottom: 12,
    },
});
