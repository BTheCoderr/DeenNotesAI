import { useCallback, type ReactNode } from "react";
import { Pressable, View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { useTheme } from "../theme/ThemeProvider";
import { duration, ease, fixed, radius, size } from "../theme/tokens";
import { Icon } from "./Icon";
import { Text } from "./Text";

/** Swipe left to show Delete. VoiceOver gets the same thing as a named action. */
export function SwipeRow({ onDelete, label, children }: { onDelete: () => void; label: string; children: ReactNode }) {
  const { c, still } = useTheme();
  const x = useSharedValue(0);
  const start = useSharedValue(0);
  const ms = still ? 0 : duration.bar;
  const pan = Gesture.Pan().activeOffsetX([-8, 8]).failOffsetY([-12, 12])
    .onStart(() => { start.value = x.value; })
    .onUpdate((event) => { x.value = Math.min(0, Math.max(-120, start.value + event.translationX)); })
    .onEnd(() => { x.value = withTiming(x.value < -50 ? -size.swipeAction : 0, { duration: ms, easing: Easing.bezier(...ease) }); });
  const slide = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }), [x]);
  const remove = useCallback(() => { x.set(0); onDelete(); }, [onDelete, x]);
  return (
    <View style={{ overflow: "hidden", backgroundColor: fixed.destructive }} accessibilityActions={[{ name: "delete", label: `Delete ${label}` }]} onAccessibilityAction={(event) => { if (event.nativeEvent.actionName === "delete") remove(); }}>
      <Pressable onPress={remove} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ position: "absolute", right: 0, top: 0, bottom: 0, width: size.swipeAction, alignItems: "center", justifyContent: "center" }}>
        <Text style={{ color: fixed.onDestructive, fontWeight: "600" }}>Delete</Text>
      </Pressable>
      <GestureDetector gesture={pan}><Animated.View style={[{ backgroundColor: c.bg }, slide]}>{children}</Animated.View></GestureDetector>
    </View>
  );
}

/** Khutbah studio row — hairline-separated like Reflect notes. */
export function RecordingRow({
  title,
  meta,
  linked,
  onPress,
  first,
}: {
  title: string;
  meta: string;
  linked?: boolean;
  onPress: () => void;
  first?: boolean;
}) {
  const { c, rowGutter } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}, ${meta}${linked ? ", linked reflection" : ""}`}
      onPress={onPress}
      style={({ pressed }) => ({
        paddingVertical: 14,
        paddingHorizontal: rowGutter,
        marginHorizontal: -rowGutter,
        borderTopWidth: first ? 0 : 1,
        borderTopColor: c.line,
        backgroundColor: pressed ? c.mint : c.bg,
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
      })}
    >
      <View style={{ flex: 1 }}>
        <Text variant="rowTitle" numberOfLines={1}>
          {title}
        </Text>
        <Text variant="rowSub" style={{ marginTop: 4 }}>
          {meta}
        </Text>
      </View>
      {linked ? (
        <Text variant="small" tone="goldText" style={{ fontWeight: "700" }}>
          Linked
        </Text>
      ) : null}
    </Pressable>
  );
}

/** A note in the Reflect tab. */
export function NoteRow({ reference, when, body, detail, onPress, onOrganize, first }: { reference: string; when: string; body: string; /** Folder and topics. */ detail?: string; onPress: () => void; /** Press and hold, or a named action for VoiceOver. */ onOrganize?: () => void; first?: boolean }) {
  const { c, gutter, rowGutter } = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${[reference, when, detail].filter(Boolean).join(", ")}. ${body}`} onPress={onPress} onLongPress={onOrganize}
      accessibilityActions={onOrganize ? [{ name: "organize", label: "Organize" }] : undefined} onAccessibilityAction={(event) => { if (event.nativeEvent.actionName === "organize") onOrganize?.(); }}
      style={({ pressed }) => ({ paddingVertical: 14, paddingHorizontal: rowGutter, marginHorizontal: gutter - rowGutter, borderTopWidth: first ? 0 : 1, borderTopColor: c.line, backgroundColor: pressed ? c.mint : c.bg })}>
      <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 10 }}>
        <Text variant="rowSub" tone="goldText" style={{ fontWeight: "600", flexShrink: 1 }}>{reference}</Text>
        <Text variant="rowSub">{when}</Text>
      </View>
      <Text variant="note" numberOfLines={3} style={{ marginTop: 3 }}>{body}</Text>
      {detail ? <Text variant="small" numberOfLines={1} style={{ marginTop: 5 }}>{detail}</Text> : null}
    </Pressable>
  );
}

/** `price` is RevenueCat's product.priceString plus its period. Never a literal, and never a trial the store did not return. */
export function PlanOption({ name, price, selected, onPress }: { name: string; price: string; selected: boolean; onPress: () => void }) {
  const { c } = useTheme();
  return (
    <Pressable accessibilityRole="radio" accessibilityState={{ checked: selected }} accessibilityLabel={`${name}, ${price}`} onPress={onPress}
      style={{ flexDirection: "row", alignItems: "center", gap: 14, paddingVertical: 16, paddingHorizontal: 18, marginTop: 10, borderRadius: radius.plan, borderWidth: 1.5, borderColor: selected ? c.fill : c.line, backgroundColor: selected ? c.mint : "transparent" }}>
      <View style={{ flex: 1 }}><Text variant="rowTitle" style={{ fontWeight: "600" }}>{name}</Text><Text variant="secondary">{price}</Text></View>
      <Icon name={selected ? "check" : "circle"} color={c.emerald} />
    </Pressable>
  );
}
