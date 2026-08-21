import * as FileSystem from 'expo-file-system/legacy';
import { getDownloadURL, ref } from 'firebase/storage';
import { storage } from '../firebase';
import { assertValidVoiceRecordingFile, isLikelyM4aFile } from './readLocalMediaUri';

function hashString(input?: string | null) {
  const str = String(input || '');
  let hash = 0;
  for (let i = 0; i < str.length; i += 1) {
    hash = (hash * 31 + str.charCodeAt(i)) | 0;
  }
  return Math.abs(hash).toString(36);
}

function cacheKeyForMessage({
  messageId,
  mediaStoragePath,
  mediaUrl,
}: {
  messageId?: string | null;
  mediaStoragePath?: string | null;
  mediaUrl?: string | null;
}) {
  if (messageId) return String(messageId);
  if (mediaStoragePath) return String(mediaStoragePath);
  if (typeof mediaUrl === 'string' && mediaUrl.trim()) return mediaUrl.trim();
  return String(Date.now());
}

function cachePathForMessage(cacheKey: string) {
  const id = hashString(cacheKey);
  return `${FileSystem.cacheDirectory}chat-audio-playback-${id}.m4a`;
}

async function removeIfExists(uri: string) {
  const info = await FileSystem.getInfoAsync(uri);
  if (info.exists) {
    await FileSystem.deleteAsync(uri, { idempotent: true });
  }
}

export async function resolveChatAudioLocalUri({
  mediaUrl,
  mediaStoragePath,
  messageId,
  forceRefresh = false,
}: {
  mediaUrl?: string | null;
  mediaStoragePath?: string | null;
  messageId?: string | null;
  forceRefresh?: boolean;
}) {
  let remoteUrl = typeof mediaUrl === 'string' ? mediaUrl.trim() : '';
  if (mediaStoragePath) {
    try {
      remoteUrl = await getDownloadURL(ref(storage, mediaStoragePath));
    } catch {
      /* keep mediaUrl fallback */
    }
  }

  if (!remoteUrl) {
    throw new Error('رابط الصوت غير متاح');
  }

  const cacheKey = cacheKeyForMessage({ messageId, mediaStoragePath, mediaUrl });
  const destUri = cachePathForMessage(cacheKey);

  if (forceRefresh) {
    await removeIfExists(destUri);
  } else {
    const cached = await FileSystem.getInfoAsync(destUri);
    if (cached.exists && 'size' in cached && cached.size > 0) {
      const valid = await isLikelyM4aFile(destUri);
      if (valid) {
        return destUri;
      }
      await removeIfExists(destUri);
    }
  }

  const downloaded = await FileSystem.downloadAsync(remoteUrl, destUri);
  const localUri = downloaded?.uri || destUri;
  await assertValidVoiceRecordingFile(localUri, { minBytes: 400 });
  return localUri;
}
