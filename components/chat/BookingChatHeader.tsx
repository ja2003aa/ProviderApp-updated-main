import { useRouter } from 'expo-router';
import React from 'react';
import { Text, View, type ViewStyle } from 'react-native';
import { BackButton } from '../ui';
import { ClientPersonAvatar } from '../clients/ClientNameWithAvatar';
import { bookingChatScreenStyles as styles } from '../../lib/chat/bookingChatScreenStyles';

/** صف ثابت: اسم يمين | صورة | زر رجوع يمين الشاشة */
const HEADER_ROW_LTR = { direction: 'ltr' as const };

type Props = {
  title: string;
  subtitle?: string | null;
  avatarUrl?: string | null;
  avatarSeed?: string | null;
  avatarColorIndex?: number | null;
  onBack?: () => void;
  headerStyle?: ViewStyle;
};

export default function BookingChatHeader({
  title,
  subtitle,
  avatarUrl,
  avatarSeed,
  avatarColorIndex,
  onBack,
  headerStyle,
}: Props) {
  const router = useRouter();

  return (
    <View style={[styles.header, headerStyle]}>
      <View style={[styles.headerRow, HEADER_ROW_LTR]}>
        <BackButton
          onPress={onBack ?? (() => router.back())}
          style={styles.headerBackBtn}
        />
        <View style={styles.headerIdentity}>
          <ClientPersonAvatar
            name={title}
            userId={avatarSeed}
            imageUri={avatarUrl}
            colorIndex={avatarColorIndex}
            size={40}
            style={styles.headerAvatar}
          />
          <View style={styles.headerTextCol}>
            <Text style={styles.headerTitle} numberOfLines={1} ellipsizeMode="tail">
              {title}
            </Text>
            {subtitle ? (
              <Text style={styles.headerSub} numberOfLines={1} ellipsizeMode="tail">
                {subtitle}
              </Text>
            ) : null}
          </View>
        </View>
        <View style={styles.headerSpacer} />
      </View>
    </View>
  );
}
