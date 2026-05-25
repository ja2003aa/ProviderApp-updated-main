import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert } from 'react-native';
import {
  EXPO_AV_REBUILD_HINT,
  loadExpoAv,
  type ChatRecording,
} from '../lib/chat/loadExpoAv';

type SendAudioPayload = { localUri: string; durationMs: number };

export function useBookingChatRecorder({
  disabled,
  onSendAudio,
}: {
  disabled: boolean;
  onSendAudio: (payload: SendAudioPayload) => Promise<void>;
}) {
  const recordingRef = useRef<ChatRecording | null>(null);
  const startingRef = useRef(false);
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

  const releaseRecording = useCallback(async () => {
    const rec = recordingRef.current;
    if (!rec) {
      setIsRecording(false);
      return;
    }
    try {
      await rec.stopAndUnloadAsync();
    } catch (_) {
      /* already unloaded */
    }
    recordingRef.current = null;
    setIsRecording(false);
  }, []);

  useEffect(() => {
    return () => {
      releaseRecording().catch(() => {});
    };
  }, [releaseRecording]);

  const startRecording = useCallback(async () => {
    if (disabled || isRecording || startingRef.current) return;
    startingRef.current = true;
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
      await releaseRecording();
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: true,
        playsInSilentModeIOS: true,
      });
      const { recording } = await Audio.Recording.createAsync(
        Audio.RecordingOptionsPresets.HIGH_QUALITY
      );
      recordingRef.current = recording;
      setIsRecording(true);
    } catch (e) {
      console.error('[chat recorder]', e);
      await releaseRecording();
      Alert.alert('تعذر التسجيل', 'حاولي مرة أخرى بعد لحظة.');
    } finally {
      startingRef.current = false;
    }
  }, [disabled, isRecording, releaseRecording]);

  const stopRecordingAndSend = useCallback(async () => {
    const rec = recordingRef.current;
    if (!rec || !isRecording) return;
    setIsRecording(false);
    try {
      const status = await rec.getStatusAsync();
      const uri = rec.getURI();
      const durationMs = status?.durationMillis || 0;
      await rec.stopAndUnloadAsync();
      recordingRef.current = null;
      if (!uri || durationMs < 400) return;
      await onSendAudio({ localUri: uri, durationMs });
    } catch (e) {
      console.error('[chat recorder stop]', e);
      Alert.alert('تعذر إرسال التسجيل', e instanceof Error ? e.message : '');
    } finally {
      recordingRef.current = null;
      startingRef.current = false;
      try {
        const av = await loadExpoAv();
        if (av) {
          await av.Audio.setAudioModeAsync({
            allowsRecordingIOS: false,
            playsInSilentModeIOS: true,
          });
        }
      } catch (_) {
        /* ignore */
      }
    }
  }, [isRecording, onSendAudio]);

  const micPressableProps = {
    onLongPress: startRecording,
    onPressOut: stopRecordingAndSend,
    delayLongPress: 280,
  };

  return { isRecording, micPressableProps, micAvailable, releaseRecording };
}
