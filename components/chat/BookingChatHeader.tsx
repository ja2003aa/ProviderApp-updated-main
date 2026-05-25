import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React from 'react';
import { Pressable, Text, View, type ViewStyle } from 'react-native';
import { bookingChatScreenStyles as styles } from '../../lib/chat/bookingChatScreenStyles';

type Props = {
  title: string;
  subtitle?: string | null;
  onBack?: () => void;
  headerStyle?: ViewStyle;
};

export default function BookingChatHeader({ title, subtitle, onBack, headerStyle }: Props) {
  const router = useRouter();

  return (
    <View style={[styles.header, headerStyle]}>
      <Pressable
        onPress={onBack ?? (() => router.back())}
        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        style={styles.headerBackBtn}
        accessibilityLabel="رجوع"
      >
        <Ionicons name="arrow-forward" size={24} color="#333" />
      </Pressable>
      <View style={styles.headerTextCol}>
        <Text
          style={styles.headerTitle}
          numberOfLines={1}
          ellipsizeMode="tail"
          textAlign="right"
        >
          {title}
        </Text>
        {subtitle ? (
          <Text
            style={styles.headerSub}
            numberOfLines={2}
            ellipsizeMode="tail"
            textAlign="right"
          >
            {subtitle}
          </Text>
        ) : null}
      </View>
    </View>
  );
}
