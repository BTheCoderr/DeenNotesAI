import { View } from "react-native";
import { fixed } from "../theme/tokens";
import { Text } from "./Text";

/** "DeenNotes AI" as drawn in the approved design: the AI is small, upright and gold. */
export function Wordmark({ ink = fixed.launchInk, gold = fixed.launchGold }: { ink?: string; gold?: string }) {
  return (
    <View accessible accessibilityRole="header" accessibilityLabel="DeenNotes AI" style={{ flexDirection: "row", alignItems: "baseline" }}>
      <Text variant="wordmark" style={{ color: ink }}>DeenNotes</Text>
      <Text variant="wordmark" style={{ color: gold, fontSize: 23, letterSpacing: 0.4, marginLeft: 9 }}>AI</Text>
    </View>
  );
}
