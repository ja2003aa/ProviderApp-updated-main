"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.useProviderClientReviewPrompt = useProviderClientReviewPrompt;
const react_1 = require("react");
const react_native_1 = require("react-native");
const AuthContext_1 = require("../context/AuthContext");
const useBookings_1 = require("../lib/calendar/useBookings");
const orderReviewService_1 = require("../lib/reviews/orderReviewService");
const buildServiceSummary = (bookings) => bookings
    .map((b) => String(b.serviceNameSnapshot || b.serviceId || "خدمة"))
    .join(" • ");
function useProviderClientReviewPrompt() {
    const { user, firebaseUser } = (0, AuthContext_1.useAuth)();
    const { events } = (0, useBookings_1.useBookings)({ isAdmin: true });
    const stylistId = user?.stylistId || user?.id || firebaseUser?.uid || "";
    const [dismissed, setDismissed] = (0, react_1.useState)({});
    const [prompt, setPrompt] = (0, react_1.useState)(null);
    const [submitting, setSubmitting] = (0, react_1.useState)(false);
    const [modalVisible, setModalVisible] = (0, react_1.useState)(false);
    const candidate = (0, react_1.useMemo)(() => {
        const groups = new Map();
        events
            .filter((e) => e.bookingStatus === "completed" &&
            e.orderFirestoreId &&
            !dismissed[e.orderFirestoreId])
            .forEach((e) => {
            const orderId = String(e.orderFirestoreId);
            const endMs = e.end?.getTime?.() || 0;
            const current = groups.get(orderId);
            if (!current || endMs > current.endMs) {
                groups.set(orderId, {
                    orderId,
                    endMs,
                    clientName: e.clientName || "عميلة",
                    clientId: e.clientId || "",
                });
            }
        });
        const sorted = [...groups.values()].sort((a, b) => b.endMs - a.endMs);
        return sorted[0] || null;
    }, [events, dismissed]);
    const loadPrompt = (0, react_1.useCallback)(async () => {
        if (!candidate?.orderId || !stylistId) {
            setPrompt(null);
            setModalVisible(false);
            return;
        }
        try {
            const state = await (0, orderReviewService_1.getProviderOrderReviewState)(candidate.orderId, stylistId);
            if (!state.eligible) {
                if (state.reason === "already_reviewed" || state.reason === "window_expired") {
                    setDismissed((prev) => ({ ...prev, [candidate.orderId]: true }));
                }
                setPrompt(null);
                setModalVisible(false);
                return;
            }
            setPrompt({
                orderId: candidate.orderId,
                clientUserId: state.clientUserId || candidate.clientId,
                clientName: state.clientName || candidate.clientName,
                serviceSummary: buildServiceSummary(state.bookings),
                bookings: state.bookings,
            });
            setModalVisible(true);
        }
        catch (error) {
            console.error("useProviderClientReviewPrompt load:", error);
            setPrompt(null);
            setModalVisible(false);
        }
    }, [candidate, stylistId]);
    (0, react_1.useEffect)(() => {
        loadPrompt();
    }, [loadPrompt]);
    const dismiss = (0, react_1.useCallback)(() => {
        if (prompt?.orderId) {
            setDismissed((prev) => ({ ...prev, [prompt.orderId]: true }));
        }
        setModalVisible(false);
        setPrompt(null);
    }, [prompt?.orderId]);
    const submit = (0, react_1.useCallback)(async ({ rating, comment }) => {
        if (!prompt || !stylistId || !firebaseUser?.uid)
            return;
        if (!prompt.clientUserId) {
            react_native_1.Alert.alert("تنبيه", "تعذر تحديد حساب العميلة لهذا الطلب.");
            return;
        }
        try {
            setSubmitting(true);
            await (0, orderReviewService_1.createClientOrderReview)({
                orderId: prompt.orderId,
                stylistId,
                clientUserId: prompt.clientUserId,
                authorId: firebaseUser.uid,
                authorName: user?.name || "مزود الخدمة",
                clientNameSnapshot: prompt.clientName,
                rating,
                comment,
            });
            setDismissed((prev) => ({ ...prev, [prompt.orderId]: true }));
            setModalVisible(false);
            setPrompt(null);
            react_native_1.Alert.alert("شكراً", "تم حفظ تقييم العميلة.");
        }
        catch (error) {
            console.error("submit client review:", error);
            react_native_1.Alert.alert("خطأ", "تعذر حفظ التقييم.");
        }
        finally {
            setSubmitting(false);
        }
    }, [prompt, stylistId, firebaseUser?.uid, user?.name]);
    return {
        modalVisible,
        prompt,
        submitting,
        dismiss,
        submit,
    };
}
