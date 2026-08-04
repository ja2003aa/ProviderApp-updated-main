import React from 'react';
import { View, Text, StyleSheet, ViewStyle, StyleProp } from 'react-native';
import { useRouter } from 'expo-router';
import { DesignSystem } from '../../utils/designSystem';
import { BackButton } from './BackButton';
import { goBackOrReplace } from '../../lib/navigation/goBackOrReplace';

export const MORE_MENU_HREF = '/more';
export const ACCOUNT_SETUP_HREF = '/more/account';

/** صف بمواقع ثابتة: زر يسار | عنوان يمين | سهم رجوع يمين */
const HEADER_ROW_LTR = { direction: 'ltr' as const };

type MoreSubpageHeaderProps = {
  title: string;
  /** عنصر يسار الشاشة (مثل زر إضافة) */
  leftAction?: React.ReactNode;
  onBack?: () => void;
  style?: StyleProp<ViewStyle>;
  /** يطابق خلفية الصفحة الرمادية؛ الافتراضي شفاف لوراثة لون الحاوية */
  backgroundColor?: string;
};

export function MoreSubpageHeader({
  title,
  leftAction,
  onBack,
  style,
  backgroundColor = 'transparent',
}: MoreSubpageHeaderProps) {
  const router = useRouter();

  const handleBack = () => {
    if (onBack) {
      onBack();
      return;
    }
    goBackOrReplace(router, MORE_MENU_HREF);
  };

  return (
    <View style={[styles.header, { backgroundColor }, style]}>
      <View style={[styles.headerRow, HEADER_ROW_LTR]}>
        <View style={styles.sideSlot}>
          {leftAction ?? <View style={styles.sidePlaceholder} />}
        </View>

        <Text style={styles.title} numberOfLines={1}>
          {title}
        </Text>

        <BackButton
          onPress={handleBack}
          accessibilityLabel="العودة إلى المزيد"
          iconColor={DesignSystem.colors.textPrimary}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 10,
    overflow: 'visible',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    width: '100%',
    overflow: 'visible',
  },
  sideSlot: {
    minWidth: 34,
    alignItems: 'flex-start',
    justifyContent: 'center',
    flexShrink: 0,
    overflow: 'visible',
  },
  title: {
    flex: 1,
    fontFamily: DesignSystem.typography.fontFamily.bold,
    fontSize: 20,
    color: DesignSystem.colors.textPrimary,
    textAlign: 'right',
    writingDirection: 'rtl',
  },
  sidePlaceholder: {
    width: 34,
    height: 34,
  },
});
