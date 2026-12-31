import { useNavigation, useRouter, type Href } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { IconButton } from "../src/design-system/Button";
import { Icon } from "../src/design-system/Icon";
import { Row } from "../src/design-system/Row";
import { Text } from "../src/design-system/Text";
import { usePremium } from "../src/hooks/usePremium";
import { safeBack } from "../src/lib/navigation/safe-back";
import { ayahReference } from "../src/lib/quran/surah-names";
import { readContinueReading, type ContinueReadingState } from "../src/lib/quran-continue-reading";
import { useTheme } from "../src/theme/ThemeProvider";
import { columnWidth, fixed, radius, space } from "../src/theme/tokens";

/** Ways to keep something. All but the last work without an account and without AI. */
export default function NewSheetScreen() {
  const router = useRouter();
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const { c, rowGutter: gutter } = useTheme();
  const { isPremium, isHydrated, purchasesAvailable } = usePremium();
  const recordingLocked = purchasesAvailable && isHydrated && !isPremium;
  const [place, setPlace] = useState<ContinueReadingState | null>(null);

  useEffect(() => {
    let alive = true;
    void readContinueReading().then((value) => {
      if (alive) setPlace(value);
    });
    return () => {
      alive = false;
    };
  }, []);

  const close = () => safeBack(router, navigation, "/(tabs)");
  const go = (href: Href) => router.replace(href);
  const lead = (icon: "book" | "pen" | "mark" | "mic" | "scroll") => <Icon name={icon} color={c.goldText} />;

  return (
    <View style={{ flex: 1, justifyContent: "flex-end" }} accessibilityViewIsModal>
      <Pressable style={[StyleSheet.absoluteFill, { backgroundColor: fixed.scrim }]} onPress={close} accessibilityRole="button" accessibilityLabel="Close" />
      <View style={{ width: "100%", maxWidth: columnWidth + 2 * space.gutter, alignSelf: "center", maxHeight: "88%", backgroundColor: c.sheet, borderTopLeftRadius: radius.sheet, borderTopRightRadius: radius.sheet, paddingTop: 22 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: gutter, paddingBottom: 6 }}>
          <Text variant="heading" accessibilityRole="header" style={{ flex: 1 }}>
            What would you like to keep?
          </Text>
          <View style={{ marginRight: -10 }}>
            <IconButton icon="close" label="Close" onPress={close} />
          </View>
        </View>
        <ScrollView style={{ flexGrow: 0 }} contentContainerStyle={{ paddingHorizontal: gutter, paddingBottom: Math.max(insets.bottom, 20) + 8 }}>
          <Row
            first
            title="A thought on an ayah"
            sub={place ? `You stopped at ${ayahReference(place.surahId, place.ayah)}` : "Open the Quran and choose one"}
            leading={lead("book")}
            onPress={() =>
              place ? go(`/quran/${place.surahId}?ayahStart=${place.ayah}&mode=continueReading&reflect=1`) : router.dismissTo("/(tabs)/quran")
            }
          />
          <Row title="A note" sub="Type or paste anything" leading={lead("pen")} onPress={() => go("/compose/plain_note")} />
          <Row title="Something you are grateful for" sub="One small question, any day of the year" leading={lead("mark")} onPress={() => go("/gratitude")} />
          <Row title="A khutbah" sub={recordingLocked ? "Part of Plus. Record it, and mark moments" : "Record it, and mark moments as you listen"} leading={lead("mic")} onPress={() => go("/recordings")} />
          <Row title="A reflection with AI" sub={isPremium ? "Shaped from a few words of yours" : "Shaped from a few words of yours. Five are free with an account"} leading={lead("scroll")} onPress={() => go("/compose/paste_notes")} />
        </ScrollView>
      </View>
    </View>
  );
}
