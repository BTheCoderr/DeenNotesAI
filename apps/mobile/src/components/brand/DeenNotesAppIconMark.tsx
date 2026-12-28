import { View, type StyleProp, type ViewStyle } from "react-native";

import { Mark } from "../../design-system/Mark";

type Props = {
  size?: number;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
};

/** Mihrab Bookmark mark — replaces legacy DN raster in headers. */
export function DeenNotesAppIconMark({
  size = 48,
  style,
  accessibilityLabel = "DeenNotes",
}: Props) {
  return (
    <View
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel}
      style={[{ width: size, height: size, alignItems: "center", justifyContent: "center" }, style]}
    >
      <Mark height={size} />
    </View>
  );
}