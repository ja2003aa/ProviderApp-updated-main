"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Rtl = exports.isAppRTL = exports.configureAppRtl = void 0;
const react_native_1 = require("react-native");
let configured = false;
function configureAppRtl() {
    if (configured)
        return;
    configured = true;
    react_native_1.I18nManager.allowRTL(true);
    react_native_1.I18nManager.forceRTL(true);
    react_native_1.I18nManager.swapLeftAndRightInRTL(true);
}
exports.configureAppRtl = configureAppRtl;
const isAppRTL = () => react_native_1.I18nManager.isRTL;
exports.isAppRTL = isAppRTL;
exports.Rtl = Object.freeze({
    row: { flexDirection: 'row' },
    text: {
        textAlign: 'right',
        writingDirection: 'rtl',
    },
    textCenter: {
        textAlign: 'center',
        writingDirection: 'rtl',
    },
    textInput: {
        textAlign: 'right',
        writingDirection: 'rtl',
    },
    headerText: {
        textAlign: 'right',
        writingDirection: 'rtl',
    },
});
