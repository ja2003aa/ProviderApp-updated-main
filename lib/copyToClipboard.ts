import { Alert, Platform, Share } from "react-native";

export async function copyTextToClipboard(
  text: string,
  successMessage = "تم نسخ رقم الحجز"
): Promise<void> {
  const value = text.trim();
  if (!value) return;

  if (Platform.OS === "web" && typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(value);
      Alert.alert("تم النسخ", successMessage);
      return;
    } catch {
      // Fall through.
    }
  }

  try {
    const result = await Share.share(
      Platform.OS === "ios" ? { message: value } : { message: value, title: "رقم الحجز" }
    );
    if (result.action === Share.sharedAction) {
      return;
    }
  } catch {
    Alert.alert("رقم الحجز", value);
  }
}
