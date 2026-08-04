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
exports.useDashboardFilters = exports.DashboardFiltersProvider = void 0;
const react_1 = __importStar(require("react"));
const dateRanges_1 = require("../utils/dateRanges");
const initial = (0, dateRanges_1.getPresetRange)('LAST_7D');
const DashboardFiltersContext = (0, react_1.createContext)({
    range: initial.range,
    preset: initial.preset,
    setRange: () => { },
});
const DashboardFiltersProvider = ({ children }) => {
    const [range, setRangeState] = (0, react_1.useState)(initial.range);
    const [preset, setPreset] = (0, react_1.useState)(initial.preset);
    const setRange = (next, nextPreset) => {
        setRangeState(next);
        if (nextPreset)
            setPreset(nextPreset);
    };
    const value = (0, react_1.useMemo)(() => ({ range, preset, setRange }), [range, preset]);
    return (<DashboardFiltersContext.Provider value={value}>
      {children}
    </DashboardFiltersContext.Provider>);
};
exports.DashboardFiltersProvider = DashboardFiltersProvider;
const useDashboardFilters = () => (0, react_1.useContext)(DashboardFiltersContext);
exports.useDashboardFilters = useDashboardFilters;
