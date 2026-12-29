import { Stack } from "expo-router";
import { View } from "react-native";

import { ToastHost } from "../../src/components/ToastHost";

/** Settings is a sheet over the page you were on. Its pages slide inside the sheet. */
export default function SettingsLayout() {
  return (
    <View style={{ flex: 1 }}>
      <Stack screenOptions={{ headerShown: false }} />
      <ToastHost />
    </View>
  );
}
