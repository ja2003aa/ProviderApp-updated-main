import * as FileSystem from 'expo-file-system/legacy';
import { auth, firebaseWebConfig } from '../firebase';
import { assertValidVoiceRecordingFile } from './readLocalMediaUri';

function normalizeFileUri(uri: string) {
  if (!uri) return '';
  if (uri.startsWith('file://')) return uri;
  return `file://${uri.replace(/^file:\/\//, '')}`;
}

export async function uploadChatAudioFile({
  localUri,
  storagePath,
}: {
  localUri: string;
  storagePath: string;
}) {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('سجّلي الدخول أولاً');
  }

  const fileUri = normalizeFileUri(localUri);
  await assertValidVoiceRecordingFile(fileUri);

  const bucket = firebaseWebConfig.storageBucket;
  if (!bucket) {
    throw new Error('إعدادات التخزين غير متاحة');
  }

  const token = await user.getIdToken();
  const encodedPath = encodeURIComponent(storagePath);
  const uploadUrl = `https://firebasestorage.googleapis.com/v0/b/${bucket}/o?uploadType=media&name=${encodedPath}`;
  const mimeType = 'audio/mp4';

  const result = await FileSystem.uploadAsync(uploadUrl, fileUri, {
    httpMethod: 'POST',
    uploadType: FileSystem.FileSystemUploadType.BINARY_CONTENT,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': mimeType,
    },
  });

  if (result.status < 200 || result.status >= 300) {
    if (__DEV__) {
      console.error('[chat audio upload]', result.status, result.body);
    }
    if (result.status === 401 || result.status === 403) {
      throw new Error('لا تملكين صلاحية رفع الملف');
    }
    throw new Error('تعذر رفع التسجيل الصوتي. حاولي مرة أخرى.');
  }

  let payload: { downloadTokens?: string };
  try {
    payload = JSON.parse(result.body);
  } catch {
    throw new Error('تعذر إكمال رفع الملف');
  }

  const downloadToken = String(payload.downloadTokens || '').split(',')[0];
  const downloadUrl = `https://firebasestorage.googleapis.com/v0/b/${bucket}/o/${encodedPath}?alt=media${
    downloadToken ? `&token=${downloadToken}` : ''
  }`;

  return { downloadUrl, storagePath };
}
