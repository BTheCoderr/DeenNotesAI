import { useFocusEffect, useNavigation, useRouter } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import { ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { Button } from "../../src/design-system/Button";
import { SearchField } from "../../src/design-system/Fields";
import { Row, Section } from "../../src/design-system/Row";
import { Text } from "../../src/design-system/Text";
import { useMobileSession } from "../../src/hooks/useMobileSession";
import { usePremium } from "../../src/hooks/usePremium";
import { safeBack } from "../../src/lib/navigation/safe-back";
import { readPersonalization, recordSettingVisit } from "../../src/lib/personalization/personalization-storage";
import { SETTINGS_CATALOG, searchSettings } from "../../src/lib/settings-catalog";
import { useTheme } from "../../src/theme/ThemeProvider";

const SECTIONS = [
  "Profile",
  "Membership",
  "Personalization",
  "Worship",
  "Quran",
  "Reflections",
  "Notifications",
  "Privacy",
  "Support",
] as const;

export default function SettingsIndexScreen() {
  const { c, gutter } = useTheme();
  const router = useRouter();
  const navigation = useNavigation();
  const auth = useMobileSession();
  const { isPremium, purchasesAvailable, entitlement } = usePremium();
  const [query, setQuery] = useState("");
  const [recent, setRecent] = useState<string[]>([]);
  const owner = auth.session?.user.id ?? null;

  useFocusEffect(
    useCallback(() => {
      void readPersonalization(owner).then((state) => setRecent(state.recentSettings));
    }, [owner]),
  );

  const results = useMemo(() => searchSettings(query), [query]);
  const email = auth.ready ? auth.session?.user?.email : null;
  const membership =
    entitlement === "unknown"
      ? "Membership status is not confirmed yet"
      : isPremium
        ? "Plus is active"
        : purchasesAvailable
          ? "Free membership"
          : "Purchases are unavailable in this preview";

  function open(id: string, href: string) {
    void recordSettingVisit(owner, id);
    router.push(href as never);
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }} edges={["top", "bottom", "left", "right"]}>
      <View style={{ paddingHorizontal: gutter, paddingTop: 8, paddingBottom: 8, gap: 10 }}>
        <Text variant="title">Settings</Text>
        <SearchField label="Search settings" placeholder="Search settings" value={query} onChangeText={setQuery} />
      </View>
      <ScrollView
        contentContainerStyle={{ paddingHorizontal: gutter, paddingBottom: 16 }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {query.trim() ? (
          <Section title="Results" top={8}>
            {results.length ? (
              results.map((item, index) => (
                <Row key={item.id} first={index === 0} title={item.title} sub={item.subtitle} onPress={() => open(item.id, item.href)} />
              ))
            ) : (
              <Text variant="secondary">No settings match that search.</Text>
            )}
          </Section>
        ) : (
          <>
            {recent.length ? (
              <Section title="Recent" top={8}>
                {recent.map((id, index) => {
                  const item = SETTINGS_CATALOG.find((row) => row.id === id);
                  if (!item) return null;
                  return <Row key={id} first={index === 0} title={item.title} sub={item.subtitle} onPress={() => open(item.id, item.href)} />;
                })}
              </Section>
            ) : null}

            <Section title="Profile" top={recent.length ? 26 : 8}>
              <Row
                first
                title={email ?? "Guest"}
                sub={email ? "Signed in on this device" : "Sign in to sync reflections"}
                onPress={() => open("account", "/settings/account")}
              />
            </Section>

            <Section title="Membership">
              <View style={{ paddingVertical: 12, gap: 4 }}>
                <Text variant="rowTitle">DeenNotes Plus</Text>
                <Text variant="rowSub">{membership}</Text>
              </View>
              <Row first title="Membership" sub="Plans, restore, and status" onPress={() => open("membership", "/settings/membership")} />
            </Section>

            {SECTIONS.filter((section) => section !== "Profile" && section !== "Membership").map((section) => (
              <Section key={section} title={section === "Notifications" ? "Notifications and Live Activities" : section === "Privacy" ? "Privacy and Security" : section}>
                {SETTINGS_CATALOG.filter((item) => item.section === section).map((item, index) => (
                  <Row key={item.id} first={index === 0} title={item.title} sub={item.subtitle} onPress={() => open(item.id, item.href)} />
                ))}
              </Section>
            ))}

            <SetupChecklist />
            {__DEV__ ? (
              <Button kind="text" label="Development tools" onPress={() => router.push("/internal/qa")} style={{ marginTop: 12 }} />
            ) : null}
          </>
        )}
      </ScrollView>
      <View style={{ paddingHorizontal: gutter, paddingTop: 8, paddingBottom: 8, borderTopWidth: 1, borderTopColor: c.line }}>
        <Button label="Done" onPress={() => safeBack(router, navigation, "/(tabs)")} />
      </View>
    </SafeAreaView>
  );
}

function SetupChecklist() {
  const router = useRouter();
  return (
    <Section title="Optional setup">
      <Text variant="secondary">These stay optional. Skip anything that does not help today.</Text>
      <Row first title="Choose a prayer city" onPress={() => router.push("/settings/location")} />
      <Row title="Review appearance" onPress={() => router.push("/settings/appearance")} />
      <Row title="Review reminders" onPress={() => router.push("/settings/notifications")} />
    </Section>
  );
}
