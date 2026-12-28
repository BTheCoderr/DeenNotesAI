import { useEffect, type ReactNode } from "react";
import { View, type DimensionValue } from "react-native";
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from "react-native-reanimated";
import Svg, { Path } from "react-native-svg";
import { useTheme } from "../theme/ThemeProvider";
import { duration, radius, size } from "../theme/tokens";
import { Button } from "./Button";
import { Mark } from "./Mark";
import { Text } from "./Text";

/** Empty, offline and failed states share one quiet layout: what is true, then the one thing to do. */
export function StateMessage({ title, body, action, onAction }: { title: string; body?: string; action?: string; onAction?: () => void }) {
  return (
    <View style={{ paddingVertical: 34, paddingHorizontal: 10, alignItems: "center" }}>
      <Text variant="heading" center>{title}</Text>
      {body ? <Text variant="secondary" center style={{ marginTop: 6 }}>{body}</Text> : null}
      {action && onAction ? <Button label={action} kind="quiet" onPress={onAction} style={{ marginTop: 18 }} /> : null}
    </View>
  );
}

/** Says what happened to the person's words first, then what to do. */
export function ErrorNote({ children }: { children: string }) {
  const { c } = useTheme();
  return (
    <View accessibilityRole="alert" accessibilityLiveRegion="assertive" style={{ backgroundColor: c.redSoft, borderRadius: radius.banner, paddingVertical: 12, paddingHorizontal: 16, marginTop: 12 }}>
      <Text variant="secondary" tone="red">{children}</Text>
    </View>
  );
}

export function Skeleton({ width = "100%", height }: { width?: DimensionValue; height: number }) {
  const { c, still } = useTheme();
  const opacity = useSharedValue(1);
  useEffect(() => {
    if (!still) opacity.value = withRepeat(withTiming(0.45, { duration: duration.skeletonHalf, easing: Easing.inOut(Easing.ease) }), -1, true);
    return () => cancelAnimation(opacity);
  }, [opacity, still]);
  const style = useAnimatedStyle(() => ({ opacity: opacity.value }), [opacity]);
  return <Animated.View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[{ width, height, borderRadius: 8, backgroundColor: c.bg2 }, style]} />;
}

/** Gold rule with the small mark at its centre. Once per screen at most. */
export function Ornament() {
  const { c } = useTheme();
  const rule = <View style={{ flex: 1, height: 1, backgroundColor: c.gold, opacity: 0.55 }} />;
  return <View style={{ flexDirection: "row", alignItems: "center", gap: 14, marginVertical: 18 }}>{rule}<Mark height={24} />{rule}</View>;
}

/** Outline before, filled after. Always paired with the word "Done" or a label, never colour alone. */
export function RibbonTick({ done }: { done: boolean }) {
  const { c } = useTheme();
  return (
    <Svg width={size.ribbonTickW} height={size.ribbonTickH} viewBox="0 0 28 36" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Path d="M6 33V13C6 8 10.500 6 14 2.500 17.500 6 22 8 22 13v20l-8-6.500z" fill={done ? c.gold : "none"} stroke={c.gold} strokeWidth={1.6} />
    </Svg>
  );
}

export function Pill({ children }: { children: ReactNode }) {
  const { c } = useTheme();
  return <View style={{ alignSelf: "flex-start", borderWidth: 1, borderColor: c.gold, borderRadius: 12, paddingVertical: 2, paddingHorizontal: 10 }}><Text variant="action" tone="goldText">{children}</Text></View>;
}
