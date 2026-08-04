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
import { ChatGlassBar } from './ChatGlassBar';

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
      <ChatGlassBar style={composerStyle} edge="bottom">
        <Text style={styles.closed}>{expiredText}</Text>
      </ChatGlassBar>
    );
  }

  return (
    <ChatGlassBar style={composerStyle} edge="bottom">
      <View style={styles.composerRow}>
        <TextInput
          style={styles.input}
          textAlign="right"
          value={text}
          onChangeText={onChangeText}
          placeholder=""
          multiline
          editable={!sending && !isRecording}
          accessibilityLabel="نص الرسالة"
        />

        <Pressable
          style={({ pressed }) => [styles.iconBtn, pressed && styles.iconBtnPressed]}
          onPress={onPickImage}
          disabled={sending || isRecording}
          accessibilityLabel="إرفاق صورة"
        >
          <Ionicons name="image-outline" size={24} color="#54656F" />
        </Pressable>

        {showMic && !text.trim() ? (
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
            <Ionicons name="mic-outline" size={24} color={isRecording ? '#c62828' : '#54656F'} />
          </Pressable>
        ) : (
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
        )}
      </View>
    </ChatGlassBar>
  );
}
