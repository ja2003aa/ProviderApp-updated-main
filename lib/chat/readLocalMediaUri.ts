import * as FileSystem from 'expo-file-system/legacy';

function normalizeFileUri(uri: string) {
  if (!uri) return '';
  if (uri.startsWith('file://')) return uri;
  return `file://${uri.replace(/^file:\/\//, '')}`;
}

async function readFilePrefixBase64(uri: string, length = 12) {
  return FileSystem.readAsStringAsync(normalizeFileUri(uri), {
    encoding: FileSystem.EncodingType.Base64,
    position: 0,
    length,
  });
}

export async function isLikelyM4aFile(uri: string) {
  try {
    const base64 = await readFilePrefixBase64(uri, 12);
    if (!base64) return false;
    const binary = globalThis.atob(base64);
    return binary.length >= 8 && binary.slice(4, 8) === 'ftyp';
  } catch {
    return false;
  }
}

export async function assertValidVoiceRecordingFile(uri: string, { minBytes = 800 } = {}) {
  const fileUri = normalizeFileUri(uri);
  const info = await FileSystem.getInfoAsync(fileUri);
  if (!info.exists) {
    throw new Error('ملف التسجيل غير موجود على الجهاز');
  }
  if (!('size' in info) || !info.size || info.size < minBytes) {
    throw new Error('التسجيل قصير جداً أو تالف');
  }
  const validM4a = await isLikelyM4aFile(fileUri);
  if (!validM4a) {
    throw new Error('صيغة التسجيل غير مدعومة');
  }
}

export async function cacheRecordingUri(uri: string) {
  const sourceUri = normalizeFileUri(uri);
  const destUri = `${FileSystem.cacheDirectory}chat-voice-${Date.now()}.m4a`;
  await FileSystem.copyAsync({ from: sourceUri, to: destUri });
  await assertValidVoiceRecordingFile(destUri);
  return destUri;
}

export async function readUriAsUploadBlob(uri: string) {
  const fileUri = normalizeFileUri(uri);
  const info = await FileSystem.getInfoAsync(fileUri);
  if (!info.exists) {
    throw new Error('ملف التسجيل غير موجود على الجهاز');
  }
  if ('size' in info && info.size === 0) {
    throw new Error('ملف التسجيل فارغ');
  }

  const response = await fetch(fileUri);
  if (!response.ok) {
    throw new Error('فشل قراءة الملف من الجهاز');
  }

  const blob = await response.blob();
  if (!blob?.size) {
    throw new Error('ملف التسجيل فارغ');
  }

  return blob;
}
