/** Lazy-load expo-av so chat screens work before a dev-client rebuild. */
type ExpoAvModule = typeof import('expo-av');

let cache: ExpoAvModule | null | undefined;

export const EXPO_AV_REBUILD_HINT =
  'التسجيل الصوتي يحتاج إعادة بناء تطبيق البروفايدر بعد إضافة الميكروفون:\n\nnpx expo run:ios\nأو\nnpx expo run:android';

export async function loadExpoAv(): Promise<ExpoAvModule | null> {
  if (cache !== undefined) return cache;
  try {
    cache = await import('expo-av');
    return cache;
  } catch (e) {
    console.warn('[expo-av] unavailable — rebuild dev client required', e);
    cache = null;
    return null;
  }
}

export type ChatRecording = {
  stopAndUnloadAsync: () => Promise<void>;
  getStatusAsync: () => Promise<{ durationMillis?: number; isRecording?: boolean }>;
  getURI: () => string | null;
};
