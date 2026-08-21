import { Stack } from 'expo-router';
import { TapTouchCapture } from '../../../components/DemoTapOverlay';

export default function MoreLayout() {
  return (
    <TapTouchCapture>
    <Stack
      screenOptions={{
        headerShown: false,
        animation: 'slide_from_right',
        contentStyle: { backgroundColor: '#f2f2f7' },
      }}
      />
    </TapTouchCapture>
  );
}
