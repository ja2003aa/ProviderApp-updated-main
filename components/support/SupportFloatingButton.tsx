import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTabScreenBottomPadding } from '../../hooks/useTabScreenBottomPadding';
import { DesignSystem } from '../../utils/designSystem';

const PURPLE = DesignSystem.colors.primary;
const FAB_SIZE = 56;

type Props = {
  onPress: () => void;
  accessibilityLabel?: string;
  /** إضافة فوق حافة التبويب السفلي (مثلاً فوق حقل المحادثة) */
  bottomOffset?: number;
};

/** زر دعم عائم دائري — ثابت في الركن السفلي */
export function SupportFloatingButton({
  onPress,
  accessibilityLabel = 'تواصل مع الدعم',
  bottomOffset = 0,
}: Props) {
  const tabBottom = useTabScreenBottomPadding(12);

  return (
    <View style={[styles.host, { bottom: tabBottom + bottomOffset }]} pointerEvents="box-none">
      <Pressable
        onPress={onPress}
        style={({ pressed }) => [styles.btn, pressed && styles.btnPressed]}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
      >
        <Ionicons name="chatbubble-ellipses" size={26} color="#FFFFFF" />
      </Pressable>
    </View>
  );
}

export const SUPPORT_FAB_CLEARANCE = FAB_SIZE + 20;

const styles = StyleSheet.create({
  host: {
    position: 'absolute',
    right: 16,
    zIndex: 30,
    elevation: 30,
  },
  btn: {
    width: FAB_SIZE,
    height: FAB_SIZE,
    borderRadius: FAB_SIZE / 2,
    backgroundColor: PURPLE,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 8,
  },
  btnPressed: {
    opacity: 0.92,
    transform: [{ scale: 0.96 }],
  },
});
