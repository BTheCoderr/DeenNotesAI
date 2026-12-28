import { useCallback } from "react";
import { Alert, Pressable, StyleSheet, View } from "react-native";
import { useNavigation, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import type { NoteModeContract, NoteModeId } from "../src/contracts/note-modes";
import { NOTE_MODE_CONTRACTS } from "../src/contracts/note-modes";
import { Button } from "../src/design-system/Button";
import { Icon, type IconName } from "../src/design-system/Icon";
import { Row } from "../src/design-system/Row";
import { Text } from "../src/design-system/Text";
import { safeBack } from "../src/lib/navigation/safe-back";
import { usePremium } from "../src/hooks/usePremium";
import { fixed, space } from "../src/theme/tokens";
import { useTheme } from "../src/theme/ThemeProvider";

const ICON_BY_MODE: Record<NoteModeId, IconName> = {
  record_khutbah: "mic",
  paste_notes: "list",
  quran_reflection: "book",
  upload_audio: "scroll",
  youtube_lecture: "flag",
  upload_pdf: "scroll",
  personal_reminder: "bell",
};

/** Primary capture paths — polished sheet, same routes & gating as before. */
const PRIMARY: readonly {
  modeId: NoteModeId;
  title: string;
  subtitle: string;
}[] = [
  {
    modeId: "record_khutbah",
    title: "Record a khutbah",
    subtitle: "Save audio on this device",
  },
  {
    modeId: "youtube_lecture",
    title: "YouTube link",
    subtitle: "Lecture or khutbah replay (ingestion in progress)",
  },
  {
    modeId: "upload_audio",
    title: "Upload audio",
    subtitle: "Existing recordings — private-first summaries",
  },
  {
    modeId: "quran_reflection",
    title: "Quran reflection",
    subtitle: "Write about an ayah",
  },
];

const FREE_WRITE = {
  title: "Write a thought",
  subtitle: "Plain note on this device — no AI",
  href: "/compose/plain_note" as const,
};

export default function NewSheetScreen() {
  const router = useRouter();
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const { c, gutter } = useTheme();
  const premium = usePremium();
  const { assertPremiumOrPaywall } = premium;

  const close = useCallback(() => {
    safeBack(router, navigation, "/(tabs)");
  }, [router, navigation]);

  function resolveContract(id: NoteModeId): NoteModeContract | undefined {
    return NOTE_MODE_CONTRACTS.find((m) => m.id === id);
  }

  function onPrimaryPress(item: (typeof PRIMARY)[number]) {
    const contract = resolveContract(item.modeId);
    if (!contract) return;

    if (contract.id === "record_khutbah") {
      if (!premium.isHydrated) return;
      if (!assertPremiumOrPaywall("khutbah_recording")) return;
      router.push("/recording/session");
      return;
    }
    if (contract.comingSoon) {
      Alert.alert(
        `${contract.label} is almost here`,
        "We’re finishing ingestion and privacy safeguards for uploads and links. For now, use Record Khutbah, Paste notes, Quran reflection, or Personal reminder — your heart-work stays private-first on device.",
        [{ text: "OK", style: "default" }],
      );
      return;
    }
    router.push(`/compose/${contract.id}`);
  }

  function onSecondary(id: NoteModeId) {
    const contract = resolveContract(id);
    if (!contract || contract.comingSoon) return;
    router.push(`/compose/${contract.id}`);
  }

  const bottomPad = Math.max(insets.bottom, space.lg);

  return (
    <View style={styles.root} accessibilityViewIsModal>
      <Pressable
        style={[styles.scrim, { backgroundColor: fixed.scrim }]}
        onPress={close}
        accessibilityRole="button"
        accessibilityLabel="Dismiss new note menu"
      />
      <View style={[styles.sheet, { paddingBottom: bottomPad, paddingHorizontal: gutter, backgroundColor: c.sheet, borderColor: c.line }]}>
        <View style={[styles.dragHint, { backgroundColor: c.line }]} accessibilityElementsHidden />
        <Text variant="heading" center>
          New reflection
        </Text>
        <Text variant="secondary" center style={{ marginBottom: 6 }}>
          Choose how you want to capture
        </Text>

        {PRIMARY.map((row, index) => {
          const contract = resolveContract(row.modeId);
          if (!contract || (contract.id !== "record_khutbah" && contract.comingSoon)) return null;
          return (
            <Row
              key={row.modeId}
              first={index === 0}
              title={row.title}
              sub={row.subtitle}
              leading={<Icon name={ICON_BY_MODE[row.modeId]} size={24} color={c.goldText} />}
              onPress={() => onPrimaryPress(row)}
            />
          );
        })}

        <Row
          title={FREE_WRITE.title}
          sub={FREE_WRITE.subtitle}
          leading={<Icon name="pen" size={24} color={c.goldText} />}
          onPress={() => {
            close();
            router.push(FREE_WRITE.href);
          }}
        />

        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10, justifyContent: "center", marginTop: 8 }}>
          <Button kind="quiet" label="Paste notes" onPress={() => onSecondary("paste_notes")} />
          <Button kind="quiet" label="Personal reminder" onPress={() => onSecondary("personal_reminder")} />
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Open saved khutbah recordings"
          onPress={() => router.push("/recordings")}
          style={{ alignItems: "center", paddingVertical: 12 }}
        >
          <Text variant="action" tone="emerald">
            Saved recordings on this device
          </Text>
        </Pressable>

        <View style={{ alignItems: "center", paddingTop: 8 }}>
          <Button kind="quiet" icon="close" label="Close" onPress={close} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: "flex-end" },
  scrim: { ...StyleSheet.absoluteFill },
  sheet: {
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderLeftWidth: StyleSheet.hairlineWidth,
    borderRightWidth: StyleSheet.hairlineWidth,
    paddingTop: space.sm,
    maxHeight: "88%",
    gap: 4,
  },
  dragHint: {
    alignSelf: "center",
    width: 44,
    height: 5,
    borderRadius: 3,
    marginBottom: 10,
    marginTop: space.xs,
  },
});