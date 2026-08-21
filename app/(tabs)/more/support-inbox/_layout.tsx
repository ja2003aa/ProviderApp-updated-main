import { Stack } from 'expo-router';
import { TapTouchCapture } from '../../../../components/DemoTapOverlay';

export default function SupportInboxLayout() {
  return (
    <TapTouchCapture>
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="compose" />
      <Stack.Screen name="[conversationId]" />
    </Stack>
    </TapTouchCapture>
  );
}
