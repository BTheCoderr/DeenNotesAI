import { PressScale } from "../../design-system/Pressable";
import { Text } from "../../design-system/Text";
import { usePremium } from "../../hooks/usePremium";
import { useTheme } from "../../theme/ThemeProvider";
import { radius } from "../../theme/tokens";

/** A quiet, steady way to Plus on the main tabs. It opens only when tapped, and is gone once someone has Plus. */
export function PlusButton() {
  const { c } = useTheme();
  const { isPremium, isHydrated, purchasesAvailable, openPaywall } = usePremium();
  if (!purchasesAvailable || !isHydrated || isPremium) return null;
  return (
    <PressScale accessibilityRole="button" accessibilityLabel="DeenNotes Plus" accessibilityHint="Shows what Plus adds" hitSlop={{ top: 6, bottom: 6, left: 6, right: 2 }}
      onPress={() => openPaywall("general")}
      style={{ minHeight: 32, paddingHorizontal: 14, borderRadius: radius.pill, borderWidth: 1, borderColor: c.gold, alignItems: "center", justifyContent: "center" }}>
      <Text variant="small" tone="goldText" style={{ fontWeight: "600" }}>Plus</Text>
    </PressScale>
  );
}
