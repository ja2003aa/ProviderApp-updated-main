import React from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppHeader, MoreSubpageHeader } from '../../components/ui';
import { MORE_MENU_HREF } from '../../components/ui/MoreSubpageHeader';
import { goBackOrReplace } from '../../lib/navigation/goBackOrReplace';
import { SUPPORT_BG } from '../../screens/support/supportLayout';
import { SupportFloatingButton } from './SupportFloatingButton';

type Props = {
  title: string;
  children: React.ReactNode;
  onBack?: () => void;
  backHref?: string;
  bodyStyle?: StyleProp<ViewStyle>;
  showFab?: boolean;
  onFabPress?: () => void;
  fabLabel?: string;
  fabBottomOffset?: number;
};

/** غلاف موحّد لصفحات الدعم — نفس هيكل «المزيد» وإعداد الحساب */
export function SupportPageShell({
  title,
  children,
  onBack,
  backHref = MORE_MENU_HREF,
  bodyStyle,
  showFab = true,
  onFabPress,
  fabLabel = 'تواصل مع الدعم',
  fabBottomOffset = 0,
}: Props) {
  const router = useRouter();

  const handleBack = () => {
    if (onBack) {
      onBack();
      return;
    }
    goBackOrReplace(router, backHref);
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: SUPPORT_BG }} edges={['left', 'right']}>
      <AppHeader />
      <MoreSubpageHeader title={title} onBack={handleBack} backgroundColor={SUPPORT_BG} />
      <View style={[{ flex: 1, backgroundColor: SUPPORT_BG }, bodyStyle]}>
        {children}
        {showFab && onFabPress ? (
          <SupportFloatingButton
            onPress={onFabPress}
            accessibilityLabel={fabLabel}
            bottomOffset={fabBottomOffset}
          />
        ) : null}
      </View>
    </SafeAreaView>
  );
}
