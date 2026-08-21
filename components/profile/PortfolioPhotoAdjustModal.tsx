import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image as RNImage,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, { runOnJS, useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { DesignSystem } from '../../utils/designSystem';
import {
  DEFAULT_PORTFOLIO_FOCUS,
  HOME_CARD_PREVIEW,
  PROFILE_PREVIEW,
  type PortfolioImageEntry,
} from '../../lib/portfolio/portfolioImage';
import { FocusedCoverImage } from './FocusedCoverImage';

const ACCENT = DesignSystem.colors.primary;

type Props = {
  visible: boolean;
  imageUri: string;
  initial?: Pick<PortfolioImageEntry, 'scale' | 'focalX' | 'focalY'> | null;
  saving?: boolean;
  onCancel: () => void;
  onSave: (focus: Required<Pick<PortfolioImageEntry, 'scale' | 'focalX' | 'focalY'>>) => void;
};

function clampW(n: number, min: number, max: number) {
  'worklet';
  return Math.min(max, Math.max(min, n));
}

function clampTranslationW(
  imageW: number,
  imageH: number,
  frameW: number,
  frameH: number,
  scale: number,
  tx: number,
  ty: number
) {
  'worklet';
  const coverScale = Math.max(frameW / imageW, frameH / imageH);
  const displayScale = coverScale * clampW(scale, 1, 4);
  const width = imageW * displayScale;
  const height = imageH * displayScale;
  const minX = Math.min(0, frameW - width);
  const minY = Math.min(0, frameH - height);
  return {
    x: clampW(tx, minX, 0),
    y: clampW(ty, minY, 0),
    width,
    height,
  };
}

function focalFromLayoutW(
  imageW: number,
  imageH: number,
  frameW: number,
  frameH: number,
  scale: number,
  translateX: number,
  translateY: number
) {
  'worklet';
  const coverScale = Math.max(frameW / imageW, frameH / imageH);
  const displayScale = coverScale * clampW(scale, 1, 4);
  const width = imageW * displayScale;
  const height = imageH * displayScale;
  if (width <= 0 || height <= 0) return { focalX: 0.5, focalY: 0.5 };
  return {
    focalX: clampW((frameW / 2 - translateX) / width, 0, 1),
    focalY: clampW((frameH / 2 - translateY) / height, 0, 1),
  };
}

function computeCoverLayoutJS(
  imageW: number,
  imageH: number,
  frameW: number,
  frameH: number,
  focus: { scale: number; focalX: number; focalY: number }
) {
  const coverScale = Math.max(frameW / imageW, frameH / imageH);
  const displayScale = coverScale * Math.min(4, Math.max(1, focus.scale || 1));
  const width = imageW * displayScale;
  const height = imageH * displayScale;
  let translateX = frameW / 2 - focus.focalX * width;
  let translateY = frameH / 2 - focus.focalY * height;
  const minX = Math.min(0, frameW - width);
  const minY = Math.min(0, frameH - height);
  translateX = Math.min(0, Math.max(minX, translateX));
  translateY = Math.min(0, Math.max(minY, translateY));
  return { width, height, translateX, translateY };
}

export function PortfolioPhotoAdjustModal({
  visible,
  imageUri,
  initial,
  saving = false,
  onCancel,
  onSave,
}: Props) {
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const [natural, setNatural] = useState({ width: 0, height: 0 });
  const [editorSize, setEditorSize] = useState({ width: 0, height: 0 });
  const [previewFocus, setPreviewFocus] = useState({
    scale: initial?.scale ?? 1,
    focalX: initial?.focalX ?? 0.5,
    focalY: initial?.focalY ?? 0.5,
  });

  const scale = useSharedValue(initial?.scale ?? 1);
  const tx = useSharedValue(0);
  const ty = useSharedValue(0);
  const startScale = useSharedValue(1);
  const startTx = useSharedValue(0);
  const startTy = useSharedValue(0);
  const imgW = useSharedValue(0);
  const imgH = useSharedValue(0);
  const frameW = useSharedValue(0);
  const frameH = useSharedValue(0);
  const cropOriginX = useSharedValue(0);
  const cropOriginY = useSharedValue(0);

  const editorWidth = Math.min(windowWidth - 40, PROFILE_PREVIEW.width);
  const editorHeight = Math.round((editorWidth * PROFILE_PREVIEW.height) / PROFILE_PREVIEW.width);
  /** LinkedIn-style stage: image can extend outside the bright crop window. */
  const stageWidth = windowWidth;
  const stageHeight = Math.min(
    Math.round(windowWidth * 0.62),
    Math.max(editorHeight + 72, Math.round(windowWidth * 0.55))
  );
  const cropLeft = (stageWidth - editorWidth) / 2;
  const cropTop = (stageHeight - editorHeight) / 2;

  /** Compact previews (same proportions as customer frames, scaled down). */
  const previewProfileW = Math.min(editorWidth, 220);
  const previewProfileH = Math.round(
    (previewProfileW * PROFILE_PREVIEW.height) / PROFILE_PREVIEW.width
  );
  const previewHomeW = Math.min(editorWidth, 220);
  const previewHomeH = Math.round(
    (previewHomeW * HOME_CARD_PREVIEW.height) / HOME_CARD_PREVIEW.width
  );

  const applyLayout = useCallback(
    (nw: number, nh: number, fw: number, fh: number, focus: { scale: number; focalX: number; focalY: number }) => {
      const layout = computeCoverLayoutJS(nw, nh, fw, fh, focus);
      scale.value = focus.scale;
      tx.value = layout.translateX;
      ty.value = layout.translateY;
      setPreviewFocus(focus);
    },
    [scale, tx, ty]
  );

  useEffect(() => {
    if (!visible || !imageUri) return;
    let cancelled = false;
    RNImage.getSize(
      imageUri,
      (w, h) => {
        if (cancelled) return;
        setNatural({ width: w, height: h });
        imgW.value = w;
        imgH.value = h;
      },
      () => {
        if (!cancelled) setNatural({ width: 0, height: 0 });
      }
    );
    return () => {
      cancelled = true;
    };
  }, [visible, imageUri, imgW, imgH]);

  useEffect(() => {
    if (!visible) return;
    if (natural.width > 0 && natural.height > 0 && editorSize.width > 0 && editorSize.height > 0) {
      const focus = {
        scale: initial?.scale ?? DEFAULT_PORTFOLIO_FOCUS.scale,
        focalX: initial?.focalX ?? DEFAULT_PORTFOLIO_FOCUS.focalX,
        focalY: initial?.focalY ?? DEFAULT_PORTFOLIO_FOCUS.focalY,
      };
      applyLayout(natural.width, natural.height, editorSize.width, editorSize.height, focus);
    }
  }, [visible, natural, editorSize, initial, applyLayout]);

  const syncPreviewFromShared = useCallback(() => {
    if (imgW.value <= 0 || frameW.value <= 0) return;
    const nextScale = clampW(scale.value, 1, 4);
    const clamped = clampTranslationW(
      imgW.value,
      imgH.value,
      frameW.value,
      frameH.value,
      nextScale,
      tx.value,
      ty.value
    );
    tx.value = clamped.x;
    ty.value = clamped.y;
    const focal = focalFromLayoutW(
      imgW.value,
      imgH.value,
      frameW.value,
      frameH.value,
      nextScale,
      clamped.x,
      clamped.y
    );
    setPreviewFocus({ scale: nextScale, ...focal });
  }, [scale, tx, ty, imgW, imgH, frameW, frameH]);

  const composed = useMemo(
    () =>
      Gesture.Simultaneous(
        Gesture.Pan()
          .onBegin(() => {
            startTx.value = tx.value;
            startTy.value = ty.value;
          })
          .onUpdate((e) => {
            if (imgW.value <= 0 || frameW.value <= 0) return;
            const next = clampTranslationW(
              imgW.value,
              imgH.value,
              frameW.value,
              frameH.value,
              scale.value,
              startTx.value + e.translationX,
              startTy.value + e.translationY
            );
            tx.value = next.x;
            ty.value = next.y;
          })
          .onEnd(() => {
            runOnJS(syncPreviewFromShared)();
          }),
        Gesture.Pinch()
          .onBegin(() => {
            startScale.value = scale.value;
            startTx.value = tx.value;
            startTy.value = ty.value;
          })
          .onUpdate((e) => {
            if (imgW.value <= 0 || frameW.value <= 0) return;
            const nextScale = clampW(startScale.value * e.scale, 1, 4);
            const cx = frameW.value / 2;
            const cy = frameH.value / 2;
            const relX = startTx.value - cx;
            const relY = startTy.value - cy;
            const r = nextScale / Math.max(startScale.value, 0.0001);
            const next = clampTranslationW(
              imgW.value,
              imgH.value,
              frameW.value,
              frameH.value,
              nextScale,
              cx + relX * r,
              cy + relY * r
            );
            scale.value = nextScale;
            tx.value = next.x;
            ty.value = next.y;
          })
          .onEnd(() => {
            runOnJS(syncPreviewFromShared)();
          })
      ),
    [scale, tx, ty, startScale, startTx, startTy, imgW, imgH, frameW, frameH, syncPreviewFromShared]
  );

  const stageImageStyle = useAnimatedStyle(() => {
    if (imgW.value <= 0 || frameW.value <= 0) {
      return {
        position: 'absolute' as const,
        left: cropOriginX.value,
        top: cropOriginY.value,
        width: Math.max(frameW.value, 1),
        height: Math.max(frameH.value, 1),
      };
    }
    const next = clampTranslationW(
      imgW.value,
      imgH.value,
      frameW.value,
      frameH.value,
      scale.value,
      tx.value,
      ty.value
    );
    return {
      position: 'absolute' as const,
      left: cropOriginX.value + next.x,
      top: cropOriginY.value + next.y,
      width: next.width,
      height: next.height,
    };
  });

  const cropImageStyle = useAnimatedStyle(() => {
    if (imgW.value <= 0 || frameW.value <= 0) {
      return {
        position: 'absolute' as const,
        left: 0,
        top: 0,
        width: Math.max(frameW.value, 1),
        height: Math.max(frameH.value, 1),
      };
    }
    const next = clampTranslationW(
      imgW.value,
      imgH.value,
      frameW.value,
      frameH.value,
      scale.value,
      tx.value,
      ty.value
    );
    return {
      position: 'absolute' as const,
      left: next.x,
      top: next.y,
      width: next.width,
      height: next.height,
    };
  });

  useEffect(() => {
    cropOriginX.value = cropLeft;
    cropOriginY.value = cropTop;
    frameW.value = editorWidth;
    frameH.value = editorHeight;
    setEditorSize({ width: editorWidth, height: editorHeight });
  }, [cropLeft, cropTop, editorWidth, editorHeight, cropOriginX, cropOriginY, frameW, frameH]);

  const handleReset = () => {
    if (natural.width <= 0 || editorSize.width <= 0) return;
    applyLayout(natural.width, natural.height, editorSize.width, editorSize.height, {
      scale: 1,
      focalX: 0.5,
      focalY: 0.5,
    });
  };

  const handleSave = () => {
    syncPreviewFromShared();
    const nextScale = Math.min(4, Math.max(1, scale.value));
    const clamped = clampTranslationW(
      natural.width,
      natural.height,
      editorSize.width,
      editorSize.height,
      nextScale,
      tx.value,
      ty.value
    );
    const focal = focalFromLayoutW(
      natural.width,
      natural.height,
      editorSize.width,
      editorSize.height,
      nextScale,
      clamped.x,
      clamped.y
    );
    onSave({ scale: nextScale, focalX: focal.focalX, focalY: focal.focalY });
  };

  const previewEntry: PortfolioImageEntry = {
    url: imageUri,
    ...previewFocus,
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onCancel}>
      <GestureHandlerRootView style={styles.root}>
        <View style={[styles.header, { paddingTop: Math.max(insets.top, 12) }]}>
          <TouchableOpacity
            onPress={onCancel}
            hitSlop={12}
            disabled={saving}
            style={styles.headerSideStart}
          >
            <Text style={[styles.headerAction, styles.headerActionMuted]}>إلغاء</Text>
          </TouchableOpacity>
          <Text style={styles.headerTitle}>تعديل الصورة</Text>
          <TouchableOpacity
            onPress={handleSave}
            hitSlop={12}
            disabled={saving}
            style={styles.headerSideEnd}
          >
            {saving ? (
              <ActivityIndicator size="small" color={ACCENT} />
            ) : (
              <Text style={[styles.headerAction, styles.headerActionPrimary]}>حفظ</Text>
            )}
          </TouchableOpacity>
        </View>

        <ScrollView
          style={styles.scroll}
          contentContainerStyle={[
            styles.scrollContent,
            { paddingBottom: Math.max(insets.bottom, 24) },
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          bounces
        >
          <Text style={styles.hint}>اسحبي الصورة لتحديد الجزء الذي سيظهر</Text>

          <View style={[styles.stage, { width: stageWidth, height: stageHeight }]}>
            {natural.width > 0 ? (
              <GestureDetector gesture={composed}>
                <Animated.View style={styles.stageInner}>
                  <Animated.Image
                    source={{ uri: imageUri }}
                    style={[stageImageStyle, styles.imageOutside]}
                    resizeMode="stretch"
                  />
                  <View
                    pointerEvents="none"
                    style={[
                      styles.cropClip,
                      {
                        left: cropLeft,
                        top: cropTop,
                        width: editorWidth,
                        height: editorHeight,
                      },
                    ]}
                  >
                    <Animated.Image
                      source={{ uri: imageUri }}
                      style={cropImageStyle}
                      resizeMode="stretch"
                    />
                  </View>
                </Animated.View>
              </GestureDetector>
            ) : (
              <View style={styles.stageLoading}>
                <ActivityIndicator color="#fff" />
              </View>
            )}

            <View pointerEvents="none" style={StyleSheet.absoluteFill}>
              <View style={[styles.dimBar, { height: cropTop }]} />
              <View style={{ flexDirection: 'row', height: editorHeight }}>
                <View style={[styles.dimBar, { width: cropLeft }]} />
                <View style={[styles.cropFrame, { width: editorWidth, height: editorHeight }]} />
                <View
                  style={[
                    styles.dimBar,
                    { width: Math.max(0, stageWidth - cropLeft - editorWidth) },
                  ]}
                />
              </View>
              <View style={[styles.dimBar, { flex: 1 }]} />
            </View>
          </View>

          <View style={styles.previewBlock}>
            <Text style={styles.previewTitle}>معاينة الصورة</Text>

            <View style={styles.previewItem}>
              <Text style={styles.previewLabel}>بطاقة الصفحة الرئيسية</Text>
              <Text style={styles.previewDesc}>كيف تظهر في بطاقة الخبيرة بالرئيسية</Text>
              <FocusedCoverImage
                image={previewEntry}
                style={{ width: previewHomeW, height: previewHomeH, borderRadius: 12 }}
              />
            </View>

            <View style={[styles.previewItem, { marginTop: 16 }]}>
              <Text style={styles.previewLabel}>الملف الشخصي</Text>
              <Text style={styles.previewDesc}>كيف تظهر في أعلى صفحة الخبيرة</Text>
              <FocusedCoverImage
                image={previewEntry}
                style={{ width: previewProfileW, height: previewProfileH, borderRadius: 12 }}
              />
            </View>
          </View>

          <View style={styles.footer}>
            <TouchableOpacity style={styles.resetBtn} onPress={handleReset} disabled={saving}>
              <Text style={styles.resetText}>إعادة ضبط</Text>
              <Ionicons name="refresh-outline" size={18} color={ACCENT} />
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.saveBtn, saving && styles.saveBtnDisabled]}
              onPress={handleSave}
              disabled={saving}
            >
              {saving ? <ActivityIndicator color="#fff" /> : <Text style={styles.saveText}>حفظ</Text>}
            </TouchableOpacity>
          </View>
        </ScrollView>
      </GestureHandlerRootView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#F2F2F7',
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
  },
  header: {
    // Lock visual order so Save stays on the physical right (Arabic preference).
    direction: 'ltr',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 8,
    backgroundColor: '#fff',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#E5E5EA',
  },
  headerSideStart: {
    minWidth: 56,
    alignItems: 'flex-start',
  },
  headerSideEnd: {
    minWidth: 56,
    alignItems: 'flex-end',
  },
  headerTitle: {
    flex: 1,
    textAlign: 'center',
    writingDirection: 'rtl',
    fontSize: 17,
    fontWeight: '700',
    color: '#1C1C1E',
  },
  headerAction: {
    fontSize: 16,
    color: '#8E8E93',
  },
  headerActionPrimary: {
    color: ACCENT,
    fontWeight: '700',
  },
  headerActionMuted: {
    color: '#8E8E93',
  },
  hint: {
    textAlign: 'center',
    color: '#6B6B70',
    fontSize: 14,
    marginTop: 12,
    marginBottom: 10,
    paddingHorizontal: 20,
  },
  stage: {
    alignSelf: 'center',
    backgroundColor: '#111111',
    overflow: 'hidden',
  },
  stageInner: {
    ...StyleSheet.absoluteFillObject,
  },
  stageLoading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  imageOutside: {
    opacity: 0.28,
  },
  cropClip: {
    position: 'absolute',
    overflow: 'hidden',
  },
  dimBar: {
    backgroundColor: 'rgba(0,0,0,0.62)',
  },
  cropFrame: {
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.92)',
    backgroundColor: 'transparent',
  },
  previewBlock: {
    marginTop: 18,
    paddingHorizontal: 20,
    width: '100%',
    alignItems: 'stretch',
  },
  previewTitle: {
    width: '100%',
    fontSize: 16,
    fontWeight: '700',
    color: '#1C1C1E',
    marginBottom: 12,
  },
  previewItem: {
    width: '100%',
    alignItems: 'flex-start',
  },
  previewLabel: {
    width: '100%',
    fontSize: 13,
    fontWeight: '600',
    color: '#1C1C1E',
    marginBottom: 4,
  },
  previewDesc: {
    width: '100%',
    fontSize: 12,
    color: '#8E8E93',
    marginBottom: 8,
    lineHeight: 18,
  },
  footer: {
    marginTop: 20,
    paddingHorizontal: 20,
    paddingTop: 4,
    gap: 10,
  },
  resetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    alignSelf: 'center',
  },
  resetText: {
    color: ACCENT,
    fontSize: 15,
    fontWeight: '600',
  },
  saveBtn: {
    backgroundColor: ACCENT,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
  },
  saveBtnDisabled: { opacity: 0.6 },
  saveText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
  },
});
