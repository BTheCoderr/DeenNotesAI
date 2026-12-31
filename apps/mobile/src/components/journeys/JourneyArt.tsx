import { Image, View } from "react-native";

import { GhostMark, Mark } from "../../design-system/Mark";
import { journeyArt } from "../../lib/journeys/art";
import { fixed, radius } from "../../theme/tokens";

/** The campaign's picture, or the app's own arch until there is one. Decoration only, so it is never read aloud. */
export function JourneyArt({ slug, square = false }: { slug: string; square?: boolean }) {
  const art = journeyArt(slug);
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ aspectRatio: 16 / 9, borderRadius: square ? 0 : radius.card, overflow: "hidden", backgroundColor: fixed.cardBg, alignItems: "center", justifyContent: "center" }}
    >
      {art ? (
        <Image source={art} resizeMode="cover" style={{ width: "100%", height: "100%" }} />
      ) : (
        <>
          <View style={{ position: "absolute", right: -60, top: -50 }}><GhostMark width={280} opacity={0.08} /></View>
          <Mark height={96} page={fixed.cardInk} shade={fixed.launchShade} gold={fixed.launchGold} />
        </>
      )}
    </View>
  );
}
