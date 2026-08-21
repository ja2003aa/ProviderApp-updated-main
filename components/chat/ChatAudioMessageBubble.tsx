import { Ionicons } from '@expo/vector-icons';
import type { AVPlaybackStatus } from 'expo-av';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  I18nManager,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { resolveChatAudioLocalUri } from '../../lib/chat/resolveChatAudioLocalUri';
import { loadExpoAv } from '../../lib/chat/loadExpoAv';

type ActiveSession = {
  sound: { stopAsync: () => Promise<void>; unloadAsync: () => Promise<void> };
  onStopped?: () => void;
};

type PlaybackSound = {
  stopAsync: () => Promise<void>;
  unloadAsync: () => Promise<void>;
  pauseAsync: () => Promise<void>;
  playAsync: () => Promise<void>;
  getStatusAsync: () => Promise<AVPlaybackStatus>;
  setPositionAsync: (position: number) => Promise<void>;
};

let activeSession: ActiveSession | null = null;

async function stopActiveSession() {
  const session = activeSession;
  activeSession = null;
  if (!session) return;

  try {
    await session.sound.stopAsync();
  } catch {
    /* already stopped */
  }
  try {
    await session.sound.unloadAsync();
  } catch {
    /* already unloaded */
  }
  session.onStopped?.();
}

function formatDurationMs(durationMs?: number | null) {
  const totalSec = Math.max(0, Math.round((durationMs || 0) / 1000));
  const min = Math.floor(totalSec / 60);
  const sec = totalSec % 60;
  return `${min}:${String(sec).padStart(2, '0')}`;
}

function buildWaveformBars(seed: string, count = 12) {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  }

  const bars: number[] = [];
  for (let i = 0; i < count; i += 1) {
    hash = (hash * 1103515245 + 12345) | 0;
    bars.push(4 + (Math.abs(hash) % 12));
  }
  return bars;
}

async function ensurePlaybackAudioMode(
  Audio: NonNullable<Awaited<ReturnType<typeof loadExpoAv>>>['Audio']
) {
  await Audio.setAudioModeAsync({
    allowsRecordingIOS: false,
    playsInSilentModeIOS: true,
    staysActiveInBackground: false,
    shouldDuckAndroid: true,
    playThroughEarpieceAndroid: false,
  });
}

function ChatAudioWaveform({
  bars,
  progress,
  activeColor,
  inactiveColor,
}: {
  bars: number[];
  progress: number;
  activeColor: string;
  inactiveColor: string;
}) {
  const activeBars = Math.round(progress * bars.length);

  return (
    <View style={styles.waveformTrack}>
      {bars.map((height, index) => (
        <View
          key={`bar-${index}`}
          style={[
            styles.waveformBar,
            {
              height,
              backgroundColor: index < activeBars ? activeColor : inactiveColor,
            },
          ]}
        />
      ))}
    </View>
  );
}

type Props = {
  mediaUrl?: string | null;
  mediaStoragePath?: string | null;
  durationMs?: number | null;
  mine?: boolean;
  messageId?: string | null;
  accentColor?: string;
  mutedColor?: string;
  durationColor?: string;
};

export default function ChatAudioMessageBubble({
  mediaUrl,
  mediaStoragePath,
  durationMs,
  mine,
  messageId,
  accentColor = '#9884b4',
  mutedColor,
  durationColor,
}: Props) {
  const soundRef = useRef<PlaybackSound | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [positionMs, setPositionMs] = useState(0);
  const [resolvedLocalUri, setResolvedLocalUri] = useState<string | null>(null);

  const bars = useMemo(
    () => buildWaveformBars(messageId || mediaUrl || 'voice'),
    [messageId, mediaUrl]
  );

  const activeColor = mine ? '#fff' : accentColor;
  const inactiveWaveColor =
    mutedColor || (mine ? 'rgba(255,255,255,0.42)' : 'rgba(152,132,180,0.38)');
  const durationTextColor = durationColor || (mine ? 'rgba(255,255,255,0.82)' : '#667781');
  const playIconColor = mine ? accentColor : '#fff';
  const playButtonBg = mine ? '#fff' : accentColor;

  const cleanup = useCallback(async () => {
    const sound = soundRef.current;
    soundRef.current = null;
    setIsPlaying(false);
    setIsLoading(false);
    setPositionMs(0);

    if (!sound) return;

    if (activeSession?.sound === sound) {
      activeSession = null;
    }

    try {
      await sound.stopAsync();
    } catch {
      /* ignore */
    }
    try {
      await sound.unloadAsync();
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    return () => {
      cleanup();
    };
  }, [cleanup]);

  // Prefetch audio into local cache so tapping play feels instant.
  useEffect(() => {
    let cancelled = false;

    if (!mediaUrl && !mediaStoragePath) return undefined;

    setResolvedLocalUri(null);
    resolveChatAudioLocalUri({
      mediaUrl,
      mediaStoragePath,
      messageId,
      forceRefresh: false,
    })
      .then((uri) => {
        if (!cancelled) setResolvedLocalUri(uri);
      })
      .catch(() => {
        // Ignore prefetch failures; play button will retry.
      });

    return () => {
      cancelled = true;
    };
  }, [mediaUrl, mediaStoragePath, messageId]);

  const onPlaybackStatus = useCallback((status: AVPlaybackStatus) => {
    if (!status.isLoaded) return;

    setPositionMs(status.positionMillis || 0);

    if (status.didJustFinish) {
      setIsPlaying(false);
      setPositionMs(0);
      if (activeSession?.sound === soundRef.current) {
        activeSession = null;
      }
    }
  }, []);

  const togglePlayback = useCallback(async () => {
    if (!mediaUrl || isLoading) return;

    const av = await loadExpoAv();
    if (!av) return;

    const { Audio } = av;

    if (isPlaying && soundRef.current) {
      await soundRef.current.pauseAsync();
      setIsPlaying(false);
      if (activeSession?.sound === soundRef.current) {
        activeSession = null;
      }
      return;
    }

    if (soundRef.current) {
      await stopActiveSession();
      const status = await soundRef.current.getStatusAsync();
      if (
        status.isLoaded &&
        (status.didJustFinish ||
          (status.durationMillis && status.positionMillis >= status.durationMillis - 80))
      ) {
        await soundRef.current.setPositionAsync(0);
        setPositionMs(0);
      }
      await ensurePlaybackAudioMode(Audio);
      await soundRef.current.playAsync();
      setIsPlaying(true);
      activeSession = {
        sound: soundRef.current,
        onStopped: () => {
          setIsPlaying(false);
          setPositionMs(0);
        },
      };
      return;
    }

    setIsLoading(true);
    try {
      await stopActiveSession();
      await ensurePlaybackAudioMode(Audio);

      const loadLocalSound = async (forceRefresh: boolean) => {
        const localUri =
          !forceRefresh && resolvedLocalUri
            ? resolvedLocalUri
            : await resolveChatAudioLocalUri({
                mediaUrl,
                mediaStoragePath,
                messageId,
                forceRefresh,
              });
        return Audio.Sound.createAsync(
          { uri: localUri },
          { shouldPlay: true, progressUpdateIntervalMillis: 80 },
          onPlaybackStatus
        );
      };

      let sound: PlaybackSound;
      try {
        ({ sound } = (await loadLocalSound(false)) as { sound: PlaybackSound });
      } catch {
        ({ sound } = (await loadLocalSound(true)) as { sound: PlaybackSound });
      }

      soundRef.current = sound;
      setIsPlaying(true);
      activeSession = {
        sound,
        onStopped: () => {
          setIsPlaying(false);
          setPositionMs(0);
        },
      };
    } catch (error) {
      console.error('[chat audio playback]', error);
      await cleanup();
    } finally {
      setIsLoading(false);
    }
  }, [
    cleanup,
    isLoading,
    isPlaying,
    mediaStoragePath,
    mediaUrl,
    messageId,
    onPlaybackStatus,
    resolvedLocalUri,
  ]);

  const totalMs = durationMs || 0;
  const progress = totalMs > 0 ? Math.min(1, positionMs / totalMs) : 0;
  const displayMs =
    isPlaying && totalMs > 0 ? Math.max(0, totalMs - positionMs) : totalMs;

  return (
    <View style={styles.root}>
      <View style={styles.mainRow}>
        <Pressable
          style={[styles.playButton, { backgroundColor: playButtonBg }]}
          onPress={togglePlayback}
          disabled={!mediaUrl || isLoading}
          hitSlop={6}
          accessibilityRole="button"
          accessibilityLabel="تشغيل الرسالة الصوتية"
        >
          {isLoading ? (
            <ActivityIndicator size="small" color={playIconColor} />
          ) : (
            <Ionicons
              name={isPlaying ? 'pause' : 'play'}
              size={17}
              color={playIconColor}
              style={isPlaying ? undefined : styles.playIconOffset}
            />
          )}
        </Pressable>

        <View style={styles.bodyCol}>
          <ChatAudioWaveform
            bars={bars}
            progress={isPlaying ? progress : 0}
            activeColor={activeColor}
            inactiveColor={inactiveWaveColor}
          />
          <Text style={[styles.duration, { color: durationTextColor }]}>
            {formatDurationMs(displayMs)}
          </Text>
        </View>
      </View>
    </View>
  );
}

const isRTL = I18nManager.isRTL;

const styles = StyleSheet.create({
  root: {
    width: 228,
    maxWidth: '100%',
  },
  mainRow: {
    flexDirection: isRTL ? 'row-reverse' : 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  playButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    marginTop: 1,
  },
  playIconOffset: {
    marginLeft: isRTL ? 0 : 2,
    marginRight: isRTL ? 2 : 0,
  },
  bodyCol: {
    flex: 1,
    minWidth: 0,
    gap: 5,
    paddingTop: 2,
  },
  waveformTrack: {
    flexDirection: isRTL ? 'row-reverse' : 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 24,
    width: '100%',
    gap: 2,
  },
  waveformBar: {
    width: 2.5,
    borderRadius: 2,
    minHeight: 4,
  },
  duration: {
    fontSize: 11,
    lineHeight: 14,
    textAlign: isRTL ? 'right' : 'left',
    writingDirection: isRTL ? 'rtl' : 'ltr',
  },
});
