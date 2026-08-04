import { I18nManager } from 'react-native';

let configured = false;

/** Call once at app startup (see app/_layout.tsx). */
export function configureAppRtl(): void {
  if (configured) return;
  configured = true;

  I18nManager.allowRTL(true);
  I18nManager.forceRTL(true);
  I18nManager.swapLeftAndRightInRTL(true);
}

export const isAppRTL = () => I18nManager.isRTL;

/**
 * Layout/text tokens for edge cases.
 * Default text alignment: lib/patchRtlUi.ts (StyleSheet.create + Text/TextInput defaults).
 */
export const Rtl = Object.freeze({
  row: { flexDirection: 'row' as const },
  text: {
    textAlign: 'right' as const,
    writingDirection: 'rtl' as const,
  },
  textCenter: {
    textAlign: 'center' as const,
    writingDirection: 'rtl' as const,
  },
  textInput: {
    textAlign: 'right' as const,
    writingDirection: 'rtl' as const,
  },
  headerText: {
    textAlign: 'right' as const,
    writingDirection: 'rtl' as const,
  },
  /** صف بمواقع ثابتة (أيقونات/أزرار) دون عكس forceRTL */
  rowLtr: { direction: 'ltr' as const },
});
