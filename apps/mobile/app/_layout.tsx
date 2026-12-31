import { QueryClientProvider } from "@tanstack/react-query";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { Platform, View } from "react-native";
import { enableLayoutAnimations } from "react-native-reanimated";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { useFonts } from "expo-font";

import { JourneyEffects } from "../src/components/journeys/JourneyEffects";
import { MihrabLaunchGate } from "../src/components/MihrabLaunchGate";
import { ToastHost } from "../src/components/ToastHost";
import { OfflineNotice } from "../src/components/OfflineNotice";
import { MobileMonitoringBootstrap } from "../src/components/MobileMonitoringBootstrap";
import { PrayerEngineEffects } from "../src/components/PrayerEngineEffects";
import { ProductLifecycleAnalytics } from "../src/components/ProductLifecycleAnalytics";
import { WidgetSnapshotEffects } from "../src/components/WidgetSnapshotEffects";
import { SessionBootstrap } from "../src/components/SessionBootstrap";
import { NetworkStatusProvider } from "../src/context/NetworkStatusContext";
import { PremiumProvider } from "../src/context/PremiumContext";
import { QuranPlaybackProvider } from "../src/context/QuranPlaybackContext";
import { queryClient } from "../src/lib/queryClient";
import { useNotificationPresentationHandler } from "../src/lib/notifications/handler";
import {
  MobileAppearanceProvider,
  useMobileAppearance,
} from "../src/hooks/useMobileAppearance";
import { ReadingSizeProvider, useReadingSize } from "../src/hooks/useReadingSize";
import { ThemeProvider } from "../src/theme/ThemeProvider";

if (Platform.OS === "web") {
  enableLayoutAnimations(false);
}

function NotificationBootstrap() {
  useNotificationPresentationHandler();
  return null;
}

void SplashScreen.preventAutoHideAsync();

function RootLayoutInner() {
  const appearance = useMobileAppearance();
  const { readingSize } = useReadingSize();
  const [fontsLoaded, fontError] = useFonts({
    AmiriQuran: require("../assets/fonts/AmiriQuran-Regular.ttf"),
    "NewsreaderDisplay-Regular": require("../assets/fonts/NewsreaderDisplay-Regular.ttf"),
    "NewsreaderDisplay-Medium": require("../assets/fonts/NewsreaderDisplay-Medium.ttf"),
    "NewsreaderText-Regular": require("../assets/fonts/NewsreaderText-Regular.ttf"),
    "NewsreaderText-Medium": require("../assets/fonts/NewsreaderText-Medium.ttf"),
    "NewsreaderText-Italic": require("../assets/fonts/NewsreaderText-Italic.ttf"),
  });

  useEffect(() => {
    if (fontsLoaded || fontError) {
      void SplashScreen.hideAsync();
    }
  }, [fontsLoaded, fontError]);

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
    <ThemeProvider appearance={appearance} readingSize={readingSize}>
    <QueryClientProvider client={queryClient}>
      <PremiumProvider>
        <ProductLifecycleAnalytics />
        <NetworkStatusProvider>
        <NotificationBootstrap />
        <MobileMonitoringBootstrap />
        <PrayerEngineEffects />
        <WidgetSnapshotEffects />
        <SessionBootstrap />
        <StatusBar style={appearance === "dark" ? "light" : "dark"} />
          <View style={{ flex: 1 }}>
            <OfflineNotice />
            <QuranPlaybackProvider>
              <MihrabLaunchGate>
              <Stack screenOptions={{ headerShown: false }}>
                <Stack.Screen name="internal" options={{ headerShown: false }} />
                <Stack.Screen name="onboarding" />
                <Stack.Screen name="(tabs)" />
                <Stack.Screen
                  name="settings"
                  options={{
                    headerShown: false,
                    presentation: "modal",
                  }}
                />
                <Stack.Screen
                  name="new-sheet"
                  options={{
                    presentation: "transparentModal",
                    animation: "fade",
                    headerShown: false,
                    contentStyle: { backgroundColor: "transparent" },
                  }}
                />
                {/* Tapping the same event link again returns to the page that is already open. */}
                <Stack.Screen name="events/[slug]" dangerouslySingular />
                <Stack.Screen name="quran" options={{ headerShown: false }} />
                <Stack.Screen
                  name="plus"
                  options={{
                    headerShown: false,
                    presentation: "fullScreenModal",
                  }}
                />
              </Stack>
              <JourneyEffects />
              <ToastHost />
              </MihrabLaunchGate>
            </QuranPlaybackProvider>
          </View>
      </NetworkStatusProvider>
      </PremiumProvider>
    </QueryClientProvider>
    </ThemeProvider>
    </GestureHandlerRootView>
  );
}

export default function RootLayout() {
  return (
    <MobileAppearanceProvider>
      <ReadingSizeProvider>
        <RootLayoutInner />
      </ReadingSizeProvider>
    </MobileAppearanceProvider>
  );
}
