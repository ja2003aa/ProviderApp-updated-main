import { Stack } from 'expo-router';

export default function SupportInboxLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="compose" />
      <Stack.Screen name="[conversationId]" />
    </Stack>
  );
}
