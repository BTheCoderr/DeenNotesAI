import { View } from "react-native";
import { fixed } from "../theme/tokens";
import { Text } from "./Text";

/** The name in the approved lettering. */
export function Wordmark({ ink = fixed.launchInk }: { ink?: string }) {
  return (
    <View accessible accessibilityRole="header" accessibilityLabel="DeenNotes">
      <Text variant="wordmark" style={{ color: ink }}>DeenNotes</Text>
    </View>
  );
}
