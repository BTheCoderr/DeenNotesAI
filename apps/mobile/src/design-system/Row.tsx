import type { ReactNode } from "react";
import { Pressable, View } from "react-native";
import Animated, { Easing, useAnimatedStyle, withTiming } from "react-native-reanimated";
import { useTheme } from "../theme/ThemeProvider";
import { duration, ease, radius, shadow, size } from "../theme/tokens";
import { Icon } from "./Icon";
import { Text } from "./Text";

type Base = { title: string; sub?: string; leading?: ReactNode; onPress: () => void; first?: boolean; /** Read by VoiceOver instead of the title and sub. */ spoken?: string };
type Props = Base & (
  | { kind?: "link"; trailing?: ReactNode }
  | { kind: "switch"; value: boolean; disabled?: boolean }
  | { kind: "choice"; selected: boolean }
);

/** The basic list row. Rows sit on the page itself, separated by hairlines, never in boxes. */
export function Row(props: Props) {
  const { c } = useTheme();
  const { title, sub, leading, onPress, first } = props;
  const a11y =
    props.kind === "switch" ? { accessibilityRole: "switch" as const, accessibilityState: { checked: props.value, disabled: !!props.disabled } }
    : props.kind === "choice" ? { accessibilityRole: "radio" as const, accessibilityState: { selected: props.selected, checked: props.selected } }
    : { accessibilityRole: "button" as const };
  return (
    <View>
      {first ? null : <View style={{ height: 1, backgroundColor: c.line }} />}
      <Pressable {...a11y} accessibilityLabel={props.spoken ?? (sub ? `${title}, ${sub}` : title)} onPress={onPress} disabled={props.kind === "switch" && props.disabled}
        style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 14, minHeight: size.row, marginHorizontal: -12, paddingHorizontal: 12, paddingVertical: 10, borderRadius: radius.row, backgroundColor: pressed ? c.mint : "transparent" })}>
        {leading}
        <View style={{ flex: 1 }}>
          <Text variant="rowTitle">{title}</Text>
          {sub ? <Text variant="rowSub" style={{ writingDirection: "ltr" }}>{sub}</Text> : null}
        </View>
        {props.kind === "switch" ? <SwitchTrack on={props.value} />
          : props.kind === "choice" ? (props.selected ? <Icon name="check" color={c.goldText} /> : null)
          : props.trailing !== undefined ? props.trailing : <Icon name="next" size={18} color={c.muted} />}
      </Pressable>
    </View>
  );
}

/** Drawing only. The whole row is the control. */
export function SwitchTrack({ on }: { on: boolean }) {
  const { c, still } = useTheme();
  const config = { duration: still ? 0 : duration.switch, easing: Easing.bezier(...ease) };
  const knob = useAnimatedStyle(() => ({ transform: [{ translateX: withTiming(on ? 20 : 0, config) }] }), [on, still]);
  return (
    <View style={{ width: size.switchW, height: size.switchH, borderRadius: 16, backgroundColor: on ? c.fill : c.line }}>
      <Animated.View style={[{ width: 27, height: 27, borderRadius: 14, margin: 2, backgroundColor: "#FFFFFF" }, shadow.switchKnob, knob]} />
    </View>
  );
}

export function Section({ title, children, top = 30 }: { title?: string; children: ReactNode; top?: number }) {
  return (
    <View style={{ marginTop: top }}>
      {title ? <Text variant="heading" accessibilityRole="header" style={{ marginBottom: 6 }}>{title}</Text> : null}
      {children}
    </View>
  );
}
