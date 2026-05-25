import { I18nManager } from 'react-native';

export const isAppRTL = () => I18nManager.isRTL;

/** Layout/text tokens — rely on app-level RTL; do not stack extra `direction` on screens. */
export const Rtl = Object.freeze({
  row: { flexDirection: 'row' as const },
  text: {
    textAlign: 'start' as const,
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
  /** Titles under app-level forceRTL (physical right edge). */
  headerText: {
    textAlign: 'right' as const,
    writingDirection: 'rtl' as const,
  },
});
