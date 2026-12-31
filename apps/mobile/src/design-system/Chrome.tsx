import { useEffect, useRef, useState, type ReactNode } from "react";
import { Platform, Pressable, View } from "react-native";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "../theme/ThemeProvider";
import { haptic } from "../theme/haptics";
import { duration, ease, fixed, press, radius, size } from "../theme/tokens";
import { IconButton } from "./Button";
import { Icon, type IconName } from "./Icon";
import { PressScale } from "./Pressable";
import { Text } from "./Text";

/** Header of a pushed screen. `hidden` slides it away while the reader scrolls down. `sheet` is for pages inside an iPhone sheet, which starts below the clock. */
export function HeaderBar({ title, onBack, right, hidden = false, middle, sheet = false }: { title?: string; onBack?: () => void; right?: ReactNode; hidden?: boolean; middle?: ReactNode; sheet?: boolean }) {
  const { c, still } = useTheme();
  const insets = useSafeAreaInsets();
  const top = sheet && Platform.OS === "ios" ? 10 : insets.top;
  const height = top + 52;
  const slide = useAnimatedStyle(() => ({
    transform: [{ translateY: withTiming(hidden ? -height : 0, { duration: still ? 0 : duration.bar, easing: Easing.bezier(...ease) }) }],
    opacity: withTiming(hidden ? 0 : 1, { duration: still ? 0 : duration.barFade }),
  }), [hidden, height, still]);
  return (
    <Animated.View pointerEvents={hidden ? "none" : "auto"} accessibilityElementsHidden={hidden}
      style={[{ minHeight: height, paddingTop: top, paddingHorizontal: 10, paddingBottom: 4, flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: c.bg }, slide]}>
      {onBack ? <IconButton icon="back" label="Back" onPress={onBack} /> : <View style={{ width: size.touch }} />}
      <View style={{ flex: 1, alignItems: "center" }}>{middle ?? (title ? <Text variant="bar" center numberOfLines={1} accessibilityRole="header">{title}</Text> : null)}</View>
      {right ?? <View style={{ width: size.touch }} />}
    </Animated.View>
  );
}

export function ProgressDots({ step, of }: { step: number; of: number }) {
  const { c } = useTheme();
  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel={`Step ${step} of ${of}`} accessibilityValue={{ min: 0, max: of, now: step }} style={{ flexDirection: "row", gap: 6 }}>
      {Array.from({ length: of }, (_, i) => <View key={i} style={{ width: 26, height: 4, borderRadius: 2, backgroundColor: i < step ? c.fill : c.line }} />)}
    </View>
  );
}

export type TabId = "reflect" | "today" | "new" | "quran" | "prayer";
const tabs: { id: TabId; label: string; icon: IconName; a11y: string }[] = [
  { id: "reflect", label: "Reflect", icon: "pen", a11y: "Open Reflect tab" },
  { id: "today", label: "Today", icon: "today", a11y: "Open Today tab" },
  { id: "new", label: "New", icon: "plus", a11y: "Create a reflection" },
  { id: "quran", label: "Quran", icon: "book", a11y: "Open Quran tab" },
  { id: "prayer", label: "Prayer", icon: "prayer", a11y: "Open Prayer tab" },
];

/** Same five destinations, order and labels as @shared/navigation. New opens a sheet and never becomes "selected". */
export function TabBar({ active, onSelect }: { active: Exclude<TabId, "new">; onSelect: (id: TabId) => void }) {
  const { c, compact, gutter, rowGutter } = useTheme();
  const { bottom } = useSafeAreaInsets();
  return (
    <View accessibilityRole="tablist" style={{ flexDirection: "row", justifyContent: "space-between", paddingTop: 8, paddingBottom: Math.max(bottom, 10), paddingHorizontal: (compact ? 4 : 12) + gutter - rowGutter, backgroundColor: c.bg, borderTopWidth: 1, borderTopColor: c.line }}>
      {tabs.map((tab) => {
        if (tab.id === "new") return (
          <PressScale key={tab.id} scale={press.create} accessibilityRole="button" accessibilityLabel={tab.a11y} onPress={() => onSelect("new")}
            style={{ width: size.tabNew, height: size.tabNew, borderRadius: size.tabNew / 2, backgroundColor: c.fill, alignItems: "center", justifyContent: "center" }}>
            <Icon name="plus" size={26} color={c.onFill} />
          </PressScale>
        );
        const on = active === tab.id;
        return (
          <Pressable key={tab.id} accessibilityRole="tab" accessibilityLabel={tab.a11y} accessibilityState={{ selected: on }} onPress={() => { haptic("selection"); onSelect(tab.id); }}
            style={{ width: compact ? 58 : 64, minHeight: size.tab, alignItems: "center", justifyContent: "center", gap: 3 }}>
            <Icon name={tab.icon} size={25} color={on ? c.emerald : c.muted} />
            <Text variant="tab" tone={on ? "emerald" : "muted"} maxFontSizeMultiplier={1.2} style={on && { fontWeight: "700" }}>{tab.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export type ToastData = { id: number; message: string; undo?: () => void };
/** Leaves after 2.6 seconds, or 6 when it offers Undo. */
export function Toast({ toast, onDone, bottom }: { toast: ToastData | null; onDone: () => void; bottom: number }) {
  const { still, gutter, rowGutter } = useTheme();
  const [shown, setShown] = useState<ToastData | null>(toast);
  const value = useSharedValue(0);
  const done = useRef(onDone);
  if (toast && toast.id !== shown?.id) setShown(toast);
  useEffect(() => {
    done.current = onDone;
  }, [onDone]);
  useEffect(() => {
    value.set(withTiming(toast ? 1 : 0, { duration: still ? 0 : duration.toast, easing: Easing.bezier(...ease) }));
    if (!toast) return;
    const timer = setTimeout(() => done.current(), toast.undo ? duration.toastStayUndo : duration.toastStay);
    return () => clearTimeout(timer);
  }, [still, toast, value]);
  const style = useAnimatedStyle(() => ({ opacity: value.value, transform: [{ translateY: (1 - value.value) * 16 }] }), [value]);
  if (!shown) return null;
  return (
    <Animated.View pointerEvents={toast ? "auto" : "none"} accessibilityLiveRegion="polite" accessibilityElementsHidden={!toast}
      style={[{ position: "absolute", left: 16 + gutter - rowGutter, right: 16 + gutter - rowGutter, bottom, minHeight: 50, borderRadius: radius.toast, backgroundColor: fixed.toastBg, paddingVertical: 6, paddingLeft: 18, paddingRight: 8, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 }, style]}>
      <Text variant="secondary" style={{ color: fixed.toastInk, flex: 1 }}>{shown.message}</Text>
      {shown.undo ? (
        <Pressable accessibilityRole="button" onPress={() => { shown.undo?.(); done.current(); }} style={{ minHeight: 44, paddingHorizontal: 12, justifyContent: "center" }}>
          <Text variant="secondary" style={{ color: fixed.toastAction, fontWeight: "600" }}>Undo</Text>
        </Pressable>
      ) : null}
    </Animated.View>
  );
}
