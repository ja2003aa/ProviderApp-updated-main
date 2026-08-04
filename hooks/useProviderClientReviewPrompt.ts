import { useCallback, useEffect, useMemo, useState } from "react";
import { Alert } from "react-native";
import { useAuth } from "../context/AuthContext";
import type { CalendarEvent } from "../types/calendar";
import {
  createClientOrderReview,
  getProviderOrderReviewState,
} from "../lib/reviews/orderReviewService";
import { normalizeAvatarColorIndex } from "../lib/avatar/personAvatar";

const buildServiceSummary = (bookings: Array<Record<string, unknown>>) =>
  bookings
    .map((b) => String(b.serviceNameSnapshot || b.serviceId || "خدمة"))
    .join(" • ");

export function useProviderClientReviewPrompt(salonEvents: CalendarEvent[] = []) {
  const { user, firebaseUser } = useAuth();
  const stylistId = user?.stylistId || user?.id || firebaseUser?.uid || "";

  const [dismissed, setDismissed] = useState<Record<string, boolean>>({});
  const [prompt, setPrompt] = useState<{
    orderId: string;
    clientUserId: string;
    clientName: string;
    clientAvatarUrl: string | null;
    clientAvatarColorIndex: number | null;
    serviceSummary: string;
    bookings: Array<Record<string, unknown> & { id: string }>;
  } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);

  const candidate = useMemo(() => {
    const groups = new Map<
      string,
      {
        orderId: string;
        endMs: number;
        clientName: string;
        clientId: string;
        clientAvatarUrl: string | null;
        clientAvatarColorIndex: number | null;
      }
    >();
    salonEvents
      .filter(
        (e) =>
          e.bookingStatus === "completed" &&
          e.orderFirestoreId &&
          !dismissed[e.orderFirestoreId]
      )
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
            clientAvatarUrl: e.clientAvatarUrl ?? null,
            clientAvatarColorIndex: normalizeAvatarColorIndex(e.clientAvatarColorIndex),
          });
        }
      });
    const sorted = [...groups.values()].sort((a, b) => b.endMs - a.endMs);
    return sorted[0] || null;
  }, [salonEvents, dismissed]);

  const loadPrompt = useCallback(async () => {
    if (!candidate?.orderId || !stylistId) {
      setPrompt(null);
      setModalVisible(false);
      return;
    }
    try {
      const state = await getProviderOrderReviewState(candidate.orderId, stylistId);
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
        clientAvatarUrl: state.clientAvatarUrl ?? candidate.clientAvatarUrl ?? null,
        clientAvatarColorIndex:
          state.clientAvatarColorIndex ?? candidate.clientAvatarColorIndex ?? null,
        serviceSummary: buildServiceSummary(state.bookings),
        bookings: state.bookings,
      });
      setModalVisible(true);
    } catch (error) {
      console.error("useProviderClientReviewPrompt load:", error);
      setPrompt(null);
      setModalVisible(false);
    }
  }, [candidate, stylistId]);

  useEffect(() => {
    loadPrompt();
  }, [loadPrompt]);

  const dismiss = useCallback(() => {
    if (prompt?.orderId) {
      setDismissed((prev) => ({ ...prev, [prompt.orderId]: true }));
    }
    setModalVisible(false);
    setPrompt(null);
  }, [prompt?.orderId]);

  const submit = useCallback(
    async ({ rating, comment }: { rating: number; comment: string }) => {
      if (!prompt || !stylistId || !firebaseUser?.uid) return;
      if (!prompt.clientUserId) {
        Alert.alert("تنبيه", "تعذر تحديد حساب العميلة لهذا الطلب.");
        return;
      }
      try {
        setSubmitting(true);
        await createClientOrderReview({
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
      } catch (error) {
        console.error("submit client review:", error);
        Alert.alert("خطأ", "تعذر حفظ التقييم.");
      } finally {
        setSubmitting(false);
      }
    },
    [prompt, stylistId, firebaseUser?.uid, user?.name]
  );

  return {
    modalVisible,
    prompt,
    submitting,
    dismiss,
    submit,
  };
}
