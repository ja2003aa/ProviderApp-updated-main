import { useMemo } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export const CHAT_EXTRA_GUTTER = 20;

export function useChatScreenLayout() {
  const insets = useSafeAreaInsets();

  return useMemo(() => {
    const paddingHorizontal = CHAT_EXTRA_GUTTER + Math.max(insets.left, insets.right, 0);
    const paddingBottom = Math.max(insets.bottom, 12);

    return {
      insets,
      paddingHorizontal,
      paddingBottom,
      listContentStyle: {
        paddingTop: 12,
        paddingBottom: 16,
        flexGrow: 1 as const,
      },
      headerStyle: {
        paddingHorizontal,
        paddingTop: 4,
        paddingBottom: 12,
      },
      composerStyle: {
        paddingHorizontal,
        paddingTop: 10,
        paddingBottom,
      },
      bannerStyle: {
        paddingHorizontal,
      },
    };
  }, [insets.bottom, insets.left, insets.right]);
}
