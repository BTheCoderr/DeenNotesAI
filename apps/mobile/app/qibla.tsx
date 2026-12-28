import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { QiblaDial } from "../src/design-system/Prayer";
import { Button } from "../src/design-system/Button";
import { Icon } from "../src/design-system/Icon";
import { ErrorNote, Skeleton, StateMessage } from "../src/design-system/Status";
import { Text } from "../src/design-system/Text";
import { SceneTheme, useTheme } from "../src/theme/ThemeProvider";
import { ScreenErrorBoundary } from "../src/components/ScreenErrorBoundary";
import { useDeviceHeading } from "../src/hooks/useDeviceHeading";
import { readMobilePrayerLocationPrefs } from "../src/lib/mobile-prayer-prefs";
import { refreshStoredDeviceLocation } from "../src/lib/prayer-location";
import { bearingToKaaba, formatBearing } from "../src/lib/qibla";
import { setActivityFlag } from "../src/lib/purchases/activity-flags";

type Coords = {
  latitude: number;
  longitude: number;
  label: string;
  approximate: boolean;
};

export default function QiblaScreen() {
  return (
    <ScreenErrorBoundary scope="qibla">
      <QiblaScreenInner />
    </ScreenErrorBoundary>
  );
}

function QiblaScreenInner() {
  const router = useRouter();
  const { c, gutter } = useTheme();
  const { heading, available, error: sensorError, disclosure, usesTrueNorth } = useDeviceHeading(true);
  const [coords, setCoords] = useState<Coords | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  useEffect(() => {
    setActivityFlag("prayerOrQibla", true);
    return () => setActivityFlag("prayerOrQibla", false);
  }, []);

  const loadCoords = useCallback(async () => {
    setRefreshing(true);
    try {
      let prefs = await readMobilePrayerLocationPrefs();
      if (
        prefs?.latitude != null &&
        prefs.longitude != null &&
        Number.isFinite(prefs.latitude) &&
        Number.isFinite(prefs.longitude)
      ) {
        setCoords({
          latitude: prefs.latitude,
          longitude: prefs.longitude,
          label: `${prefs.city}, ${prefs.country}`,
          approximate: prefs.locationMode !== "device",
        });
        return;
      }
      const refreshed = await refreshStoredDeviceLocation();
      prefs = refreshed.prefs;
      if (
        prefs.latitude != null &&
        prefs.longitude != null &&
        Number.isFinite(prefs.latitude) &&
        Number.isFinite(prefs.longitude)
      ) {
        setCoords({
          latitude: prefs.latitude,
          longitude: prefs.longitude,
          label: `${prefs.city}, ${prefs.country}`,
          approximate: refreshed.permission !== "granted",
        });
        return;
      }
      setCoords(null);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      setLoading(true);
      void loadCoords();
    }, [loadCoords]),
  );

  const qiblaBearing = useMemo(() => {
    if (!coords) return null;
    return bearingToKaaba(coords.latitude, coords.longitude);
  }, [coords]);

  const aligned =
    heading != null &&
    qiblaBearing != null &&
    (() => {
      const diff = Math.abs(((heading - qiblaBearing + 540) % 360) - 180);
      return diff <= 8;
    })();

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }} edges={["bottom", "left", "right"]}>
      <ScrollView
        contentContainerStyle={{ paddingHorizontal: gutter, paddingBottom: 40, gap: 18 }}
        showsVerticalScrollIndicator={false}
      >
        <Text variant="secondary">
          Hold your phone flat and turn slowly until the mark points up — that is the direction of the Kaaba from where
          you are.
        </Text>

        {loading ? (
          <View accessibilityRole="progressbar" style={{ alignItems: "center", paddingVertical: 40, gap: 12 }}>
            <Skeleton height={280} width={280} />
            <Text variant="secondary">Finding your location…</Text>
          </View>
        ) : !coords ? (
          <StateMessage
            title="Which city are you in?"
            body="No direction is shown until we know. Set a city on Prayer or allow location."
            action="Open Prayer location"
            onAction={() => router.push("/(tabs)/prayer")}
          />
        ) : (
          <>
            <Text variant="title" center accessibilityRole="header">
              {aligned ? "Facing Qibla" : "Turn toward Qibla"}
            </Text>
            {qiblaBearing != null && heading != null ? (
              <Text variant="secondary" center>
                {Math.round(qiblaBearing)}° from true north · heading {formatBearing(heading)}
              </Text>
            ) : null}

            <SceneTheme scene={aligned ? "facing" : null}>
              <View style={{ alignItems: "center", gap: 12 }}>
                {heading != null && qiblaBearing != null ? (
                  <QiblaDial heading={heading} bearing={qiblaBearing} aligned={aligned} />
                ) : (
                  <Icon name="compass" size={48} color={c.muted} />
                )}
                {aligned ? (
                  <Text variant="subheading" tone="emerald">
                    Facing Qibla
                  </Text>
                ) : null}
              </View>
            </SceneTheme>

            <View>
              {(
                [
                  ["Qibla bearing", qiblaBearing != null ? formatBearing(qiblaBearing) : "—"],
                  ["Device heading", heading != null ? formatBearing(heading) : "—"],
                  ["From", coords.label],
                ] as const
              ).map(([label, value], i) => (
                <View
                  key={label}
                  style={{
                    flexDirection: "row",
                    justifyContent: "space-between",
                    gap: 12,
                    paddingVertical: 12,
                    borderTopWidth: i ? 1 : 0,
                    borderTopColor: c.line,
                  }}
                >
                  <Text variant="secondary">{label}</Text>
                  <Text variant="rowTitle" style={{ flexShrink: 1, textAlign: "right" }} numberOfLines={2}>
                    {value}
                    {label === "From" && coords.approximate ? " (approx.)" : ""}
                  </Text>
                </View>
              ))}
              <Pressable
                accessibilityRole="button"
                onPress={() => router.push("/settings/location")}
                style={{ minHeight: 44, justifyContent: "center", marginTop: 4 }}
              >
                <Text tone="emerald" style={{ fontWeight: "600" }}>
                  Refine location in Settings
                </Text>
              </Pressable>
            </View>

            {disclosure ? <ErrorNote>{disclosure}</ErrorNote> : null}
            {usesTrueNorth && !disclosure ? (
              <Text variant="small" center>
                Heading uses true north from your iPhone compass.
              </Text>
            ) : null}
            {!available || sensorError ? (
              <ErrorNote>
                {sensorError ?? "Compass sensors need a physical iPhone — simulators cannot show live heading."}
              </ErrorNote>
            ) : null}

            <Button
              kind="quiet"
              label={refreshing ? "Refreshing…" : "Refresh location"}
              icon="pin"
              disabled={refreshing}
              onPress={() => void loadCoords()}
            />

            <Text variant="small">
              Magnetic interference from cases or metal can shift the needle. Step outside or move the phone in a
              figure-eight if readings drift.
            </Text>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}