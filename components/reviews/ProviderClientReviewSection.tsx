import { Ionicons } from '@expo/vector-icons';
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useAuth } from '../../context/AuthContext';
import {
  createClientOrderReview,
  getExistingClientOrderReview,
  getProviderOrderReviewState,
  type ProviderOrderReviewState,
} from '../../lib/reviews/orderReviewService';
import { DesignSystem } from '../../utils/designSystem';

const DS = DesignSystem;
const STAR_COLOR = '#f5b800';
const STAR_COLOR_DIM = '#e0d5b8';
const ROW_LTR = { direction: 'ltr' as const };
/** تحت forceRTL: left = يمين الشاشة (نفس EventDetailsModal) */
const MODAL_TEXT = {
  textAlign: 'left' as const,
  writingDirection: 'rtl' as const,
  width: '100%' as const,
};

type ExistingReview = {
  rating: number;
  comment: string;
};

type Props = {
  orderId?: string | null;
  stylistId?: string | null;
  enabled?: boolean;
};

function StarPicker({
  rating,
  onChange,
  size = 28,
}: {
  rating: number;
  onChange: (value: number) => void;
  size?: number;
}) {
  return (
    <View style={[styles.starRow, ROW_LTR]}>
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
              name={filled ? 'star' : 'star-outline'}
              size={size}
              color={filled ? STAR_COLOR : STAR_COLOR_DIM}
            />
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

function ReviewRatingDisplay({ rating }: { rating: number }) {
  return (
    <View style={[styles.ratingLine, ROW_LTR]}>
      <Text style={styles.reviewedRatingText}>
        <Text style={styles.reviewedStar}>★ </Text>
        {rating.toFixed(1)}
      </Text>
    </View>
  );
}

function reasonMessage(reason: string): string | null {
  if (reason === 'window_expired') return 'انتهت مهلة التقييم لهذا الطلب (24 ساعة).';
  if (reason === 'bookings_not_completed') return 'التقييم متاح بعد اكتمال جميع خدمات الطلب.';
  if (reason === 'missing_completion_date') return 'تعذر تحديد وقت إكمال الطلب.';
  if (reason === 'no_bookings') return null;
  return null;
}

export function ProviderClientReviewSection({
  orderId,
  stylistId: stylistIdProp,
  enabled = true,
}: Props) {
  const { user, firebaseUser } = useAuth();
  const stylistId =
    stylistIdProp || user?.stylistId || user?.id || firebaseUser?.uid || '';

  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [state, setState] = useState<ProviderOrderReviewState | null>(null);
  const [existingReview, setExistingReview] = useState<ExistingReview | null>(null);
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);

  const load = useCallback(async () => {
    if (!enabled || !orderId || !stylistId) {
      setState(null);
      setExistingReview(null);
      return;
    }

    setLoading(true);
    try {
      const nextState = await getProviderOrderReviewState(orderId, stylistId);
      setState(nextState);

      if (nextState.clientUserId && nextState.alreadyReviewed) {
        const reviewDoc = await getExistingClientOrderReview(
          nextState.clientUserId,
          orderId,
          stylistId
        );
        if (reviewDoc) {
          const raw = reviewDoc as Record<string, unknown>;
          setExistingReview({
            rating: Number(raw.rating ?? 0),
            comment: String(raw.comment ?? '').trim(),
          });
        } else {
          setExistingReview(null);
        }
      } else {
        setExistingReview(null);
        setRating(0);
        setComment('');
      }
    } catch (error) {
      console.error('ProviderClientReviewSection load:', error);
      setState(null);
      setExistingReview(null);
    } finally {
      setLoading(false);
    }
  }, [enabled, orderId, stylistId]);

  useEffect(() => {
    load();
  }, [load, refreshKey]);

  const handleSubmit = useCallback(async () => {
    if (!orderId || !stylistId || !state?.clientUserId || !firebaseUser?.uid) return;
    if (rating < 1) return;

    try {
      setSubmitting(true);
      await createClientOrderReview({
        orderId,
        stylistId,
        clientUserId: state.clientUserId,
        authorId: firebaseUser.uid,
        authorName: user?.name || 'مزود الخدمة',
        clientNameSnapshot: state.clientName || 'عميلة',
        rating,
        comment,
      });
      setRefreshKey((value) => value + 1);
    } catch (error) {
      console.error('ProviderClientReviewSection submit:', error);
      Alert.alert('خطأ', 'تعذر حفظ التقييم.');
    } finally {
      setSubmitting(false);
    }
  }, [orderId, stylistId, state, firebaseUser?.uid, user?.name, rating, comment]);

  if (!enabled || !orderId || !stylistId) {
    return null;
  }

  if (loading && !state) {
    return (
      <View style={styles.section}>
        <ActivityIndicator size="small" color={DS.colors.primary} />
      </View>
    );
  }

  if (!state) {
    return null;
  }

  if (existingReview) {
    return (
      <View style={styles.section}>
        <View style={styles.card}>
          <ReviewRatingDisplay rating={existingReview.rating} />
          {existingReview.comment ? (
            <View style={styles.commentWrap}>
              <Text style={styles.reviewedComment}>{existingReview.comment}</Text>
            </View>
          ) : null}
        </View>
      </View>
    );
  }

  if (state.eligible) {
    return (
      <View style={styles.section}>
        <View style={styles.card}>
          <StarPicker rating={rating} onChange={setRating} />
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
            style={[styles.submitButton, (rating < 1 || submitting) && styles.submitDisabled]}
            onPress={handleSubmit}
            disabled={rating < 1 || submitting}
            activeOpacity={0.85}
          >
            {submitting ? (
              <ActivityIndicator color={DS.colors.white} size="small" />
            ) : (
              <Text style={styles.submitText}>تأكيد التقييم</Text>
            )}
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  const message = reasonMessage(state.reason);
  if (!message) {
    return null;
  }

  return (
    <View style={styles.section}>
      <View style={styles.card}>
        <Text style={styles.hintText}>{message}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    marginTop: 12,
    width: '100%',
    alignSelf: 'stretch',
  },
  card: {
    backgroundColor: 'rgba(255,255,255,0.72)',
    borderRadius: DS.borderRadius.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(152,132,180,0.12)',
    padding: 12,
    gap: 8,
    width: '100%',
    alignSelf: 'stretch',
  },
  ratingLine: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },
  starRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    width: '100%',
  },
  starButton: {
    padding: 2,
  },
  commentInput: {
    minHeight: 56,
    maxHeight: 88,
    width: '100%',
    fontFamily: DS.typography.fontFamily.regular,
    fontSize: DS.typography.fontSize.base,
    color: DS.colors.textPrimary,
    backgroundColor: 'transparent',
    borderRadius: DS.borderRadius.sm,
    borderWidth: 1,
    borderColor: 'rgba(0, 0, 0, 0.08)',
    paddingHorizontal: 12,
    paddingVertical: 10,
    lineHeight: 20,
    textAlign: 'right',
    writingDirection: 'rtl',
  },
  submitButton: {
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'stretch',
    backgroundColor: DS.colors.primaryLight,
    borderRadius: DS.borderRadius.md,
    paddingVertical: 12,
  },
  submitDisabled: {
    backgroundColor: DS.colors.primaryLighter,
  },
  submitText: {
    fontFamily: DS.typography.fontFamily.bold,
    fontSize: DS.typography.fontSize.base,
    color: DS.colors.white,
  },
  reviewedRatingText: {
    fontSize: 16,
    lineHeight: 22,
    fontFamily: DS.typography.fontFamily.semiBold,
    color: DS.colors.textPrimary,
    textAlign: 'left',
    writingDirection: 'rtl',
    includeFontPadding: false,
  },
  reviewedStar: {
    color: STAR_COLOR,
    fontSize: 15,
    lineHeight: 22,
    includeFontPadding: false,
  },
  reviewedComment: {
    fontSize: DS.typography.fontSize.base,
    fontFamily: DS.typography.fontFamily.regular,
    color: DS.colors.textSecondary,
    lineHeight: 22,
    ...MODAL_TEXT,
  },
  commentWrap: {
    width: '100%',
  },
  hintText: {
    fontSize: DS.typography.fontSize.sm,
    fontFamily: DS.typography.fontFamily.regular,
    color: DS.colors.textSecondary,
    lineHeight: 20,
    ...MODAL_TEXT,
  },
});
