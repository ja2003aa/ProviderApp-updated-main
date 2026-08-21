import React from 'react';
import { DynamicColorIOS, Platform, useColorScheme, View } from 'react-native';
import { DarkTheme, DefaultTheme, ThemeProvider } from '@react-navigation/native';
import { Icon, Label, NativeTabs, Badge } from 'expo-router/unstable-native-tabs';
import { usePermissions } from '../../hooks/usePermissions';
import { ActivationGate } from '../../components/onboarding/ActivationGate';
import { useChatNotifications } from '../../context/ChatNotificationContext';
import { TapTouchCapture } from '../../components/DemoTapOverlay';

const ACTIVE_TINT =
  Platform.OS === 'ios'
    ? DynamicColorIOS({ light: '#9884b4', dark: '#c4b3dc' })
    : '#9884b4';

const UNSELECTED_TINT =
  Platform.OS === 'ios'
    ? DynamicColorIOS({ light: '#8E8E93', dark: '#98989D' })
    : '#8E8E93';

export default function TabsLayout() {
  const colorScheme = useColorScheme();
  const { isEmployee } = usePermissions();
  const { unreadChatsCount } = useChatNotifications();

  return (
    <TapTouchCapture>
    <View style={{ flex: 1 }}>
      <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
        <NativeTabs 
          tintColor={ACTIVE_TINT} 
          iconColor={{ default: UNSELECTED_TINT, selected: ACTIVE_TINT }}
          labelStyle={{ default: { color: UNSELECTED_TINT }, selected: { color: ACTIVE_TINT } }}
          minimizeBehavior="automatic"
        >
          <NativeTabs.Trigger name="home" options={{ iconColor: '#8E8E93', selectedIconColor: ACTIVE_TINT }}>
            <Icon sf={{ default: 'house', selected: 'house.fill' }} />
            <Label>الرئيسية</Label>
          </NativeTabs.Trigger>

          <NativeTabs.Trigger name="calendar" options={{ iconColor: '#8E8E93', selectedIconColor: ACTIVE_TINT }}>
            <Icon sf={{ default: 'calendar', selected: 'calendar.circle.fill' }} />
            <Label>التقويم</Label>
          </NativeTabs.Trigger>

          <NativeTabs.Trigger name="sales" options={{ iconColor: '#8E8E93', selectedIconColor: ACTIVE_TINT }}>
            <Icon sf={{ default: 'banknote', selected: 'banknote.fill' }} />
            <Label>المبيعات</Label>
          </NativeTabs.Trigger>

          {!isEmployee && (
            <NativeTabs.Trigger name="clients" options={{ iconColor: '#8E8E93', selectedIconColor: ACTIVE_TINT }}>
              <Icon sf={{ default: 'person.2', selected: 'person.2.fill' }} />
              <Label>العميلات</Label>
            </NativeTabs.Trigger>
          )}

          <NativeTabs.Trigger name="more" href="/more" options={{ iconColor: '#8E8E93', selectedIconColor: ACTIVE_TINT }}>
            <Icon 
              sf={isEmployee ? { default: 'gearshape', selected: 'gearshape.fill' } : { default: 'line.3.horizontal', selected: 'line.3.horizontal' }} 
            />
            <Label>{isEmployee ? 'الإعدادات' : 'المزيد'}</Label>
            {unreadChatsCount > 0 && (
              <Badge>{unreadChatsCount > 99 ? '99+' : unreadChatsCount}</Badge>
            )}
          </NativeTabs.Trigger>
        </NativeTabs>
      </ThemeProvider>
      <ActivationGate />
    </View>
    </TapTouchCapture>
  );
}
