import { Platform } from 'react-native';

type AudioModule = {
  AndroidOutputFormat: { MPEG_4: number };
  AndroidAudioEncoder: { AAC: number };
  IOSOutputFormat: { MPEG4AAC: string };
  IOSAudioQuality: { HIGH: number };
  RecordingOptionsPresets: { HIGH_QUALITY: { web: unknown } };
};

export function getChatVoiceRecordingOptionsFromAudio(AudioModule: AudioModule) {
  if (!AudioModule || Platform.OS === 'web') {
    return AudioModule.RecordingOptionsPresets.HIGH_QUALITY;
  }

  return {
    isMeteringEnabled: false,
    android: {
      extension: '.m4a',
      outputFormat: AudioModule.AndroidOutputFormat.MPEG_4,
      audioEncoder: AudioModule.AndroidAudioEncoder.AAC,
      sampleRate: 44100,
      numberOfChannels: 1,
      bitRate: 128000,
    },
    ios: {
      extension: '.m4a',
      outputFormat: AudioModule.IOSOutputFormat.MPEG4AAC,
      audioQuality: AudioModule.IOSAudioQuality.HIGH,
      sampleRate: 44100,
      numberOfChannels: 1,
      bitRate: 128000,
      linearPCMBitDepth: 16,
      linearPCMIsBigEndian: false,
      linearPCMIsFloat: false,
    },
    web: AudioModule.RecordingOptionsPresets.HIGH_QUALITY.web,
  };
}
