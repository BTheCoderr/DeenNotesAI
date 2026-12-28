import Svg, { G, Path } from "react-native-svg";
import Animated, { Easing, FadeInDown, FadeInUp } from "react-native-reanimated";
import { View } from "react-native";
import { useTheme } from "../theme/ThemeProvider";
import { duration, ease, fixed } from "../theme/tokens";

export const markPaths = {
  arch: "M286 706V488C286 344 396 268 512 158C628 268 738 344 738 488V706H698V488C698 366 606 302 512 214C418 302 326 366 326 488V706Z",
  left: "M380 850V506C380 408 446 366 512 298V734Z",
  right: "M644 850V506C644 408 578 366 512 298V734Z",
  smallArch: "M309 716V492C309 362 410 286 512 186C614 286 715 362 715 492V716",
  smallRibbon: "M398 860V520C398 430 456 388 512 332C568 388 626 430 626 520V860L512 756Z",
} as const;
const full = "272 146 480 716";
const small = "252 110 520 780";

type Props = { height: number; page?: string; shade?: string; gold?: string; label?: string };

/** The Mihrab Bookmark. Below 44 pt it switches to the heavier drawing by itself. */
export function Mark({ height, page, shade, gold, label }: Props) {
  const { c } = useTheme();
  const isSmall = height < 44;
  const a = page ?? c.emerald;
  const g = gold ?? c.gold;
  const a11y = label ? { accessible: true, accessibilityRole: "image" as const, accessibilityLabel: label } : { accessibilityElementsHidden: true, importantForAccessibility: "no-hide-descendants" as const };
  return (
    <View {...a11y}>
      <Svg height={height} width={height * (isSmall ? 520 / 780 : 480 / 716)} viewBox={isSmall ? small : full}>
        {isSmall ? (
          <>
            <Path d={markPaths.smallArch} fill="none" stroke={g} strokeWidth={62} />
            <Path d={markPaths.smallRibbon} fill={a} />
          </>
        ) : (
          <>
            <Path d={markPaths.arch} fill={g} />
            <Path d={markPaths.left} fill={a} />
            <Path d={markPaths.right} fill={shade ?? c.markShade} />
          </>
        )}
      </Svg>
    </View>
  );
}

/** Oversized one-colour mark used as a quiet ground on launch and on the share card. */
export function GhostMark({ width, opacity }: { width: number; opacity: number }) {
  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ opacity }}>
      <Svg width={width} height={(width * 716) / 480} viewBox={full}>
        <G fill="#FFFFFF"><Path d={markPaths.arch} /><Path d={markPaths.left} /><Path d={markPaths.right} /></G>
      </Svg>
    </View>
  );
}

/** Launch: the arch rises while the ribbon drops into it. Two layers, so each can move alone. */
export function LaunchMark({ height = 190 }: { height?: number }) {
  const { still } = useTheme();
  const curve = Easing.bezier(...ease);
  const width = (height * 480) / 716;
  return (
    <View style={{ width, height }} accessible accessibilityRole="image" accessibilityLabel="DeenNotes AI">
      <Animated.View entering={still ? undefined : FadeInDown.duration(duration.launchArch).easing(curve).withInitialValues({ transform: [{ translateY: 60 }], opacity: 0 })}>
        <Svg width={width} height={height} viewBox={full}><Path d={markPaths.arch} fill={fixedGold} /></Svg>
      </Animated.View>
      <Animated.View style={{ position: "absolute" }}
        entering={still ? undefined : FadeInUp.delay(duration.launchRibbonDelay).duration(duration.launchRibbon).easing(curve).withInitialValues({ transform: [{ translateY: -300 }], opacity: 0 })}>
        <Svg width={width} height={height} viewBox={full}>
          <Path d={markPaths.left} fill={fixed.launchInk} /><Path d={markPaths.right} fill={fixed.launchShade} />
        </Svg>
      </Animated.View>
    </View>
  );
}
const fixedGold = "#C9A45C";
