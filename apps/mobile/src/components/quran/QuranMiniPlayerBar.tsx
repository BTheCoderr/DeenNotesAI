import { ActivityIndicator, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import type { QuranPlaybackCtx } from "../../context/QuranPlaybackContext";
import { IconButton, PlayButton } from "../../design-system/Button";
import { Icon } from "../../design-system/Icon";
import { Text } from "../../design-system/Text";
import { mobileTabFloatingBottomOffset } from "../../lib/layout/tab-bar";
import {
  formatPlaybackRate,
  repeatModeLabel,
} from "../../lib/quran/quran-playback-policy";
import { useTheme } from "../../theme/ThemeProvider";

/**
 * Docked Mihrab mini-player — uses live CDN verse audio via QuranPlaybackContext (not prototype timers).
 */
export function QuranMiniPlayerBar(v: QuranPlaybackCtx) {
  const insets = useSafeAreaInsets();
  const { c, gutter } = useTheme();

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
  } = v;

  if (!current || !hasActiveMiniStrip) return null;

  const bottom = mobileTabFloatingBottomOffset(insets.bottom, 0);
  const title = current.chapterTitle?.trim() || `Surah ${current.surahId}`;
  const sub = [
    `Ayah ${current.ayah}`,
    current.reciterLabel,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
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
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <PlayButton
            playing={playing}
            disabled={busy}
            onPress={() => void (playing ? pause() : resume())}
          />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text numberOfLines={1} style={{ fontWeight: "600" }}>
              {title}
            </Text>
            <Text variant="small" numberOfLines={1}>
              {sub}
            </Text>
          </View>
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
  );
}