import { Stack } from 'expo-router';
import { TapTouchCapture } from '../../components/DemoTapOverlay';

export default function ChatLayout() {
  return (
    <TapTouchCapture>
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: 'transparent' },
        animation: 'slide_from_right',
      }}
      />
    </TapTouchCapture>
  );
}
