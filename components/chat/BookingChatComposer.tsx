import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  Text,
  TextInput,
  View,
  type PressableProps,
} from 'react-native';
import { bookingChatScreenStyles as styles } from '../../lib/chat/bookingChatScreenStyles';

type ComposerStyle = {
  paddingHorizontal: number;
  paddingTop: number;
  paddingBottom: number;
};

type Props = {
  text: string;
  onChangeText: (value: string) => void;
  onSend: () => void;
  onPickImage: () => void;
  micPressableProps: Pick<PressableProps, 'onLongPress' | 'onPressOut' | 'delayLongPress'>;
  showMic?: boolean;
  isRecording: boolean;
  sending: boolean;
  expired: boolean;
  composerStyle: ComposerStyle;
  expiredText?: string;
};

export default function BookingChatComposer({
  text,
  onChangeText,
  onSend,
  onPickImage,
  micPressableProps,
  showMic = true,
  isRecording,
  sending,
  expired,
  composerStyle,
  expiredText = 'انتهت مدة المحادثة — يمكنكِ الاطلاع على الرسائل السابقة.',
}: Props) {
  if (expired) {
    return (
      <View style={[styles.expiredBanner, composerStyle]}>
        <Text style={styles.closed}>{expiredText}</Text>
      </View>
    );
  }

  return (
    <View style={[styles.composer, composerStyle]}>
      <View style={styles.composerRow}>
        <Pressable
          style={({ pressed }) => [styles.iconBtn, pressed && styles.iconBtnPressed]}
          onPress={onPickImage}
          disabled={sending}
          accessibilityLabel="إرفاق صورة"
        >
          <Ionicons name="image-outline" size={22} color="#666" />
        </Pressable>

        {showMic ? (
          <Pressable
            style={({ pressed }) => [
              styles.iconBtn,
              isRecording && styles.iconBtnRecording,
              pressed && styles.iconBtnPressed,
            ]}
            disabled={sending}
            accessibilityLabel="تسجيل صوتي"
            {...micPressableProps}
          >
            <Ionicons name="mic-outline" size={22} color={isRecording ? '#c62828' : '#666'} />
          </Pressable>
        ) : null}

        <TextInput
          style={styles.input}
          textAlign="right"
          value={text}
          onChangeText={onChangeText}
          placeholder="اكتبي رسالتك..."
          placeholderTextColor="#aaa"
          multiline
          editable={!sending && !isRecording}
          accessibilityLabel="نص الرسالة"
        />

        <Pressable
          style={({ pressed }) => [
            styles.iconBtn,
            styles.sendBtn,
            pressed && styles.sendBtnPressed,
            (!text.trim() || sending) && styles.sendBtnDisabled,
          ]}
          onPress={onSend}
          disabled={sending || !text.trim()}
          accessibilityLabel="إرسال"
        >
          {sending ? (
            <ActivityIndicator color="#fff" size="small" />
          ) : (
            <Ionicons name="send" size={18} color="#fff" style={{ transform: [{ scaleX: -1 }] }} />
          )}
        </Pressable>
      </View>
    </View>
  );
}
