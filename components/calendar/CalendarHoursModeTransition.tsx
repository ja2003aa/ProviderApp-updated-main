import React, { useEffect, useRef } from 'react';
import { View, StyleSheet } from 'react-native';
import {
  NavigationContainer,
  NavigationIndependentTree,
  createNavigationContainerRef,
} from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';

type CalendarHoursModeParamList = {
  schedule: undefined;
  hours: undefined;
};

const Stack = createNativeStackNavigator<CalendarHoursModeParamList>();
const navigationRef = createNavigationContainerRef<CalendarHoursModeParamList>();

const stackScreenOptions = {
  headerShown: false,
  animation: 'slide_from_right' as const,
  contentStyle: { backgroundColor: '#f2f2f7' },
  gestureEnabled: true,
  fullScreenGestureEnabled: true,
};

type Props = {
  mode: 'schedule' | 'hours';
  onModeChange: (mode: 'schedule' | 'hours') => void;
  schedule: React.ReactNode;
  hours: React.ReactNode;
};

function ScheduleScreen({ children }: { children: React.ReactNode }) {
  return <View style={styles.screen}>{children}</View>;
}

function HoursScreen({ children }: { children: React.ReactNode }) {
  return <View style={styles.screen}>{children}</View>;
}

function getActiveRouteName(state: ReturnType<NonNullable<typeof navigationRef>['getState']>) {
  if (!state) return 'schedule';
  const route = state.routes[state.index];
  return route?.name ?? 'schedule';
}

export function CalendarHoursModeTransition({ mode, onModeChange, schedule, hours }: Props) {
  const readyRef = useRef(false);
  const modeRef = useRef(mode);
  modeRef.current = mode;

  useEffect(() => {
    if (!navigationRef.isReady()) return;

    if (!readyRef.current) {
      readyRef.current = true;
      if (mode === 'hours') {
        navigationRef.navigate('hours');
      }
      return;
    }

    const current = getActiveRouteName(navigationRef.getState());
    if (mode === 'hours' && current !== 'hours') {
      navigationRef.navigate('hours');
      return;
    }
    if (mode === 'schedule' && current !== 'schedule' && navigationRef.canGoBack()) {
      navigationRef.goBack();
    }
  }, [mode]);

  return (
    <NavigationIndependentTree>
      <NavigationContainer
        ref={navigationRef}
        onStateChange={(state) => {
          if (!readyRef.current || !state) return;
          const current = getActiveRouteName(state);
          if (current === 'schedule' && modeRef.current === 'hours') {
            onModeChange('schedule');
          }
        }}
      >
        <Stack.Navigator screenOptions={stackScreenOptions} initialRouteName="schedule">
          <Stack.Screen name="schedule">
            {() => <ScheduleScreen>{schedule}</ScheduleScreen>}
          </Stack.Screen>
          <Stack.Screen name="hours">
            {() => <HoursScreen>{hours}</HoursScreen>}
          </Stack.Screen>
        </Stack.Navigator>
      </NavigationContainer>
    </NavigationIndependentTree>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
});
