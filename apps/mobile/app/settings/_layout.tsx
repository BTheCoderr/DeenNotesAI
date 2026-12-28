import { Stack } from "expo-router";

export default function SettingsLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
      }}
    >
      <Stack.Screen name="index" />
      <Stack.Screen name="appearance" />
      <Stack.Screen name="prayer" />
      <Stack.Screen name="location" />
      <Stack.Screen name="hijri" />
      <Stack.Screen name="quran" />
      <Stack.Screen name="offline" />
      <Stack.Screen name="recordings" />
      <Stack.Screen name="continuity-preferences" />
      <Stack.Screen name="learning-mode" />
      <Stack.Screen name="widget" />
      <Stack.Screen name="widget-preferences" />
      <Stack.Screen name="folders" />
      <Stack.Screen name="privacy" />
      <Stack.Screen name="terms" />
      <Stack.Screen name="about" />
      <Stack.Screen name="faq" />
      <Stack.Screen name="feedback" />
      <Stack.Screen name="invite" />
      <Stack.Screen name="beta-feedback" />
      <Stack.Screen name="account" />
      <Stack.Screen name="membership" />
      <Stack.Screen name="customize-today" />
      <Stack.Screen name="language" />
      <Stack.Screen name="accessibility" />
      <Stack.Screen name="notifications" />
      <Stack.Screen name="data" />
      <Stack.Screen name="ai-consent" />
    </Stack>
  );
}
