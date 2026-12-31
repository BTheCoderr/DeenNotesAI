import { useMemo, useState, type ReactNode } from "react";
import { Pressable, TextInput, View, useWindowDimensions } from "react-native";
import Svg, { Circle, G, Path, Text as SvgText } from "react-native-svg";
import { useTheme } from "../theme/ThemeProvider";
import { fixed, font, size } from "../theme/tokens";
import { Icon } from "./Icon";
import { markPaths } from "./Mark";
import { Text } from "./Text";

/** Next prayer on Today. The strings come from the app's existing schedule and time zone code. */
export function PrayerLine({ name, relative, time, period, onPress }: { name: string; relative: string; time?: string; period?: string; onPress: () => void }) {
  const { c } = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={time ? `${name}, ${relative}, at ${time} ${period ?? ""}` : `${name}, ${relative}`} onPress={onPress}
      style={{ flexDirection: "row", alignItems: time ? "flex-end" : "center", justifyContent: "space-between", gap: 12, paddingTop: 18, paddingBottom: 20, borderBottomWidth: 1, borderBottomColor: c.line }}>
      <View style={{ flexShrink: 1 }}><Text variant="prayerName">{name}</Text><Text variant="secondary">{relative}</Text></View>
      {time ? <View style={{ flexDirection: "row", alignItems: "baseline", gap: 4 }}><Text variant="prayerTime">{time}</Text>{period ? <Text tone="muted" style={{ fontSize: 17 }}>{period}</Text> : null}</View> : <Icon name="next" size={18} color={c.muted} />}
    </Pressable>
  );
}

const archPath = "M22 292V164C22 88 118 72 180 14C242 72 338 88 338 164V292";
type Point = { x: number; y: number; at: number };
/** The arch as short straight steps, so any fraction of the day can be placed on it without a native call. */
const samples: Point[] = (() => {
  const cubic = (a: number, b: number, d: number, e: number, t: number) => (1 - t) ** 3 * a + 3 * (1 - t) ** 2 * t * b + 3 * (1 - t) * t * t * d + t ** 3 * e;
  const raw: { x: number; y: number }[] = [{ x: 22, y: 292 }, { x: 22, y: 164 }];
  for (let i = 1; i <= 48; i += 1) raw.push({ x: cubic(22, 22, 118, 180, i / 48), y: cubic(164, 88, 72, 14, i / 48) });
  for (let i = 1; i <= 48; i += 1) raw.push({ x: cubic(180, 242, 338, 338, i / 48), y: cubic(14, 72, 88, 164, i / 48) });
  raw.push({ x: 338, y: 292 });
  let total = 0;
  return raw.map((point, i) => {
    const before = raw[i - 1];
    if (before) total += Math.hypot(point.x - before.x, point.y - before.y);
    return { ...point, at: total };
  });
})();
const archLength = samples[samples.length - 1]?.at ?? 0;
function pointAt(fraction: number): { x: number; y: number } {
  const target = Math.min(1, Math.max(0, fraction)) * archLength;
  const i = Math.max(1, samples.findIndex((point) => point.at >= target));
  const a = samples[i - 1] as Point;
  const b = samples[i] as Point;
  const t = b.at === a.at ? 0 : (target - a.at) / (b.at - a.at);
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}

/** The day as an arch, Fajr at the lower left and Isha at the lower right. Epoch milliseconds in, nothing computed about prayer itself. */
export function PrayerArch({ times, now, name, time, period, relative }: { times: number[]; now: number; name: string; time: string; period?: string; relative: string }) {
  const { c, wide } = useTheme();
  const { points, progress } = useMemo(() => {
    const first = times[0] ?? 0;
    const span = Math.max(1, (times[times.length - 1] ?? 1) - first);
    const place = (at: number) => Math.min(1, Math.max(0, (at - first) / span));
    return { points: times.map((at) => ({ ...pointAt(place(at)), past: at <= now })), progress: now < first ? 0 : place(now) };
  }, [now, times]);
  const here = pointAt(progress);
  return (
    <View accessible accessibilityRole="summary" accessibilityLabel={`Next prayer, ${name}, ${time} ${period ?? ""}, ${relative}`} style={[{ marginTop: 4 }, wide ? { width: 480, alignSelf: "center" } : { marginHorizontal: -4 }]}>
      <Svg width="100%" style={{ aspectRatio: 360 / 304 }} viewBox="0 0 360 304">
        <Path d={archPath} fill="none" stroke={c.line} strokeWidth={5} />
        {progress > 0 ? <Path d={archPath} fill="none" stroke={c.gold} strokeWidth={5} strokeDasharray={[archLength * progress, archLength]} /> : null}
        {points.map((point, i) => <Circle key={i} cx={point.x} cy={point.y} r={6.5} fill={point.past ? c.gold : c.bg} stroke={point.past ? c.gold : c.muted} strokeWidth={2} />)}
        {progress > 0 && progress < 1 ? <Circle cx={here.x} cy={here.y} r={11} fill={c.gold} stroke={c.bg} strokeWidth={4} /> : null}
      </Svg>
      <View style={{ position: "absolute", left: "14%", right: "14%", top: "35%", alignItems: "center" }}>
        <Text variant="archName">{name}</Text>
        <View style={{ flexDirection: "row", alignItems: "baseline", gap: 3 }}><Text variant="archTime">{time}</Text>{period ? <Text tone="muted" style={{ fontSize: 18 }}>{period}</Text> : null}</View>
        <Text variant="secondary" center>{relative}</Text>
      </View>
    </View>
  );
}

type PrayerRowProps = { name: string; time: string; state: "past" | "next" | "later"; reminder?: { on: boolean; onToggle: () => void } };
/** Sunrise has no `reminder`, so it shows no bell. */
export function PrayerRow({ name, time, state, reminder }: PrayerRowProps) {
  const { c } = useTheme();
  // On most iPhones the design's row height leaves Isha just under the tab bar.
  const tall = useWindowDimensions().height >= 900;
  const tone = state === "next" ? "emerald" : state === "past" ? "muted" : "ink";
  const weight = state === "next" ? { fontWeight: "700" as const } : null;
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 12, minHeight: tall ? size.prayerRow : 47, borderTopWidth: 1, borderTopColor: c.line }}>
      <Text tone={tone} style={[{ flex: 1, fontSize: 17 }, weight]}>{name}</Text>
      <Text variant={"listTime"} tone={tone} style={state === "next" ? { fontFamily: font.serifMedium } : null}>{time}</Text>
      {reminder ? (
        <Pressable accessibilityRole="switch" accessibilityLabel={`${name} reminder`} accessibilityState={{ checked: reminder.on }} onPress={reminder.onToggle}
          style={{ width: size.touch, height: size.touch, marginRight: -10, alignItems: "center", justifyContent: "center", opacity: reminder.on ? 1 : 0.55 }}>
          <Icon name="bell" size={21} stroke={reminder.on ? 2.2 : 1.5} color={reminder.on ? c.goldText : c.muted} />
        </Pressable>
      ) : <View style={{ width: 34 }} />}
    </View>
  );
}

/**
 * Drawing only. `heading` and `bearing` must both be measured from TRUE north.
 * Wrap the screen in <SceneTheme scene={aligned ? "facing" : null}>.
 */
export function QiblaDial({ heading, bearing, aligned }: { heading: number; bearing: number; aligned: boolean }) {
  const { c } = useTheme();
  return (
    <Svg accessible accessibilityRole="image" accessibilityLabel={aligned ? "Facing the Qibla" : `Compass. The Qibla is ${Math.round(bearing)} degrees from true north`}
      width="100%" style={{ maxWidth: size.compassMax, aspectRatio: 340 / 360, alignSelf: "center", marginTop: 10 }} viewBox="0 0 340 360">
      <Path d="M170 6l9 15h-18z" fill={c.gold} />
      <G transform={`rotate(${-heading} 170 196)`}>
        <Circle cx={170} cy={196} r={150} fill={c.bg2} />
        {Array.from({ length: 72 }, (_, i) => <Path key={i} d={`M170 ${i % 6 ? 54 : 52}v${i % 18 ? (i % 6 ? 6 : 12) : 16}`} stroke={c.muted} strokeWidth={i % 18 ? 1 : 2.5} transform={`rotate(${i * 5} 170 196)`} />)}
        {["N", "E", "S", "W"].map((letter, i) => <SvgText key={letter} x={170} y={94} textAnchor="middle" fontSize={19} fontFamily={font.serif} fill={c.ink} transform={`rotate(${i * 90} 170 196)`}>{letter}</SvgText>)}
        <G transform={`rotate(${bearing} 170 196)`}>
          <Path d="M170 196V74" stroke={c.gold} strokeWidth={3} />
          <Path d="M158 50h24v26h-24z" fill={fixed.kaaba} stroke={c.gold} strokeWidth={1.5} />
          <Path d="M158 57h24" stroke={c.gold} strokeWidth={3} />
        </G>
      </G>
      <G transform="translate(139 146) scale(0.128) translate(-272 -146)">
        <Path d={markPaths.arch + markPaths.left + markPaths.right} fill={c.bg} stroke={c.bg} strokeWidth={150} strokeLinejoin="round" />
        <Path d={markPaths.arch} fill={c.gold} />
        <Path d={markPaths.left + markPaths.right} fill={c.emerald} />
      </G>
    </Svg>
  );
}

type PlannerTaskProps = { text: string; done: boolean; onToggle: () => void; onMore?: () => void };
export function PlannerTask({ text, done, onToggle, onMore }: PlannerTaskProps) {
  const { c } = useTheme();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 46 }}>
      <Pressable accessibilityRole="checkbox" accessibilityLabel={text} accessibilityState={{ checked: done }} onPress={onToggle}
        style={{ width: size.touch, height: size.touch, marginLeft: -11, alignItems: "center", justifyContent: "center" }}>
        <Icon name={done ? "check" : "circle"} size={23} color={c.emerald} />
      </Pressable>
      <Text tone={done ? "muted" : "ink"} style={[{ flex: 1 }, done && { textDecorationLine: "line-through" }]}>{text}</Text>
      {onMore ? <Pressable accessibilityRole="button" accessibilityLabel={`Move or remove ${text}`} onPress={onMore} style={{ width: size.touch, height: size.touch, alignItems: "center", justifyContent: "center" }}><Icon name="more" size={20} color={c.emerald} /></Pressable> : null}
    </View>
  );
}

/** One quiet line at the end of each prayer. Return keeps it and leaves the line ready for another. */
export function PlannerAdd({ prayer, onAdd }: { prayer: string; onAdd: (text: string) => void }) {
  const { c } = useTheme();
  const [text, setText] = useState("");
  function keep() {
    const value = text.trim();
    setText("");
    if (value) onAdd(value);
  }
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 46 }}>
      <View style={{ width: size.touch, height: size.touch, marginLeft: -11, alignItems: "center", justifyContent: "center" }}><Icon name="plus" size={21} color={c.goldText} /></View>
      <TextInput accessibilityLabel={`Add after ${prayer}`} placeholder="Add something small" placeholderTextColor={c.muted} selectionColor={c.emerald} value={text} onChangeText={setText} onBlur={keep} onSubmitEditing={keep}
        submitBehavior="submit" returnKeyType="done" maxLength={80} style={{ flex: 1, minHeight: size.touch, paddingVertical: 10, fontSize: 17, color: c.ink }} />
    </View>
  );
}

export function PlannerSection({ prayer, time, children }: { prayer: string; time?: string; children: ReactNode }) {
  const { c } = useTheme();
  return (
    <View style={{ marginTop: 20 }}>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "baseline", paddingBottom: 6, borderBottomWidth: 1, borderBottomColor: c.line }}>
        <Text variant="heading" accessibilityRole="header">{`After ${prayer}`}</Text>
        {time ? <Text variant="secondary" style={{ fontVariant: ["tabular-nums"] }}>{time}</Text> : null}
      </View>
      {children}
    </View>
  );
}
