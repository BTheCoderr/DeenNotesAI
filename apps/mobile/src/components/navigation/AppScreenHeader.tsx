import type { ReactNode } from "react";
import { View } from "react-native";

import { IconButton } from "../../design-system/Button";
import { useTheme } from "../../theme/ThemeProvider";
import { PlusButton } from "./PlusButton";

type Props = {
  leading: ReactNode;
  onSettings: () => void;
  settingsLabel?: string;
};

/** Shared header for the four primary tabs. The gear is always the same size and colour. */
export function AppScreenHeader({ leading, onSettings, settingsLabel = "Settings" }: Props) {
  const { gutter } = useTheme();
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingHorizontal: gutter,
        paddingTop: 8,
        minHeight: 52,
      }}
    >
      <View style={{ flex: 1, paddingRight: 8 }}>{leading}</View>
      <PlusButton />
      <IconButton icon="gear" label={settingsLabel} onPress={onSettings} />
    </View>
  );
}
