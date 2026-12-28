import { Pressable as RNPressable, type PressableProps, type StyleProp, type ViewStyle } from "react-native";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { useTheme } from "../theme/ThemeProvider";
import { duration, press } from "../theme/tokens";

const AnimatedPressable = Animated.createAnimatedComponent(RNPressable);
type Props = Omit<PressableProps, "style"> & { scale?: number; style?: StyleProp<ViewStyle> };

/** Buttons shrink very slightly under the finger. Nothing bounces. */
export function PressScale({ scale = press.button, style, onPressIn, onPressOut, ...rest }: Props) {
  const { still } = useTheme();
  const value = useSharedValue(1);
  const animated = useAnimatedStyle(() => ({ transform: [{ scale: value.value }] }), [value]);
  const to = (next: number) => { value.value = still ? 1 : withTiming(next, { duration: duration.press, easing: Easing.out(Easing.quad) }); };
  return (
    <AnimatedPressable {...rest} style={[style, animated]}
      onPressIn={(event) => { to(scale); onPressIn?.(event); }} onPressOut={(event) => { to(1); onPressOut?.(event); }} />
  );
}
