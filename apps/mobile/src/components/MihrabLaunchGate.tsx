import AsyncStorage from "@react-native-async-storage/async-storage";
import { usePathname, useRootNavigationState, useRouter, useSegments } from "expo-router";
import { useEffect, useState, type ReactNode } from "react";
import { StyleSheet, View } from "react-native";

import { LaunchMark } from "../design-system/Mark";
import { Wordmark } from "../design-system/Wordmark";
import { keepPendingEvent } from "../lib/journeys/pending-link";
import { fixed } from "../theme/tokens";

const ONBOARDING_KEY = "deennotes.mobile.onboarding.v1";

/** Branded frame while onboarding flag is read — navigator stays mounted (required for web). */
export function MihrabLaunchGate({ children }: { children: ReactNode }) {
  const router = useRouter();
  const segments = useSegments();
  const pathname = usePathname();
  const navigationState = useRootNavigationState();
  const [bootstrapped, setBootstrapped] = useState(false);
  const root = segments[0];
  const skipGate = root === "onboarding" || root === "internal" || root === "login";
  const ready = Boolean(navigationState?.key) && (skipGate || bootstrapped);

  useEffect(() => {
    if (!navigationState?.key || skipGate) return;
    let alive = true;
    void AsyncStorage.getItem(ONBOARDING_KEY).then(async (done) => {
      if (!alive) return;
      if (done !== "1") {
        // An event link waits until setup is finished, then opens.
        await keepPendingEvent(pathname);
        if (!alive) return;
        router.dismissTo("/onboarding");
      }
      setBootstrapped(true);
    });
    return () => {
      alive = false;
    };
  }, [navigationState?.key, pathname, router, skipGate]);

  return (
    <View style={{ flex: 1 }}>
      {children}
      {!ready ? (
        <View
          style={[StyleSheet.absoluteFill, styles.overlay]}
          pointerEvents="auto"
          accessibilityElementsHidden={false}
        >
          <LaunchMark height={190} />
          <Wordmark />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    zIndex: 9999,
    backgroundColor: fixed.launchBg,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 28,
    gap: 34,
  },
});