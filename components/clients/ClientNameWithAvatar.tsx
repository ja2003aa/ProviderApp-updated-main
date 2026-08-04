import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { PersonAvatar } from '../ui';
import type { CalendarEvent } from '../../types/calendar';
import { DesignSystem } from '../../utils/designSystem';
import { normalizeAvatarColorIndex } from '../../lib/avatar/personAvatar';
import { useClientAvatar } from '../../hooks/useClientAvatar';

export type ClientAvatarFields = {
  clientName?: string | null;
  name?: string | null;
  clientId?: string | null;
  clientAvatarUrl?: string | null;
  clientAvatarColorIndex?: number | null;
};

export function getClientDisplayName(fields: ClientAvatarFields, fallback = 'عميلة غير معروفة') {
  return fields.clientName?.trim() || fields.name?.trim() || fallback;
}

export function getClientAvatarProps(fields: ClientAvatarFields) {
  const name = getClientDisplayName(fields);
  const seed = fields.clientId || name;
  return {
    name,
    seed,
    imageUri: fields.clientAvatarUrl || null,
    colorIndex: normalizeAvatarColorIndex(fields.clientAvatarColorIndex),
    userId: fields.clientId || null,
    fallbackUrl: fields.clientAvatarUrl || null,
    fallbackColorIndex: normalizeAvatarColorIndex(fields.clientAvatarColorIndex),
  };
}

function resolveNameTypography(
  textStyle: StyleProp<TextStyle> | undefined,
  avatarSize: number,
  numberOfLines: number
) {
  const flat = StyleSheet.flatten(textStyle) ?? {};
  const fontSize = typeof flat.fontSize === 'number' ? flat.fontSize : 15;
  const lineHeight =
    typeof flat.lineHeight === 'number'
      ? flat.lineHeight
      : numberOfLines === 1
        ? avatarSize
        : Math.ceil(fontSize * 1.45);

  return { fontSize, lineHeight };
}

type ClientNameWithAvatarProps = {
  name?: string | null;
  clientId?: string | null;
  userId?: string | null;
  salonClientId?: string | null;
  stylistId?: string | null;
  imageUri?: string | null;
  colorIndex?: number | null;
  size?: number;
  textStyle?: StyleProp<TextStyle>;
  style?: StyleProp<ViewStyle>;
  numberOfLines?: number;
  fallbackName?: string;
};

export function ClientNameWithAvatar({
  name,
  clientId,
  userId,
  salonClientId,
  stylistId,
  imageUri,
  colorIndex,
  size = 36,
  textStyle,
  style,
  numberOfLines = 1,
  fallbackName = 'عميلة غير معروفة',
}: ClientNameWithAvatarProps) {
  const displayName = name?.trim() || fallbackName;
  const seed = salonClientId || clientId || userId || displayName;
  const { fontSize, lineHeight } = resolveNameTypography(textStyle, size, numberOfLines);
  const resolvedAvatar = useClientAvatar({
    clientId,
    userId,
    salonClientId,
    stylistId,
    fallbackUrl: imageUri,
    fallbackColorIndex: colorIndex,
  });

  return (
    <View style={[styles.row, style]}>
      <PersonAvatar
        name={displayName}
        imageUri={resolvedAvatar.avatarUrl}
        seed={seed}
        colorIndex={resolvedAvatar.colorIndex}
        size={size}
      />
      <Text
        style={[
          styles.name,
          { fontSize, lineHeight },
          textStyle,
        ]}
        numberOfLines={numberOfLines}
      >
        {displayName}
      </Text>
    </View>
  );
}

export function ClientNameWithAvatarFromEvent({
  event,
  size,
  textStyle,
  style,
  numberOfLines,
  fallbackName,
}: {
  event: CalendarEvent;
  size?: number;
  textStyle?: StyleProp<TextStyle>;
  style?: StyleProp<ViewStyle>;
  numberOfLines?: number;
  fallbackName?: string;
}) {
  const avatar = getClientAvatarProps(event);
  return (
    <ClientNameWithAvatar
      name={avatar.name}
      userId={event.clientId}
      imageUri={avatar.imageUri}
      colorIndex={avatar.colorIndex}
      size={size}
      textStyle={textStyle}
      style={style}
      numberOfLines={numberOfLines}
      fallbackName={fallbackName}
    />
  );
}

type ClientPersonAvatarProps = {
  name: string;
  clientId?: string | null;
  userId?: string | null;
  salonClientId?: string | null;
  stylistId?: string | null;
  imageUri?: string | null;
  colorIndex?: number | null;
  size?: number;
  style?: ViewStyle;
};

export function ClientPersonAvatar({
  name,
  clientId,
  userId,
  salonClientId,
  stylistId,
  imageUri,
  colorIndex,
  size = 40,
  style,
}: ClientPersonAvatarProps) {
  const seed = salonClientId || clientId || userId || name;
  const resolvedAvatar = useClientAvatar({
    clientId,
    userId,
    salonClientId,
    stylistId,
    fallbackUrl: imageUri,
    fallbackColorIndex: colorIndex,
  });

  return (
    <PersonAvatar
      name={name}
      imageUri={resolvedAvatar.avatarUrl}
      seed={seed}
      colorIndex={resolvedAvatar.colorIndex}
      size={size}
      style={style}
    />
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minWidth: 0,
    maxWidth: '100%',
    direction: 'rtl',
  },
  name: {
    flexShrink: 1,
    minWidth: 0,
    fontFamily: DesignSystem.typography.fontFamily.bold,
    fontSize: 15,
    lineHeight: 22,
    color: DesignSystem.colors.textPrimary,
    textAlign: 'right',
    writingDirection: 'rtl',
    includeFontPadding: false,
  },
});
