"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.default = BookingChatHeader;
const vector_icons_1 = require("@expo/vector-icons");
const expo_router_1 = require("expo-router");
const react_1 = __importDefault(require("react"));
const react_native_1 = require("react-native");
const bookingChatScreenStyles_1 = require("../../lib/chat/bookingChatScreenStyles");
function BookingChatHeader({ title, subtitle, onBack, headerStyle }) {
    const router = (0, expo_router_1.useRouter)();
    return (<react_native_1.View style={[bookingChatScreenStyles_1.bookingChatScreenStyles.header, headerStyle]}>
      <react_native_1.Pressable onPress={onBack ?? (() => router.back())} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }} style={bookingChatScreenStyles_1.bookingChatScreenStyles.headerBackBtn} accessibilityLabel="رجوع">
        <vector_icons_1.Ionicons name="arrow-forward" size={24} color="#333"/>
      </react_native_1.Pressable>
      <react_native_1.View style={bookingChatScreenStyles_1.bookingChatScreenStyles.headerTextCol}>
        <react_native_1.Text style={bookingChatScreenStyles_1.bookingChatScreenStyles.headerTitle} numberOfLines={1} ellipsizeMode="tail" textAlign="right">
          {title}
        </react_native_1.Text>
        {subtitle ? (<react_native_1.Text style={bookingChatScreenStyles_1.bookingChatScreenStyles.headerSub} numberOfLines={2} ellipsizeMode="tail" textAlign="right">
            {subtitle}
          </react_native_1.Text>) : null}
      </react_native_1.View>
    </react_native_1.View>);
}
