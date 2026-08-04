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
exports.useChatNotifications = void 0;
exports.ChatNotificationProvider = ChatNotificationProvider;
const react_1 = __importStar(require("react"));
const Notifications = __importStar(require("expo-notifications"));
const AuthContext_1 = require("./AuthContext");
const usePermissions_1 = require("../hooks/usePermissions");
const bookingChatService_1 = require("../lib/chat/bookingChatService");
const ChatNotificationContext = (0, react_1.createContext)({
    unreadCount: 0,
    unreadMap: {},
});
const useChatNotifications = () => (0, react_1.useContext)(ChatNotificationContext);
exports.useChatNotifications = useChatNotifications;
function ChatNotificationProvider({ children }) {
    const { user } = (0, AuthContext_1.useAuth)();
    const { isAdmin } = (0, usePermissions_1.usePermissions)();
    const [unreadCount, setUnreadCount] = (0, react_1.useState)(0);
    const [unreadMap, setUnreadMap] = (0, react_1.useState)({});
    const previousUnreadMap = (0, react_1.useRef)({});
    const isFirstLoad = (0, react_1.useRef)(true);
    (0, react_1.useEffect)(() => {
        if (!isAdmin || !user?.stylistId) {
            setUnreadCount(0);
            return undefined;
        }
        const unsub = (0, bookingChatService_1.subscribeSalonBookingChats)(user.stylistId, (rows) => {
            let totalUnread = 0;
            const currentUnreadMap = {};
            rows.forEach((chat) => {
                const id = String(chat.id);
                const unreadForAdmin = chat.unreadForAdmin || 0;
                totalUnread += unreadForAdmin;
                currentUnreadMap[id] = unreadForAdmin;
                const prevUnread = previousUnreadMap.current[id] || 0;
                // If this chat has more unread messages than before, and it's not the initial data load
                if (unreadForAdmin > prevUnread && !isFirstLoad.current) {
                    const clientName = chat.clientName ? String(chat.clientName) : 'عميلة';
                    const lastMsg = chat.lastMessageText ? String(chat.lastMessageText) : 'رسالة جديدة';
                    Notifications.scheduleNotificationAsync({
                        content: {
                            title: `رسالة من ${clientName}`,
                            body: lastMsg,
                            sound: 'default',
                        },
                        trigger: null, // show immediately
                    });
                }
            });
            previousUnreadMap.current = currentUnreadMap;
            setUnreadMap(currentUnreadMap);
            setUnreadCount(totalUnread);
            if (isFirstLoad.current) {
                isFirstLoad.current = false;
            }
        });
        return unsub;
    }, [isAdmin, user?.stylistId]);
    return (<ChatNotificationContext.Provider value={{ unreadCount, unreadMap }}>
      {children}
    </ChatNotificationContext.Provider>);
}
