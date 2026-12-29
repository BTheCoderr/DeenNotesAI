import { usePathname, useRouter } from "expo-router";
import { ActivityIndicator, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import type { QuranPlaybackCtx } from "../../context/QuranPlaybackContext";
import { Button, IconButton, PlayButton } from "../../design-system/Button";
import { Segmented } from "../../design-system/Fields";
import { Scrubber } from "../../design-system/Khutbah";
import { Row } from "../../design-system/Row";
import { Sheet } from "../../design-system/Sheet";
import { ErrorNote } from "../../design-system/Status";
import { Text } from "../../design-system/Text";
import { aboveTabBar } from "../../lib/layout/tab-bar";
import { formatPlaybackRate, sleepTimerLabel, type QuranRepeatMode } from "../../lib/quran/quran-playback-policy";
import { ayahReference } from "../../lib/quran/surah-names";
import { useTheme } from "../../theme/ThemeProvider";

const TABS = new Set(["/", "/quran", "/prayer", "/reflect"]);
const REPEAT: { id: QuranRepeatMode; label: string }[] = [
  { id: "off", label: "Off" },
  { id: "ayah", label: "Ayah" },
  { id: "surah", label: "Surah" },
];

/** One quiet row in the reader and above the tab bar. Everything else is in the sheet it opens. */
export function QuranMiniPlayerBar(v: QuranPlaybackCtx) {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { c, gutter } = useTheme();
  const pathname = usePathname();
  const inReader = /^\/quran\/\d+/.test(pathname);
  const { current, playing, busy, playbackError } = v;

  // Writing, recording and settings pages have their own controls at the bottom.
  if (!current || !v.hasActiveMiniStrip || (!inReader && !TABS.has(pathname))) return null;

  const title = ayahReference(current.surahId, current.ayah);
  const reciter = current.reciterLabel ?? "Recitation";
  const toggle = () => void (playing ? v.pause() : v.resume());

  return (
    <>
      <View style={{ position: "absolute", left: 0, right: 0, bottom: inReader ? 0 : aboveTabBar(insets.bottom), paddingHorizontal: gutter, paddingTop: 8, paddingBottom: inReader ? 8 + insets.bottom : 8, backgroundColor: c.bg, borderTopWidth: 1, borderTopColor: c.line }}>
        {playbackError ? <Text variant="small" accessibilityRole="alert" style={{ color: c.red, marginBottom: 8 }}>{playbackError}</Text> : null}
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <PlayButton playing={playing} disabled={busy} onPress={toggle} />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${title}, ${reciter}`}
            accessibilityHint="Opens repeat, sleep timer and reciter"
            onPress={() => v.setPlayerExpanded(true)}
            style={{ flex: 1, minWidth: 0, minHeight: 48, justifyContent: "center" }}
          >
            <Text variant="rowTitle" numberOfLines={1}>{title}</Text>
            <Text variant="rowSub" numberOfLines={1}>{reciter}</Text>
          </Pressable>
          {busy ? <ActivityIndicator color={c.emerald} accessibilityLabel="Loading" /> : playbackError ? (
            <Button kind="text" label="Try again" onPress={() => void v.retryPlayback()} />
          ) : (
            <Pressable accessibilityRole="button" accessibilityLabel={`Speed ${formatPlaybackRate(v.playbackRate)}`} onPress={v.cycleSpeed} style={{ minHeight: 44, minWidth: 44, alignItems: "center", justifyContent: "center" }}>
              <Text variant="action" tone="emerald">{formatPlaybackRate(v.playbackRate)}</Text>
            </Pressable>
          )}
          <IconButton icon="close" label="Stop recitation" onPress={() => void v.stop()} />
        </View>
      </View>

      <Sheet open={v.playerExpanded} title={title} onClose={() => v.setPlayerExpanded(false)}>
        <Scrubber label="Place in this ayah" position={v.positionMs} duration={v.durationMs ?? 0} onSeek={(ms) => void v.seekToMs(ms)} />
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 28, marginVertical: 14 }}>
          <IconButton icon="back" label="Previous ayah" disabled={current.ayah <= 1} onPress={() => void v.prevVerse()} />
          <PlayButton large playing={playing} disabled={busy} onPress={toggle} />
          <IconButton icon="next" label="Next ayah" disabled={current.ayah >= current.verseCount} onPress={() => void v.nextVerse()} />
        </View>
        {playbackError ? <ErrorNote>{playbackError}</ErrorNote> : null}
        <Text variant="rowTitle" style={{ marginTop: 8, marginBottom: 8 }}>Repeat</Text>
        <Segmented label="Repeat" options={REPEAT} value={v.repeatMode} onChange={(mode) => void v.setRepeatMode(mode)} />
        <View style={{ marginTop: 14 }}>
          <Row first title={sleepTimerLabel(v.sleepMinutes)} trailing={null} onPress={v.cycleSleepTimer} />
          <Row
            title="Reciter"
            sub={reciter}
            onPress={() => {
              v.setPlayerExpanded(false);
              router.push("/settings/recitation");
            }}
          />
        </View>
      </Sheet>
    </>
  );
}
