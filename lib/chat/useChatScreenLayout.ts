import { useMemo } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export const CHAT_EXTRA_GUTTER = 20;

export function useChatScreenLayout() {
  const insets = useSafeAreaInsets();

  return useMemo(() => {
    const paddingHorizontal = CHAT_EXTRA_GUTTER + Math.max(insets.left, insets.right, 0);
    const paddingBottom = Math.max(insets.bottom, 8);

    return {
      insets,
      paddingHorizontal,
      paddingBottom,
      headerStyle: {
        paddingLeft: paddingHorizontal,
        paddingRight: Math.max(insets.right, 4) + 2,
        paddingTop: insets.top,
        paddingBottom: 6,
      },
      composerStyle: {
        paddingHorizontal,
        paddingTop: 6,
        paddingBottom,
      },
      bannerStyle: {
        paddingHorizontal,
        paddingVertical: 4,
      },
    };
  }, [insets.bottom, insets.left, insets.right, insets.top]);
}
