import type { ReactNode } from "react";
import { View } from "react-native";

import { SettingsPage } from "../../screens/mihrab/SettingsPage";
import { Text } from "../../design-system/Text";

export function SettingsDocScreen({ title, children }: { title: string; children: ReactNode }) {
  return (
    <SettingsPage title={title}>
      <View style={{ gap: 14 }}>{children}</View>
      <Text variant="small" tone="emerald" style={{ marginTop: 28, fontWeight: "600" }}>
        DeenNotes — private-first reflection and Qur&apos;an tools.
      </Text>
    </SettingsPage>
  );
}

export function P({ children }: { children: ReactNode }) {
  return <Text variant="secondary">{children}</Text>;
}

export function Q({ children }: { children: ReactNode }) {
  return (
    <Text variant="subheading" accessibilityRole="header">
      {children}
    </Text>
  );
}