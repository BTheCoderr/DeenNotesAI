import { usePathname } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { FALLBACK_MOBILE_RECITER_ID } from "../../api/quran";
import type { RecitationResourceDto } from "../../api/types";
import type { QuranPlaybackCtx } from "../../context/QuranPlaybackContext";
import { IconButton, PlayButton } from "../../design-system/Button";
import { Icon } from "../../design-system/Icon";
import { Sheet } from "../../design-system/Sheet";
import { Text } from "../../design-system/Text";
import { mobileTabFloatingBottomOffset } from "../../lib/layout/tab-bar";
import {
  formatPlaybackRate,
  QURAN_PLAYBACK_RATES,
  repeatModeLabel,
  sleepTimerLabel,
} from "../../lib/quran/quran-playback-policy";
import { readRecitersSnapshot } from "../../lib/reciters-snapshot-storage";
import { useTheme } from "../../theme/ThemeProvider";

function formatMs(ms: number): string {
  const total = Math.max(0, Math.round(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

/**
 * Docked Mihrab mini-player — uses live CDN verse audio via QuranPlaybackContext (not prototype timers).
 */
export function QuranMiniPlayerBar(v: QuranPlaybackCtx) {
  const insets = useSafeAreaInsets();
  const { c, gutter } = useTheme();
  const pathname = usePathname();
  const inReader = /^\/quran\/\d+/.test(pathname);
  const [reciters, setReciters] = useState<RecitationResourceDto[]>([]);

  const {
    current,
    playing,
    busy,
    pause,
    resume,
    stop,
    nextVerse,
    prevVerse,
    hasActiveMiniStrip,
    playbackError,
    retryPlayback,
    playbackRate,
    repeatMode,
    cycleSpeed,
    cycleRepeat,
    setPlaybackRate,
    positionMs,
    durationMs,
    seekToMs,
    playerExpanded,
    setPlayerExpanded,
    sleepMinutes,
    cycleSleepTimer,
    switchReciter,
    reciterIdEffective,
  } = v;

  useEffect(() => {
    if (!playerExpanded) return;
    void readRecitersSnapshot().then((snap) => setReciters(snap?.items ?? []));
  }, [playerExpanded]);

  if (!current || !hasActiveMiniStrip) return null;

  const bottom = inReader ? insets.bottom + 8 : mobileTabFloatingBottomOffset(insets.bottom, 0);
  const title = current.chapterTitle?.trim() || `Surah ${current.surahId}`;
  const sub = [`Ayah ${current.ayah}`, current.reciterLabel].filter(Boolean).join(" · ");
  const progress = durationMs && durationMs > 0 ? Math.min(1, positionMs / durationMs) : 0;

  return (
    <>
      <View
        pointerEvents="box-none"
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          bottom: 0,
          paddingHorizontal: gutter,
          paddingBottom: bottom,
        }}
      >
        <View
          style={{
            borderTopWidth: 1,
            borderTopColor: c.line,
            backgroundColor: c.bg,
            paddingTop: 8,
            paddingBottom: 8,
            gap: 8,
            borderRadius: 12,
            shadowColor: "#000",
            shadowOpacity: 0.08,
            shadowRadius: 6,
            shadowOffset: { width: 0, height: -1 },
          }}
        >
          <View style={{ height: 3, backgroundColor: c.line, borderRadius: 2, overflow: "hidden" }}>
            <View style={{ width: `${Math.round(progress * 100)}%`, height: 3, backgroundColor: c.fill }} />
          </View>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
            <PlayButton
              playing={playing}
              disabled={busy}
              onPress={() => void (playing ? pause() : resume())}
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Open recitation player, ${title}, ayah ${current.ayah}`}
              onPress={() => setPlayerExpanded(true)}
              style={{ flex: 1, minWidth: 0, minHeight: 44, justifyContent: "center" }}
            >
              <Text numberOfLines={1} style={{ fontWeight: "600" }}>
                {title}
              </Text>
              <Text variant="small" numberOfLines={1}>
                {sub}
              </Text>
            </Pressable>
            {busy ? <ActivityIndicator color={c.emerald} /> : null}
            <IconButton icon="close" label="Stop recitation" onPress={() => void stop()} />
          </View>

          {playbackError ? (
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 4 }}>
              <Text variant="small" style={{ flex: 1, color: c.red }} accessibilityRole="alert">
                {playbackError}
              </Text>
              <Pressable
                accessibilityRole="button"
                onPress={() => void retryPlayback()}
                style={{ minHeight: 44, justifyContent: "center" }}
              >
                <Text tone="emerald" style={{ fontWeight: "700" }}>
                  Retry
                </Text>
              </Pressable>
            </View>
          ) : null}

          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
            <View style={{ flexDirection: "row", alignItems: "center" }}>
              <IconButton
                icon="back"
                label="Previous ayah"
                onPress={() => void prevVerse()}
                iconSize={20}
              />
              <IconButton
                icon="next"
                label="Next ayah"
                onPress={() => void nextVerse()}
                iconSize={20}
              />
            </View>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Playback speed ${formatPlaybackRate(playbackRate)}`}
                onPress={() => cycleSpeed()}
                style={{ minHeight: 44, minWidth: 52, alignItems: "center", justifyContent: "center" }}
              >
                <Text variant="action" tone="emerald">
                  {formatPlaybackRate(playbackRate)}
                </Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={repeatModeLabel(repeatMode)}
                onPress={() => cycleRepeat()}
                style={{ minHeight: 44, minWidth: 44, alignItems: "center", justifyContent: "center" }}
              >
                <Icon
                  name={repeatMode === "off" ? "circle" : "flag"}
                  size={22}
                  color={repeatMode === "off" ? c.muted : c.emerald}
                />
              </Pressable>
            </View>
          </View>
        </View>
      </View>

      <Sheet open={playerExpanded} title="Recitation" onClose={() => setPlayerExpanded(false)}>
        <View style={{ gap: 14, paddingBottom: 12 }}>
          <Text variant="subheading">{title}</Text>
          <Text variant="secondary">{sub}</Text>
          <Pressable
            accessibilityRole="adjustable"
            accessibilityLabel="Seek recitation"
            onPress={(event) => {
              if (!durationMs) return;
              const x = event.nativeEvent.locationX;
              void seekToMs(Math.round((x / 280) * durationMs));
            }}
            style={{ height: 28, justifyContent: "center" }}
          >
            <View style={{ height: 4, backgroundColor: c.line, borderRadius: 2 }}>
              <View style={{ width: `${Math.round(progress * 100)}%`, height: 4, backgroundColor: c.fill }} />
            </View>
          </Pressable>
          <Text variant="small">{formatMs(positionMs)} / {durationMs ? formatMs(durationMs) : "—"}</Text>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 18 }}>
            <IconButton icon="back" label="Previous ayah" onPress={() => void prevVerse()} />
            <PlayButton large playing={playing} disabled={busy} onPress={() => void (playing ? pause() : resume())} />
            <IconButton icon="next" label="Next ayah" onPress={() => void nextVerse()} />
          </View>
          <Text variant="rowTitle">Playback speed</Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {QURAN_PLAYBACK_RATES.map((rate) => (
              <Pressable
                key={rate}
                accessibilityRole="button"
                accessibilityState={{ selected: playbackRate === rate }}
                onPress={() => void setPlaybackRate(rate)}
                style={{ minHeight: 44, paddingHorizontal: 12, justifyContent: "center" }}
              >
                <Text tone={playbackRate === rate ? "emerald" : "ink"}>{formatPlaybackRate(rate)}</Text>
              </Pressable>
            ))}
          </View>
          <Pressable accessibilityRole="button" onPress={() => cycleRepeat()} style={{ minHeight: 44, justifyContent: "center" }}>
            <Text tone="emerald">{repeatModeLabel(repeatMode)}</Text>
          </Pressable>
          <Pressable accessibilityRole="button" onPress={() => cycleSleepTimer()} style={{ minHeight: 44, justifyContent: "center" }}>
            <Text tone="emerald">{sleepTimerLabel(sleepMinutes)}</Text>
          </Pressable>
          <Text variant="rowTitle">Reciter</Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => void switchReciter(FALLBACK_MOBILE_RECITER_ID)}
            style={{ minHeight: 44, justifyContent: "center" }}
          >
            <Text tone={reciterIdEffective === FALLBACK_MOBILE_RECITER_ID ? "emerald" : "ink"}>Default reciter</Text>
          </Pressable>
          {reciters.slice(0, 12).map((row) => {
            const id = String(row.id);
            return (
              <Pressable
                key={id}
                accessibilityRole="button"
                onPress={() => void switchReciter(id)}
                style={{ minHeight: 44, justifyContent: "center" }}
              >
                <Text tone={reciterIdEffective === id ? "emerald" : "ink"}>
                  {row.reciterName ?? row.translatedName ?? `Reciter ${id}`}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </Sheet>
    </>
  );
}
