"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.default = BookingChatComposer;
const vector_icons_1 = require("@expo/vector-icons");
const react_1 = __importDefault(require("react"));
const react_native_1 = require("react-native");
const bookingChatScreenStyles_1 = require("../../lib/chat/bookingChatScreenStyles");
function BookingChatComposer({ text, onChangeText, onSend, onPickImage, micPressableProps, showMic = true, isRecording, sending, expired, composerStyle, expiredText = 'انتهت مدة المحادثة — يمكنك الاطلاع على الرسائل السابقة.', }) {
    if (expired) {
        return (<react_native_1.View style={[bookingChatScreenStyles_1.bookingChatScreenStyles.expiredBanner, composerStyle]}>
        <react_native_1.Text style={bookingChatScreenStyles_1.bookingChatScreenStyles.closed}>{expiredText}</react_native_1.Text>
      </react_native_1.View>);
    }
    return (<react_native_1.View style={[bookingChatScreenStyles_1.bookingChatScreenStyles.composer, composerStyle]}>
      <react_native_1.View style={bookingChatScreenStyles_1.bookingChatScreenStyles.composerRow}>
        <react_native_1.Pressable style={({ pressed }) => [bookingChatScreenStyles_1.bookingChatScreenStyles.iconBtn, pressed && bookingChatScreenStyles_1.bookingChatScreenStyles.iconBtnPressed]} onPress={onPickImage} disabled={sending} accessibilityLabel="إرفاق صورة">
          <vector_icons_1.Ionicons name="image-outline" size={22} color="#666"/>
        </react_native_1.Pressable>

        {showMic ? (<react_native_1.Pressable style={({ pressed }) => [
                bookingChatScreenStyles_1.bookingChatScreenStyles.iconBtn,
                isRecording && bookingChatScreenStyles_1.bookingChatScreenStyles.iconBtnRecording,
                pressed && bookingChatScreenStyles_1.bookingChatScreenStyles.iconBtnPressed,
            ]} disabled={sending} accessibilityLabel="تسجيل صوتي" {...micPressableProps}>
            <vector_icons_1.Ionicons name="mic-outline" size={22} color={isRecording ? '#c62828' : '#666'}/>
          </react_native_1.Pressable>) : null}

        <react_native_1.TextInput style={bookingChatScreenStyles_1.bookingChatScreenStyles.input} textAlign="right" value={text} onChangeText={onChangeText} placeholder="اكتبي رسالتك..." placeholderTextColor="#aaa" multiline editable={!sending && !isRecording}/>

        <react_native_1.Pressable style={({ pressed }) => [
            bookingChatScreenStyles_1.bookingChatScreenStyles.iconBtn,
            bookingChatScreenStyles_1.bookingChatScreenStyles.sendBtn,
            pressed && bookingChatScreenStyles_1.bookingChatScreenStyles.sendBtnPressed,
            (!text.trim() || sending) && bookingChatScreenStyles_1.bookingChatScreenStyles.sendBtnDisabled,
        ]} onPress={onSend} disabled={sending || !text.trim()} accessibilityLabel="إرسال">
          {sending ? (<react_native_1.ActivityIndicator color="#fff" size="small"/>) : (<vector_icons_1.Ionicons name="send" size={18} color="#fff" style={{ transform: [{ scaleX: -1 }] }}/>)}
        </react_native_1.Pressable>
      </react_native_1.View>
    </react_native_1.View>);
}
