import { useFocusEffect, useNavigation, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useCallback, useEffect, useState } from "react";
import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { CityPicker } from "../src/components/prayer/CityPicker";
import { ScreenErrorBoundary } from "../src/components/ScreenErrorBoundary";
import { HeaderBar } from "../src/design-system/Chrome";
import { QiblaDial } from "../src/design-system/Prayer";
import { ErrorNote, Skeleton } from "../src/design-system/Status";
import { Text } from "../src/design-system/Text";
import { useDeviceHeading } from "../src/hooks/useDeviceHeading";
import { safeBack } from "../src/lib/navigation/safe-back";
import { setActivityFlag } from "../src/lib/purchases/activity-flags";
import { bearingToKaaba, distanceToKaabaKm, qiblaTurn } from "../src/lib/qibla";
import { readQiblaPlace, type QiblaPlace, type QiblaPlaceResult } from "../src/lib/qibla-place";
import { haptic } from "../src/theme/haptics";
import { SceneTheme, useTheme } from "../src/theme/ThemeProvider";

export default function QiblaScreen() {
  return (
    <ScreenErrorBoundary scope="qibla">
      <Qibla />
    </ScreenErrorBoundary>
  );
}

function Qibla() {
  const [found, setFound] = useState<QiblaPlaceResult | undefined>(undefined);
  const { heading, disclosure, error } = useDeviceHeading(true);

  useEffect(() => {
    setActivityFlag("prayerOrQibla", true);
    return () => setActivityFlag("prayerOrQibla", false);
  }, []);

  const load = useCallback(() => {
    void readQiblaPlace()
      .then(setFound)
      .catch(() => setFound({ place: null, unresolved: null }));
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const place = found?.place;
  const bearing = place ? bearingToKaaba(place.latitude, place.longitude) : null;
  const turn = bearing != null && heading != null ? qiblaTurn(bearing, heading) : null;
  const facing = Boolean(turn?.facing);

  useEffect(() => {
    if (facing) haptic("success");
  }, [facing]);

  return (
    <SceneTheme scene={facing ? "facing" : null}>
      <QiblaPage place={place} unresolved={found && !found.place ? found.unresolved : null} bearing={bearing} heading={heading} title={turn?.label ?? null} facing={facing} problem={error ?? disclosure} onPlace={load} />
    </SceneTheme>
  );
}

function QiblaPage({ place, unresolved, bearing, heading, title, facing, problem, onPlace }: { place: QiblaPlace | null | undefined; unresolved: string | null; bearing: number | null; heading: number | null; title: string | null; facing: boolean; problem: string | null; onPlace: () => void }) {
  const router = useRouter();
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const { c, gutter } = useTheme();
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      {facing ? <StatusBar style="light" /> : null}
      <HeaderBar title="Qibla" onBack={() => safeBack(router, navigation, "/(tabs)/prayer")} />
      <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: gutter, paddingBottom: insets.bottom + 32 }}>
        {place === undefined ? (
          <View accessible accessibilityRole="progressbar" accessibilityLabel="Finding the direction" style={{ alignItems: "center", gap: 18, paddingTop: 14 }}>
            <Skeleton height={36} width="60%" />
            <Skeleton height={300} />
          </View>
        ) : !place || bearing == null ? (
          <>
            <Text variant="heading" accessibilityRole="header" style={{ paddingTop: 20 }}>
              Which city are you in?
            </Text>
            <Text variant="secondary" style={{ marginTop: 6, marginBottom: 16 }}>
              {unresolved ? `${unresolved} could not be placed on the map. Search for it, or use your location.` : "No direction is shown until we know."}
            </Text>
            <CityPicker onChosen={onPlace} />
          </>
        ) : (
          <View style={{ alignItems: "center" }}>
            <Text variant="title" center accessibilityLiveRegion="polite" style={{ paddingTop: 10 }}>
              {title ?? `${Math.round(bearing)}°`}
            </Text>
            <Text variant="secondary" center style={{ marginTop: 6 }}>
              {title ? `${Math.round(bearing)}° from true north` : "from true north, clockwise"}
            </Text>
            <QiblaDial heading={heading ?? 0} bearing={bearing} aligned={facing} />
            <Text variant="secondary" center style={{ marginTop: 12 }}>
              {distanceToKaabaKm(place.latitude, place.longitude).toLocaleString("en-US")} km to Makkah from {place.label}
            </Text>
            {heading == null ? (
              <View style={{ alignSelf: "stretch" }}>
                <ErrorNote>{problem ?? "The compass is not answering yet. The dial shows north at the top until it does."}</ErrorNote>
              </View>
            ) : (
              <Text variant="small" center style={{ marginTop: 14 }}>
                {problem ?? "Hold the phone flat. Uses true north. Move away from metal if the dial drifts."}
              </Text>
            )}
          </View>
        )}
      </ScrollView>
    </View>
  );
}
