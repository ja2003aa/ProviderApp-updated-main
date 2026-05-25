import { Ionicons } from "@expo/vector-icons";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

type Props = {
  visible: boolean;
  clientName?: string;
  serviceSummary?: string;
  onClose: () => void;
  onLater: () => void;
  onSubmit: (payload: { rating: number; comment: string }) => void;
  submitting?: boolean;
};

export function OrderClientReviewModal({
  visible,
  clientName,
  serviceSummary,
  onClose,
  onLater,
  onSubmit,
  submitting = false,
}: Props) {
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");

  useEffect(() => {
    if (!visible) return;
    setRating(0);
    setComment("");
  }, [visible]);

  const canSubmit = rating >= 1;

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.content}>
          <View style={styles.header}>
            <Text style={styles.title}>قيّم العميلة</Text>
            <TouchableOpacity onPress={onClose}>
              <Ionicons name="close" size={22} color="#666" />
            </TouchableOpacity>
          </View>

          <Text style={styles.subtitle}>
            {clientName ? `تقييم ${clientName} للطلب` : "تقييم العميلة للطلب كاملاً"}
          </Text>
          {serviceSummary ? <Text style={styles.summary}>{serviceSummary}</Text> : null}

          <View style={styles.starRow}>
            {[1, 2, 3, 4, 5].map((star) => (
              <TouchableOpacity key={star} onPress={() => setRating(star)}>
                <Text style={styles.star}>{star <= rating ? "★" : "☆"}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <TextInput
            style={styles.commentInput}
            placeholder="تعليق (اختياري)"
            placeholderTextColor="#aaa"
            value={comment}
            onChangeText={setComment}
            multiline
          />

          <View style={styles.footer}>
            <TouchableOpacity style={styles.laterButton} onPress={onLater}>
              <Text style={styles.laterText}>لاحقاً</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.submitButton, (!canSubmit || submitting) && styles.submitDisabled]}
              onPress={() => onSubmit({ rating, comment })}
              disabled={!canSubmit || submitting}
            >
              {submitting ? (
                <ActivityIndicator color="#fff" size="small" />
              ) : (
                <Text style={styles.submitText}>إرسال التقييم</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.45)",
    justifyContent: "flex-end",
  },
  content: {
    backgroundColor: "#fff",
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 16,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  title: { fontSize: 20, fontWeight: "700", color: "#333" },
  subtitle: { color: "#666", marginBottom: 6, textAlign: "right" },
  summary: { color: "#888", fontSize: 13, marginBottom: 12, textAlign: "right" },
  starRow: { flexDirection: "row", justifyContent: "center", marginVertical: 12 },
  star: { fontSize: 36, color: "#FBAE3C", marginHorizontal: 6 },
  commentInput: {
    borderWidth: 1,
    borderColor: "#ddd",
    borderRadius: 8,
    padding: 10,
    minHeight: 88,
    textAlign: "right",
    color: "#333",
  },
  footer: { flexDirection: "row", gap: 8, marginTop: 14 },
  laterButton: {
    flex: 1,
    borderWidth: 1,
    borderColor: "#ccc",
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: "center",
  },
  laterText: { color: "#666", fontWeight: "600" },
  submitButton: {
    flex: 2,
    backgroundColor: "#9884b4",
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: "center",
  },
  submitDisabled: { backgroundColor: "#c9bfdc" },
  submitText: { color: "#fff", fontWeight: "700" },
});
