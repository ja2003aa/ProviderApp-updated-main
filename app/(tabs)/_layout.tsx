import { Tabs, useRouter, useSegments } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { TouchableOpacity, View } from 'react-native';
import { usePermissions } from '../../hooks/usePermissions';
import { ActivationGate } from '../../components/onboarding/ActivationGate';
import { Logo } from '../../components/ui';
import { DesignSystem } from '../../utils/designSystem';

/**
 * Main app shell only — no auth screens here, so the tab bar never appears on Welcome/Login.
 */
export default function TabsLayout() {
  const { isEmployee } = usePermissions();
  const segments = useSegments();
  const router = useRouter();

  const isOnProfilePage = segments.length >= 2 && (segments as string[])[1] === 'profile';

  return (
    <View style={{ flex: 1 }}>
    <Tabs
      screenOptions={({ route }) => {
        let iconName: keyof typeof Ionicons.glyphMap = 'ellipse-outline';

        switch (route.name) {
          case 'home':
            iconName = 'home-outline';
            break;
          case 'clients':
            iconName = 'people-outline';
            break;
          case 'sales':
            iconName = 'cash-outline';
            break;
          case 'more':
            iconName = isEmployee ? 'settings-outline' : 'menu-outline';
            break;
        }

        return {
          headerShown: false,
          tabBarStyle: { backgroundColor: DesignSystem.colors.background },
          tabBarActiveTintColor: '#9884b4',
          tabBarInactiveTintColor: 'gray',
          tabBarIcon: ({ color, size }) =>
            route.name === 'calendar' ? (
              <Logo size={Math.round(size * 1.2)} color={color} />
            ) : (
              <Ionicons name={iconName} size={size} color={color} />
            ),
        };
      }}
    >
      <Tabs.Screen name="home" options={{ title: 'الرئيسية' }} />
      <Tabs.Screen name="calendar" options={{ title: 'التقويم' }} />
      <Tabs.Screen name="sales" options={{ title: 'المبيعات' }} />
      <Tabs.Screen
        name="clients"
        options={{
          title: 'العميلات',
          tabBarButton: isEmployee ? () => null : undefined,
        }}
      />
      <Tabs.Screen
        name="more"
        listeners={{
          tabPress: (e) => {
            e.preventDefault();
            router.replace('/more');
          },
        }}
        options={{
          title: isEmployee ? 'الإعدادات' : 'المزيد',
          tabBarButton: isOnProfilePage
            ? (props) => {
                const { onPress } = props;
                return (
                  <TouchableOpacity
                    onPress={onPress}
                    style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}
                    accessibilityState={{ selected: false }}
                  >
                    {props.children}
                  </TouchableOpacity>
                );
              }
            : undefined,
        }}
      />
    </Tabs>
    <ActivationGate />
    </View>
  );
}
