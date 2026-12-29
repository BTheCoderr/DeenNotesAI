import { Pressable, View, type StyleProp, type ViewStyle } from "react-native";
import { useTheme } from "../theme/ThemeProvider";
import { radius, size } from "../theme/tokens";
import { Icon, type IconName } from "./Icon";
import { PressScale } from "./Pressable";
import { Text } from "./Text";

type Kind = "primary" | "quiet" | "text" | "destructive" | "onEmerald" | "textOnEmerald";
type Props = { label: string; onPress: () => void; kind?: Kind; icon?: IconName; disabled?: boolean; busy?: boolean; style?: StyleProp<ViewStyle>; hint?: string };

/** One primary button per screen. Quiet is the second choice, text is the way out. */
export function Button({ label, onPress, kind = "primary", icon, disabled, busy, style, hint }: Props) {
  const { c } = useTheme();
  const plain = kind === "text" || kind === "destructive" || kind === "textOnEmerald";
  const ground = kind === "primary" ? c.fill : kind === "quiet" ? c.mint : kind === "onEmerald" ? "#F8F2E4" : "transparent";
  const ink = kind === "textOnEmerald" ? "#F8F2E4" : kind === "primary" ? c.onFill : kind === "onEmerald" ? "#0B4634" : kind === "destructive" ? c.red : c.emerald;
  const off = disabled || busy;
  return (
    <PressScale accessibilityRole="button" accessibilityLabel={label} accessibilityHint={hint} accessibilityState={{ disabled: !!off, busy: !!busy }}
      disabled={off} onPress={onPress}
      style={[{ minHeight: plain ? size.textButton : size.button, borderRadius: radius.pill, backgroundColor: ground, paddingVertical: 8, paddingHorizontal: 22, flexDirection: "row", gap: 10, alignItems: "center", justifyContent: "center", alignSelf: "stretch", opacity: disabled ? 0.45 : 1 }, style]}>
      {icon ? <Icon name={icon} color={ink} /> : null}
      <Text variant={plain ? "body" : "subheading"} center style={[{ color: ink, flexShrink: 1 }, plain && { fontWeight: "500" }]}>{label}</Text>
    </PressScale>
  );
}

type IconButtonProps = { icon: IconName; label: string; onPress: () => void; color?: string; iconSize?: number; stroke?: number; expanded?: boolean; disabled?: boolean };
/** 44 x 44, no visible box until pressed. */
export function IconButton({ icon, label, onPress, color, iconSize, stroke, expanded, disabled }: IconButtonProps) {
  const { c } = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={expanded === undefined && !disabled ? undefined : { expanded, disabled }} disabled={disabled} onPress={onPress}
      style={({ pressed }) => ({ width: size.touch, height: size.touch, borderRadius: size.touch / 2, alignItems: "center", justifyContent: "center", backgroundColor: pressed ? c.mint : "transparent", opacity: disabled ? 0.35 : 1 })}>
      <Icon name={icon} size={iconSize} stroke={stroke} color={color ?? c.emerald} />
    </Pressable>
  );
}

/** Filled round play and pause control. */
export function PlayButton({ playing, onPress, large, disabled }: { playing: boolean; onPress: () => void; large?: boolean; disabled?: boolean }) {
  const { c } = useTheme();
  const d = large ? size.playLarge : size.play;
  return (
    <PressScale accessibilityRole="button" accessibilityLabel={playing ? "Pause" : "Play"} disabled={disabled} onPress={onPress}
      style={{ width: d, height: d, borderRadius: d / 2, backgroundColor: c.fill, alignItems: "center", justifyContent: "center", opacity: disabled ? 0.45 : 1 }}>
      <View><Icon name={playing ? "pause" : "play"} size={large ? 28 : 22} color={c.onFill} /></View>
    </PressScale>
  );
}
