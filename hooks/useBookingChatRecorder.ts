import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert } from 'react-native';
import {
  EXPO_AV_REBUILD_HINT,
  loadExpoAv,
  type ChatRecording,
} from '../lib/chat/loadExpoAv';
import { cacheRecordingUri, assertValidVoiceRecordingFile } from '../lib/chat/readLocalMediaUri';
import { getChatVoiceRecordingOptionsFromAudio } from '../lib/chat/chatVoiceRecordingOptions';

type SendAudioPayload = { localUri: string; durationMs: number };
type ExpoAudio = Awaited<ReturnType<typeof loadExpoAv>> extends infer M
  ? M extends { Audio: infer A }
    ? A
    : never
  : never;

export function useBookingChatRecorder({
  disabled,
  onSendAudio,
}: {
  disabled: boolean;
  onSendAudio: (payload: SendAudioPayload) => Promise<void>;
}) {
  const recordingRef = useRef<ChatRecording | null>(null);
  const startingRef = useRef(false);
  const sessionRef = useRef(0);
  const [isRecording, setIsRecording] = useState(false);
  const [micAvailable, setMicAvailable] = useState<boolean | null>(null);

  useEffect(() => {
    let cancelled = false;
    loadExpoAv().then((mod) => {
      if (!cancelled) setMicAvailable(!!mod);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const releaseRecording = useCallback(async (Audio?: ExpoAudio | null) => {
    const rec = recordingRef.current;
    recordingRef.current = null;
    setIsRecording(false);

    if (!rec) return;

    try {
      const status = await rec.getStatusAsync();
      if (status?.isRecording || status?.canRecord) {
        await rec.stopAndUnloadAsync();
      } else {
        await rec.stopAndUnloadAsync();
      }
    } catch {
      /* already unloaded */
    }

    if (Audio) {
      try {
        await Audio.setAudioModeAsync({
          allowsRecordingIOS: false,
          playsInSilentModeIOS: true,
        });
      } catch {
        /* ignore */
      }
    }
  }, []);

  useEffect(() => {
    return () => {
      loadExpoAv()
        .then((mod) => releaseRecording(mod?.Audio ?? null))
        .catch(() => releaseRecording());
    };
  }, [releaseRecording]);

  const resetAudioModeForRecording = useCallback(async (Audio: ExpoAudio) => {
    await Audio.setAudioModeAsync({
      allowsRecordingIOS: false,
      playsInSilentModeIOS: true,
    });
    await Audio.setAudioModeAsync({
      allowsRecordingIOS: true,
      playsInSilentModeIOS: true,
    });
  }, []);

  const startRecording = useCallback(async () => {
    if (disabled || startingRef.current || recordingRef.current) return;

    startingRef.current = true;
    const session = ++sessionRef.current;

    try {
      const av = await loadExpoAv();
      if (!av) {
        Alert.alert('التسجيل غير متاح', EXPO_AV_REBUILD_HINT);
        return;
      }
      const { Audio } = av;

      const perm = await Audio.requestPermissionsAsync();
      if (!perm.granted) {
        Alert.alert('الإذن مطلوب', 'فعّلي الميكروفون من الإعدادات.');
        return;
      }

      await releaseRecording(Audio);
      if (session !== sessionRef.current) return;

      await resetAudioModeForRecording(Audio);
      if (session !== sessionRef.current) return;

      const recording = new Audio.Recording();
      await recording.prepareToRecordAsync(getChatVoiceRecordingOptionsFromAudio(Audio));
      if (session !== sessionRef.current) {
        await recording.stopAndUnloadAsync().catch(() => {});
        return;
      }

      await recording.startAsync();
      if (session !== sessionRef.current) {
        await recording.stopAndUnloadAsync().catch(() => {});
        return;
      }

      recordingRef.current = recording;
      setIsRecording(true);
    } catch (e) {
      console.error('[chat recorder]', e);
      const av = await loadExpoAv();
      await releaseRecording(av?.Audio ?? null);
      Alert.alert('تعذر التسجيل', 'حاولي مرة أخرى بعد لحظة.');
    } finally {
      startingRef.current = false;
    }
  }, [disabled, releaseRecording, resetAudioModeForRecording]);

  const stopRecordingAndSend = useCallback(async () => {
    if (startingRef.current) {
      sessionRef.current += 1;
      startingRef.current = false;
      const av = await loadExpoAv();
      await releaseRecording(av?.Audio ?? null);
      return;
    }

    const rec = recordingRef.current;
    if (!rec) return;

    recordingRef.current = null;
    setIsRecording(false);

    try {
      const status = await rec.getStatusAsync();
      const durationMs = status?.durationMillis || 0;
      await rec.stopAndUnloadAsync();
      const uri = rec.getURI();
      if (!uri || durationMs < 400) return;
      const cachedUri = await cacheRecordingUri(uri);
      await assertValidVoiceRecordingFile(cachedUri);
      await onSendAudio({ localUri: cachedUri, durationMs });
    } catch (e) {
      console.error('[chat recorder stop]', e);
      Alert.alert('تعذر إرسال التسجيل', e instanceof Error ? e.message : '');
    } finally {
      startingRef.current = false;
      try {
        const av = await loadExpoAv();
        if (av) {
          await av.Audio.setAudioModeAsync({
            allowsRecordingIOS: false,
            playsInSilentModeIOS: true,
          });
        }
      } catch {
        /* ignore */
      }
    }
  }, [onSendAudio, releaseRecording]);

  const micPressableProps = {
    onLongPress: startRecording,
    onPressOut: stopRecordingAndSend,
    delayLongPress: 280,
  };

  return { isRecording, micPressableProps, micAvailable, releaseRecording };
}
