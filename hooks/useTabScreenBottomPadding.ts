import { Platform } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export const TAB_BAR_HEIGHT = Platform.OS === "ios" ? 49 : 56;
export const TAB_SCREEN_MIN_BOTTOM_PADDING = 120;

/** Bottom padding so scroll content clears the native tab bar. */
export function useTabScreenBottomPadding(extra = 24): number {
  const insets = useSafeAreaInsets();
  return Math.max(TAB_SCREEN_MIN_BOTTOM_PADDING, TAB_BAR_HEIGHT + insets.bottom + extra);
}
