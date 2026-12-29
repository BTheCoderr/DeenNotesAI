import { useQuery } from "@tanstack/react-query";
import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { Alert } from "react-native";

import { FALLBACK_MOBILE_RECITER_ID, fetchRecitations } from "../../src/api/quran";
import type { RecitationResourceDto } from "../../src/api/types";
import { useQuranPlayback } from "../../src/context/QuranPlaybackContext";
import { Row, Section } from "../../src/design-system/Row";
import { Skeleton } from "../../src/design-system/Status";
import { Text } from "../../src/design-system/Text";
import { readMobileQuranPrefs, writeMobileQuranPrefs } from "../../src/lib/mobile-quran-prefs";
import { clearSavedRecitation, savedRecitation, type SavedRecitation } from "../../src/lib/quran/audio-cache";
import { readRecitersSnapshot, writeRecitersSnapshot } from "../../src/lib/reciters-snapshot-storage";
import { showToast } from "../../src/lib/toast";
import { SettingsPage } from "../../src/screens/mihrab/SettingsPage";

function savedLine(saved: SavedRecitation | null): string {
  if (!saved) return " ";
  if (!saved.ayahs) return "None saved";
  const mb = Math.max(1, Math.round(saved.bytes / 1_048_576));
  return `${saved.surahs} ${saved.surahs === 1 ? "surah" : "surahs"}, about ${mb} MB on this phone`;
}

export default function RecitationSettingsScreen() {
  const playback = useQuranPlayback();
  const [reciterId, setReciterId] = useState(FALLBACK_MOBILE_RECITER_ID);
  const [wifiOnly, setWifiOnly] = useState(false);
  const [offline, setOffline] = useState<RecitationResourceDto[]>([]);
  const [saved, setSaved] = useState<SavedRecitation | null>(null);
  const query = useQuery({ queryKey: ["mobile", "quran", "recitations"], queryFn: fetchRecitations, staleTime: 86_400_000 });

  useFocusEffect(
    useCallback(() => {
      let alive = true;
      void Promise.all([readMobileQuranPrefs(), readRecitersSnapshot(), savedRecitation()]).then(([prefs, snapshot, onPhone]) => {
        if (!alive) return;
        setReciterId(prefs.reciterId?.trim() || FALLBACK_MOBILE_RECITER_ID);
        setWifiOnly(Boolean(prefs.audioWifiOnly));
        if (snapshot?.items.length) setOffline(snapshot.items);
        setSaved(onPhone);
      });
      return () => {
        alive = false;
      };
    }, []),
  );

  useEffect(() => {
    if (query.data?.length) void writeRecitersSnapshot(query.data);
  }, [query.data]);

  const reciters = query.data?.length ? query.data : offline;

  function confirmClear() {
    if (!saved?.ayahs) return;
    Alert.alert("Remove saved recitation?", "The text stays. You can save the recitation again at any time.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Remove",
        style: "destructive",
        onPress: () =>
          void playback
            .stop()
            .then(clearSavedRecitation)
            .then(async () => {
              setSaved(await savedRecitation());
              showToast("Saved recitation removed");
            })
            .catch(() => showToast("Some recitation was not removed. Please try again.")),
      },
    ]);
  }

  return (
    <SettingsPage title="Recitation">
      <Section title="Reciter" top={4}>
        {reciters.length ? (
          reciters.map((row, index) => {
            const id = String(row.id);
            return (
              <Row
                key={id}
                first={index === 0}
                kind="choice"
                title={row.reciterName ?? row.translatedName ?? "Reciter"}
                sub={row.style || undefined}
                selected={id === reciterId}
                onPress={() => {
                  setReciterId(id);
                  void playback.switchReciter(id);
                }}
              />
            );
          })
        ) : query.isError ? (
          <Text variant="secondary">The list needs a connection. Your last choice is still in use.</Text>
        ) : (
          <Skeleton height={240} />
        )}
      </Section>
      <Section title="Downloads" top={24}>
        <Row first kind="switch" title="Only on Wi-Fi" sub="Saves your mobile data" value={wifiOnly} onPress={() => { setWifiOnly(!wifiOnly); void writeMobileQuranPrefs({ audioWifiOnly: !wifiOnly }); }} />
        <Row title="Remove saved recitation" sub={savedLine(saved)} trailing={null} onPress={confirmClear} />
      </Section>
    </SettingsPage>
  );
}
