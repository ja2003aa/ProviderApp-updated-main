import { Ionicons } from "@expo/vector-icons";
import React, { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  I18nManager,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ClientPersonAvatar } from "../clients/ClientNameWithAvatar";
import { DesignSystem } from "../../utils/designSystem";

const DS = DesignSystem;
const STAR_COLOR = "#f5b800";
const STAR_COLOR_DIM = "#e0d5b8";
const SHEET_BG = "rgba(255, 255, 255, 0.92)";

type Props = {
  visible: boolean;
  clientName?: string;
  clientId?: string | null;
  clientAvatarUrl?: string | null;
  clientAvatarColorIndex?: number | null;
  onClose: () => void;
  onLater?: () => void;
  onSubmit: (payload: { rating: number; comment: string }) => void;
  submitting?: boolean;
};

function StarRatingPicker({
  rating,
  onChange,
}: {
  rating: number;
  onChange: (value: number) => void;
}) {
  return (
    <View style={styles.starRow}>
      {[1, 2, 3, 4, 5].map((star) => {
        const filled = star <= rating;
        return (
          <TouchableOpacity
            key={star}
            onPress={() => onChange(star)}
            style={styles.starButton}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel={`${star} نجوم`}
          >
            <Ionicons
              name={filled ? "star" : "star-outline"}
              size={34}
              color={filled ? STAR_COLOR : STAR_COLOR_DIM}
            />
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

export function OrderClientReviewModal({
  visible,
  clientName,
  clientId,
  clientAvatarUrl,
  clientAvatarColorIndex,
  onClose,
  onSubmit,
  submitting = false,
}: Props) {
  const { height: windowHeight } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");

  useEffect(() => {
    if (!visible) return;
    setRating(0);
    setComment("");
  }, [visible]);

  const displayName = useMemo(
    () => (clientName?.trim() ? clientName.trim() : "العميلة"),
    [clientName],
  );

  const canSubmit = rating >= 1;
  const sheetHeight = Math.round(windowHeight * 0.28);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <Pressable style={styles.backdrop} onPress={onClose} accessibilityRole="button" />

        <View
          style={[
            styles.sheet,
            {
              minHeight: sheetHeight,
              paddingBottom: Math.max(insets.bottom, 12),
            },
          ]}
        >
          <View style={styles.handle} />

          <View style={styles.clientRow}>
            <ClientPersonAvatar
              name={displayName}
              userId={clientId}
              imageUri={clientAvatarUrl}
              colorIndex={clientAvatarColorIndex}
              size={44}
            />
            <View style={styles.clientMeta}>
              <Text style={styles.clientName} numberOfLines={1}>
                {displayName}
              </Text>
            </View>
          </View>

          <StarRatingPicker rating={rating} onChange={setRating} />

          <TextInput
            style={styles.commentInput}
            placeholder="شاركي ملاحظاتك عن التعامل مع العميلة..."
            placeholderTextColor={DS.colors.textTertiary}
            value={comment}
            onChangeText={setComment}
            multiline
            textAlign="right"
            textAlignVertical="top"
          />

          <TouchableOpacity
            style={[styles.submitButton, (!canSubmit || submitting) && styles.submitDisabled]}
            onPress={() => onSubmit({ rating, comment })}
            disabled={!canSubmit || submitting}
            activeOpacity={0.85}
          >
            {submitting ? (
              <ActivityIndicator color={DS.colors.white} size="small" />
            ) : (
              <Text style={styles.submitText}>تأكيد</Text>
            )}
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "rgba(0, 0, 0, 0.35)",
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
  },
  sheet: {
    backgroundColor: SHEET_BG,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: 20,
    paddingTop: 8,
    gap: 14,
    ...Platform.select({
      ios: {
        shadowColor: "#000",
        shadowOffset: { width: 0, height: -4 },
        shadowOpacity: 0.08,
        shadowRadius: 12,
      },
      android: {
        elevation: 12,
      },
    }),
  },
  handle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: "rgba(0, 0, 0, 0.12)",
    alignSelf: "center",
    marginBottom: 2,
  },
  clientRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    direction: "rtl",
    alignSelf: I18nManager.isRTL ? "flex-start" : "flex-end",
    maxWidth: "100%",
  },
  clientMeta: {
    flexShrink: 1,
    gap: 2,
    alignItems: "flex-end",
  },
  clientName: {
    fontFamily: DS.typography.fontFamily.bold,
    fontSize: DS.typography.fontSize.md,
    color: DS.colors.textPrimary,
    textAlign: "right",
    writingDirection: "rtl",
  },
  starRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    alignSelf: "center",
    width: "100%",
    gap: 2,
  },
  starButton: {
    padding: 4,
  },
  commentInput: {
    minHeight: 56,
    maxHeight: 72,
    fontFamily: DS.typography.fontFamily.regular,
    fontSize: DS.typography.fontSize.base,
    color: DS.colors.textPrimary,
    backgroundColor: "transparent",
    borderRadius: DS.borderRadius.sm,
    borderWidth: 1,
    borderColor: "rgba(0, 0, 0, 0.08)",
    paddingHorizontal: 12,
    paddingVertical: 10,
    lineHeight: 20,
    textAlign: 'right',
    writingDirection: 'rtl',
  },
  submitButton: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: DS.colors.primaryLight,
    borderRadius: DS.borderRadius.md,
    paddingVertical: 14,
  },
  submitDisabled: {
    backgroundColor: DS.colors.primaryLighter,
    shadowOpacity: 0,
    elevation: 0,
  },
  submitText: {
    fontFamily: DS.typography.fontFamily.bold,
    fontSize: DS.typography.fontSize.base,
    color: DS.colors.white,
  },
});
