import { Stack } from "expo-router";
import { useState } from "react";
import { View } from "react-native";

import { ToastHost } from "../../src/components/ToastHost";
import { WidthTheme } from "../../src/theme/ThemeProvider";

/** Settings is a sheet over the page you were on. Its pages slide inside the sheet. */
export default function SettingsLayout() {
  // On iPad the sheet is narrower than the window, so its pages follow the sheet.
  const [width, setWidth] = useState<number | null>(null);
  return (
    <View style={{ flex: 1 }} onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
      <WidthTheme width={width}>
        <Stack screenOptions={{ headerShown: false }} />
        <ToastHost />
      </WidthTheme>
    </View>
  );
}
