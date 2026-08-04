"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.bookingChatScreenStyles = void 0;
exports.bubbleAlignStyle = bubbleAlignStyle;
const react_native_1 = require("react-native");
const designSystem_1 = require("../../utils/designSystem");
const setupRTL_1 = require("../../lib/setupRTL");
const PURPLE = designSystem_1.DesignSystem.colors.primary;
function bubbleAlignStyle(mine) {
    return { alignSelf: mine ? 'flex-start' : 'flex-end' };
}
exports.bookingChatScreenStyles = react_native_1.StyleSheet.create({
    safe: {
        flex: 1,
        backgroundColor: '#fff',
    },
    header: {
        ...setupRTL_1.Rtl.row,
        alignItems: 'center',
        borderBottomWidth: 1,
        borderBottomColor: '#eee',
        gap: 12,
    },
    headerBackBtn: {
        width: 40,
        height: 40,
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
    },
    headerTextCol: {
        flex: 1,
        minWidth: 0,
        justifyContent: 'center',
    },
    headerTitle: {
        width: '100%',
        fontSize: 17,
        fontWeight: '700',
        color: '#333',
        ...setupRTL_1.Rtl.headerText,
    },
    headerSub: {
        width: '100%',
        fontSize: 12,
        color: '#888',
        marginTop: 2,
        lineHeight: 18,
        ...setupRTL_1.Rtl.headerText,
    },
    typing: {
        paddingVertical: 6,
        color: PURPLE,
        fontSize: 12,
        ...setupRTL_1.Rtl.text,
    },
    listWrap: {
        flex: 1,
    },
    bubbleRow: {
        width: '100%',
        marginVertical: 6,
    },
    bubble: {
        maxWidth: '78%',
        borderRadius: 18,
        paddingHorizontal: 14,
        paddingVertical: 10,
        overflow: 'hidden',
    },
    bubbleMine: {
        backgroundColor: PURPLE,
        borderBottomEndRadius: 6,
    },
    bubbleTheirs: {
        backgroundColor: '#f0edf5',
        borderBottomStartRadius: 6,
    },
    msg: {
        fontSize: 15,
        lineHeight: 22,
        color: '#333',
        ...setupRTL_1.Rtl.text,
    },
    msgMine: {
        color: '#fff',
    },
    audioRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        minWidth: 140,
    },
    metaRow: {
        flexDirection: 'row',
        alignItems: 'center',
        marginTop: 6,
        gap: 4,
        alignSelf: 'flex-end',
    },
    metaRowTheirs: {
        alignSelf: 'flex-start',
    },
    metaTime: {
        fontSize: 10,
        color: 'rgba(255,255,255,0.75)',
    },
    metaTimeTheirs: {
        color: '#999',
    },
    image: {
        width: 200,
        height: 200,
        borderRadius: 12,
        marginBottom: 4,
    },
    composer: {
        borderTopWidth: 1,
        borderTopColor: '#eee',
        backgroundColor: '#fafafa',
    },
    composerRow: {
        ...setupRTL_1.Rtl.row,
        alignItems: 'flex-end',
        gap: 10,
    },
    input: {
        flex: 1,
        minHeight: 44,
        maxHeight: 120,
        borderWidth: 1,
        borderColor: '#ddd',
        borderRadius: 22,
        paddingHorizontal: 16,
        paddingVertical: 10,
        fontSize: 15,
        backgroundColor: '#fff',
        ...setupRTL_1.Rtl.textInput,
    },
    iconBtn: {
        width: 44,
        height: 44,
        borderRadius: 22,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#eee',
    },
    iconBtnPressed: {
        opacity: 0.85,
    },
    iconBtnRecording: {
        backgroundColor: '#fdecea',
    },
    sendBtn: {
        backgroundColor: PURPLE,
    },
    sendBtnPressed: {
        opacity: 0.9,
    },
    sendBtnDisabled: {
        opacity: 0.45,
    },
    recordingBanner: {
        backgroundColor: '#fdecea',
        paddingVertical: 8,
        alignItems: 'center',
    },
    recordingText: {
        color: '#c62828',
        fontSize: 13,
        ...setupRTL_1.Rtl.textCenter,
    },
    closed: {
        color: '#888',
        ...setupRTL_1.Rtl.textCenter,
    },
    expiredBanner: {
        borderTopWidth: 1,
        borderTopColor: '#eee',
        backgroundColor: '#fafafa',
        paddingVertical: 14,
    },
});
