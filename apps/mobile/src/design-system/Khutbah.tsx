import { useEffect, useRef, useState } from "react";
import { Pressable, TextInput, View, type LayoutChangeEvent } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, { useAnimatedStyle, withTiming } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { useTheme } from "../theme/ThemeProvider";
import { fixed, size } from "../theme/tokens";
import { IconButton, PlayButton } from "./Button";
import { Icon, type IconName } from "./Icon";
import { PressScale } from "./Pressable";
import { Text } from "./Text";

const bars = 36;
/**
 * `level` is 0 to 1, from the recorder's own metering. Each reading pushes in at the right.
 * It is a level history, never a decoration that moves when the microphone hears nothing.
 */
export function Waveform({ level, active }: { level: number; active: boolean }) {
  const [history, setHistory] = useState<number[]>(() => Array.from({ length: bars }, () => 0));
  const latest = useRef(level);
  useEffect(() => {
    latest.current = level;
  }, [level]);
  useEffect(() => {
    if (!active) return;
    const timer = setInterval(() => setHistory((now) => [...now.slice(1), Math.min(1, Math.max(0, latest.current))]), 200);
    return () => clearInterval(timer);
  }, [active]);
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 4, height: 92, marginVertical: 22 }}>
      {history.map((value, i) => <Bar key={i} height={active ? 8 + value * 74 : 6} />)}
    </View>
  );
}
function Bar({ height }: { height: number }) {
  const { c, still } = useTheme();
  const style = useAnimatedStyle(() => ({ height: withTiming(height, { duration: still ? 0 : 180 }) }), [height, still]);
  return <Animated.View style={[{ width: 4, borderRadius: 2, backgroundColor: c.gold }, style]} />;
}

/** `onPause` is optional on purpose: pass it only when the recorder reports supportsPauseResume. */
export function RecordingControls({ paused, onPause, onStop, onDiscard, busy }: { paused: boolean; onPause?: () => void; onStop: () => void; onDiscard: () => void; busy?: boolean }) {
  const side = { width: 96, minHeight: size.textButton, alignItems: "center", justifyContent: "center" } as const;
  return (
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 30, paddingTop: 10 }}>
      {onPause ? <Pressable accessibilityRole="button" onPress={onPause} disabled={busy} style={side}><Text tone="emerald" style={{ fontWeight: "500" }}>{paused ? "Resume" : "Pause"}</Text></Pressable> : <View style={side} />}
      <PressScale accessibilityRole="button" accessibilityLabel="Finish recording" disabled={busy} onPress={onStop} style={{ width: size.stop, height: size.stop, borderRadius: size.stop / 2, backgroundColor: fixed.launchInk, alignItems: "center", justifyContent: "center", opacity: busy ? 0.45 : 1 }}>
        <View style={{ width: 27, height: 27, borderRadius: 6, backgroundColor: fixed.destructive }} />
      </PressScale>
      <Pressable accessibilityRole="button" onPress={onDiscard} disabled={busy} style={side}><Text tone="emerald" style={{ fontWeight: "500" }}>Discard</Text></Pressable>
    </View>
  );
}

function spoken(ms: number): string {
  const total = Math.max(0, Math.round(ms / 1000));
  const minutes = Math.floor(total / 60);
  return `${minutes ? `${minutes} ${minutes === 1 ? "minute" : "minutes"} ` : ""}${total % 60} seconds`;
}

/** Position control, in milliseconds. Reports only when the finger lifts, so the sound object is asked to seek once. */
export function Scrubber({ position, duration, onSeek, label = "Position" }: { position: number; duration: number; onSeek: (position: number) => void; label?: string }) {
  const { c } = useTheme();
  const [width, setWidth] = useState(1);
  const [held, setHeld] = useState<number | null>(null);
  const fraction = held ?? (duration > 0 ? Math.min(1, Math.max(0, position / duration)) : 0);
  const finish = (next: number) => { setHeld(null); if (duration > 0) onSeek(next * duration); };
  const pan = Gesture.Pan().minDistance(0).activeOffsetX([-4, 4])
    .onUpdate((event) => { scheduleOnRN(setHeld, Math.min(1, Math.max(0, event.x / width))); })
    .onEnd((event) => { scheduleOnRN(finish, Math.min(1, Math.max(0, event.x / width))); });
  const tap = Gesture.Tap().onEnd((event) => { scheduleOnRN(finish, Math.min(1, Math.max(0, event.x / width))); });
  const step = (by: number) => onSeek(Math.min(duration, Math.max(0, position + by)));
  return (
    <GestureDetector gesture={Gesture.Exclusive(pan, tap)}>
      <View accessible accessibilityRole="adjustable" accessibilityLabel={label} accessibilityValue={{ min: 0, max: Math.round(duration / 1000), now: Math.round(position / 1000), text: spoken(position) }}
        accessibilityActions={[{ name: "increment" }, { name: "decrement" }]} onAccessibilityAction={(event) => step(event.nativeEvent.actionName === "increment" ? 15_000 : -15_000)}
        onLayout={(event: LayoutChangeEvent) => setWidth(Math.max(1, event.nativeEvent.layout.width))} style={{ height: size.touch, justifyContent: "center" }}>
        <View style={{ height: 5, borderRadius: 3, backgroundColor: c.line, overflow: "hidden" }}><View style={{ width: `${fraction * 100}%`, height: 5, backgroundColor: c.fill }} /></View>
        <View style={{ position: "absolute", left: `${fraction * 100}%`, marginLeft: -12, width: 24, height: 24, borderRadius: 12, backgroundColor: c.fill, borderWidth: 3, borderColor: c.bg }} />
      </View>
    </GestureDetector>
  );
}

function Skip({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  const { c } = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={{ width: size.touch, height: size.touch, alignItems: "center", justifyContent: "center" }}>
      <Icon name={icon} size={34} stroke={1.4} color={c.emerald} />
      <Text maxFontSizeMultiplier={1} tone="emerald" style={{ position: "absolute", fontSize: 10.5, lineHeight: 14, fontWeight: "700", top: 16 }}>15</Text>
    </Pressable>
  );
}

/** Rate and marker are optional: show each only once the player behind it can do the work. */
export function PlayerControls({ playing, disabled, onToggle, onSkip, rate, onRate, onMark }: { playing: boolean; disabled?: boolean; onToggle: () => void; onSkip: (seconds: number) => void; rate?: number; onRate?: () => void; onMark?: () => void }) {
  const gap = <View style={{ width: size.touch }} />;
  return (
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 6, marginBottom: 22, marginHorizontal: 6 }}>
      {onRate ? <Pressable accessibilityRole="button" accessibilityLabel={`Speed ${rate ?? 1}`} onPress={onRate} style={{ width: size.touch, height: size.touch, alignItems: "center", justifyContent: "center" }}><Text tone="emerald" maxFontSizeMultiplier={1.2}>{`${rate ?? 1}×`}</Text></Pressable> : gap}
      <Skip icon="back15" label="Back 15 seconds" onPress={() => onSkip(-15)} />
      <PlayButton large playing={playing} disabled={disabled} onPress={onToggle} />
      <Skip icon="fwd15" label="Forward 15 seconds" onPress={() => onSkip(15)} />
      {onMark ? <IconButton icon="flag" iconSize={23} label="Add a marker here" onPress={onMark} /> : gap}
    </View>
  );
}

/** A marked moment: its time, a name the person can give it, and a way back to it. */
export function MarkerRow({ time, name, onName, onPlay, onRemove, maxLength, first }: { time: string; name: string; onName: (text: string) => void; onPlay?: () => void; onRemove?: () => void; maxLength: number; first?: boolean }) {
  const { c } = useTheme();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 6, minHeight: size.row, borderTopWidth: first ? 0 : 1, borderTopColor: c.line }}>
      <Pressable accessibilityRole={onPlay ? "button" : "text"} accessibilityLabel={onPlay ? `Play from ${time}` : `Marked at ${time}`} disabled={!onPlay} onPress={onPlay} style={{ minWidth: 56, minHeight: size.touch, justifyContent: "center" }}>
        <Text variant="markerTime" tone="goldText">{time}</Text>
      </Pressable>
      <TextInput accessibilityLabel={`Name for the marker at ${time}`} value={name} onChangeText={onName} placeholder="Name it, or leave it" placeholderTextColor={c.muted} selectionColor={c.emerald} maxLength={maxLength} multiline scrollEnabled={false}
        submitBehavior="blurAndSubmit" returnKeyType="done" style={{ flex: 1, minHeight: size.touch, paddingVertical: 11, fontSize: 16, lineHeight: 22, color: c.ink }} />
      {onRemove ? <IconButton icon="close" iconSize={18} color={c.muted} label={`Remove the marker at ${time}`} onPress={onRemove} /> : null}
      {onPlay ? <IconButton icon="play" iconSize={18} color={c.emerald} label={`Play from ${time}`} onPress={onPlay} /> : null}
    </View>
  );
}
