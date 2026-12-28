import AsyncStorage from "@react-native-async-storage/async-storage";
import { useRootNavigationState, useRouter, useSegments } from "expo-router";
import { useEffect, useState, type ReactNode } from "react";
import { StyleSheet, View } from "react-native";

import { LaunchMark } from "../design-system/Mark";
import { Text } from "../design-system/Text";
import { fixed } from "../theme/tokens";

const ONBOARDING_KEY = "deennotes.mobile.onboarding.v1";

/** Branded frame while onboarding flag is read — navigator stays mounted (required for web). */
export function MihrabLaunchGate({ children }: { children: ReactNode }) {
  const router = useRouter();
  const segments = useSegments();
  const navigationState = useRootNavigationState();
  const [bootstrapped, setBootstrapped] = useState(false);
  const root = segments[0];
  const skipGate = root === "onboarding" || root === "internal" || root === "login";
  const ready = Boolean(navigationState?.key) && (skipGate || bootstrapped);

  useEffect(() => {
    if (!navigationState?.key || skipGate) return;
    let alive = true;
    void AsyncStorage.getItem(ONBOARDING_KEY).then((done) => {
      if (!alive) return;
      if (done !== "1") router.replace("/onboarding");
      setBootstrapped(true);
    });
    return () => {
      alive = false;
    };
  }, [navigationState?.key, router, skipGate]);

  return (
    <View style={{ flex: 1 }}>
      {children}
      {!ready ? (
        <View
          style={[StyleSheet.absoluteFill, styles.overlay]}
          pointerEvents="auto"
          accessibilityElementsHidden={false}
        >
          <LaunchMark height={160} />
          <Text variant="wordmark" center style={{ color: fixed.launchInk, marginTop: 18 }}>
            DeenNotes
            <Text variant="wordmark" style={{ fontStyle: "italic", color: fixed.launchGold }}>
              AI
            </Text>
          </Text>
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
  },
});