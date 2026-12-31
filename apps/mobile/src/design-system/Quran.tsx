import { memo } from "react";
import { Pressable, View } from "react-native";
import Animated, { Easing, FadeInUp } from "react-native-reanimated";
import Svg, { Path } from "react-native-svg";
import { arabicSize, translationSize, type ShareFact } from "../lib/share/share-text";
import { useTheme } from "../theme/ThemeProvider";
import { duration, ease, fixed, radius, size } from "../theme/tokens";
import { IconButton, PlayButton } from "./Button";
import { Icon, type IconName } from "./Icon";
import { GhostMark, Mark } from "./Mark";
import { ArabicText, Text, TranslationText } from "./Text";

/** Everything a verse needs in order to be shown. Text and source always travel together. */
export type AyahContent = {
  /** For example "94:5". */ verseKey: string;
  arabic: string;
  translation: string;
  /** Name of the translation. Required: a verse without a source is not shown. */ source: string;
  transliteration?: string;
};
export type AyahAction = "reflect" | "tafsir" | "bookmark" | "listen" | "share";

type AyahBlockProps = {
  ayah: AyahContent;
  selected: boolean;
  /** True while this ayah’s recitation is the active track (even when paused). */
  active?: boolean;
  playing: boolean;
  bookmarked: boolean;
  hasNote: boolean;
  /** Play the ribbon's fall once, on return from saving a note. */ animateRibbon?: boolean;
  showTransliteration?: boolean;
  /** Immersive “calm Arabic” hides translation until toggled. */
  showTranslation?: boolean;
  onToggle: (verseKey: string) => void;
  onAction: (verseKey: string, action: AyahAction) => void;
  onOpenNote: (verseKey: string) => void;
};

/** One ayah in the reader. Memoised because a surah can hold 286 of them. */
export const AyahBlock = memo(function AyahBlock(props: AyahBlockProps) {
  const {
    ayah,
    selected,
    active,
    playing,
    bookmarked,
    hasNote,
    animateRibbon,
    showTransliteration,
    showTranslation = true,
    onToggle,
    onAction,
    onOpenNote,
  } = props;
  const { c, k, rowGutter: gutter, still } = useTheme();
  const actions: { id: AyahAction; icon: IconName; label: string }[] = [
    { id: "reflect", icon: "pen", label: "Reflect" },
    { id: "tafsir", icon: "scroll", label: "Tafsir" },
    { id: "bookmark", icon: "mark", label: bookmarked ? "Marked" : "Bookmark" },
    { id: "listen", icon: playing ? "pause" : "play", label: playing ? "Pause" : "Listen" },
    { id: "share", icon: "share", label: "Share" },
  ];
  return (
    <View style={{ paddingTop: 18, paddingBottom: 16, paddingHorizontal: gutter, borderTopWidth: 1, borderTopColor: c.line, backgroundColor: c.bg, borderLeftWidth: active || playing ? 3 : 0, borderLeftColor: c.emerald }}>
      {hasNote ? (
        <View style={{ position: "absolute", right: gutter + 38, top: 0, width: 44, height: 52, overflow: "hidden" }}>
          <Pressable accessibilityRole="button" accessibilityLabel={`Open your note on ayah ${ayah.verseKey}`} onPress={() => onOpenNote(ayah.verseKey)} style={{ flex: 1, alignItems: "center" }}>
            <Animated.View entering={animateRibbon && !still ? FadeInUp.duration(duration.ribbon).easing(Easing.bezier(...ease)).withInitialValues({ opacity: 1, transform: [{ translateY: -34 }] }) : undefined}>
              <Svg width={22} height={44} viewBox="0 0 22 44"><Path d="M1 0h20v42l-10-9-10 9z" fill={c.gold} /></Svg>
            </Animated.View>
          </Pressable>
        </View>
      ) : null}
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", minHeight: size.touch, marginTop: -8, marginRight: -10 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <Text variant="secondary" tone="goldText" style={{ fontWeight: "500" }}>{ayah.verseKey}</Text>
          {bookmarked ? <Icon name="mark" size={17} color={c.goldText} /> : null}
        </View>
        <IconButton icon="more" label={`Actions for ayah ${ayah.verseKey}`} expanded={selected} onPress={() => onToggle(ayah.verseKey)} />
      </View>
      <Pressable onPress={() => onToggle(ayah.verseKey)} accessible={false}>
        <ArabicText>{ayah.arabic}</ArabicText>
        {showTransliteration && ayah.transliteration ? <Text style={{ fontStyle: "italic", color: c.muted, fontSize: 16 * k, lineHeight: 23 * k, marginVertical: 4 }}>{ayah.transliteration}</Text> : null}
        {showTranslation && ayah.translation ? (
          <TranslationText style={{ marginTop: 6 }}>{ayah.translation}</TranslationText>
        ) : null}
      </Pressable>
      {selected ? (
        <View style={{ flexDirection: "row", justifyContent: "space-between", marginTop: 12, marginHorizontal: -8 }}>
          {actions.map((action) => (
            <Pressable key={action.id} accessibilityRole="button" accessibilityLabel={`${action.label}, ayah ${ayah.verseKey}`} onPress={() => onAction(ayah.verseKey, action.id)}
              style={({ pressed }) => ({ minWidth: 58, minHeight: 54, borderRadius: radius.row, alignItems: "center", justifyContent: "center", gap: 4, opacity: pressed ? 0.6 : 1 })}>
              <Icon name={action.icon} size={22} color={c.emerald} />
              <Text variant="action" tone="emerald" maxFontSizeMultiplier={1.2}>{action.label}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );
});

/** The verse at the head of the reflection, tafsir and note screens. */
export function AyahQuote({ ayah, large }: { ayah: AyahContent; large?: boolean }) {
  return (
    <View style={{ alignItems: "center", paddingBottom: 14 }}>
      <ArabicText center scaled={!!large} size={large ? 34 : 25} leading={large ? 2.25 : 2.1}>{ayah.arabic}</ArabicText>
      <TranslationText center size={large ? 20 : 17} style={{ marginTop: 4 }}>{ayah.translation}</TranslationText>
      <Text variant="small" center style={{ marginTop: 4 }}>{ayah.source}</Text>
    </View>
  );
}

/** Rendered on screen, then captured for sharing. Never carries the person's own note. */
type ShareCardProps = {
  ayah?: { key: string; arabic: string; translation: string; source: string };
  reference?: string;
  fact?: ShareFact;
  /** The person's own writing, always set apart from the Quran and named as theirs. */
  words?: string;
  wordsLabel?: string;
};

/** The picture is the same for everyone, whatever the reading size on this phone. */
const cardWords = (size: number) => ({ color: fixed.cardInk, fontSize: size, lineHeight: Math.round(size * 1.45) });

/** Grows with what is on it, so nothing is ever cut off. */
export function ShareCard({ ayah, reference, fact, words, wordsLabel }: ShareCardProps) {
  return (
    <View style={{ backgroundColor: fixed.cardBg, borderRadius: radius.card, paddingVertical: 26, paddingHorizontal: 22, overflow: "hidden", alignItems: "center" }}>
      <View style={{ position: "absolute", right: -70, top: -60 }}><GhostMark width={280} opacity={0.08} /></View>
      {ayah ? (
        <>
          <ArabicText center scaled={false} size={arabicSize(ayah.arabic)} maxFontSizeMultiplier={1} style={{ color: fixed.cardInk }}>{ayah.arabic}</ArabicText>
          <TranslationText center maxFontSizeMultiplier={1} style={cardWords(translationSize(ayah.translation))}>{ayah.translation}</TranslationText>
          <Text variant="small" center maxFontSizeMultiplier={1} style={{ color: fixed.cardMuted, marginTop: 12, marginBottom: 20 }}>{`${reference ?? ayah.key}, ${ayah.source}`}</Text>
        </>
      ) : null}
      {fact ? (
        <>
          <Text variant="heading" center maxFontSizeMultiplier={1} style={{ color: fixed.cardInk }}>{fact.title}</Text>
          <Text variant="small" center maxFontSizeMultiplier={1} style={{ color: fixed.cardMuted, marginTop: 10, marginBottom: 20 }}>{fact.note}</Text>
        </>
      ) : null}
      {words ? (
        <View style={{ alignSelf: "stretch", marginBottom: 20, ...(ayah || fact ? { borderTopWidth: 1, borderTopColor: fixed.launchGold, paddingTop: 16 } : {}) }}>
          <Text variant="small" center maxFontSizeMultiplier={1} style={{ color: fixed.launchGold, marginBottom: 6 }}>{wordsLabel}</Text>
          <TranslationText center maxFontSizeMultiplier={1} style={/[\u0600-\u06ff]/.test(words) ? { ...cardWords(19), lineHeight: 38 } : cardWords(19)}>{words}</TranslationText>
        </View>
      ) : null}
      <View style={{ flexDirection: "row", alignItems: "center", gap: 9 }}>
        <Mark height={28} page={fixed.cardInk} />
        <Text variant="subheading" maxFontSizeMultiplier={1} style={{ color: fixed.cardInk }}>DeenNotes</Text>
      </View>
    </View>
  );
}

/** Docked at the bottom of the reader. In the app it stays wired to QuranPlaybackContext. */
export function MiniPlayer({ title, sub, playing, busy, onToggle, onStop, bottom }: { title: string; sub: string; playing: boolean; busy?: boolean; onToggle: () => void; onStop: () => void; bottom: number }) {
  const { c } = useTheme();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingTop: 8, paddingBottom: 8 + bottom, paddingHorizontal: 16, borderTopWidth: 1, borderTopColor: c.line, backgroundColor: c.bg }}>
      <PlayButton playing={playing} disabled={busy} onPress={onToggle} />
      <View style={{ flex: 1 }}>
        <Text numberOfLines={1} style={{ fontWeight: "600" }}>{title}</Text>
        <Text variant="small" numberOfLines={1}>{sub}</Text>
      </View>
      <IconButton icon="close" label="Stop recitation" onPress={onStop} />
    </View>
  );
}
