import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Alert, Pressable, View } from "react-native";
import { useRouter } from "expo-router";

import { emptyPreparation, PREPARATION_AREAS, PREPARATION_COPY, READING_MINUTES, READING_WINDOWS, togglePreparationArea, type PreparationArea, type RamadanPreparation } from "@shared/ramadan-preparation";
import { Button } from "../src/design-system/Button";
import { Row, Section } from "../src/design-system/Row";
import { Text } from "../src/design-system/Text";
import { useMobileSession } from "../src/hooks/useMobileSession";
import { clearRamadanPreparation, readRamadanPreparation, writeRamadanPreparation } from "../src/lib/ramadan-preparation-storage";
import { PushedPage } from "../src/screens/mihrab/PushedPage";
import { useTheme } from "../src/theme/ThemeProvider";

const WINDOW_LABELS = { morning: "Morning", evening: "Evening", flexible: "Flexible" } as const;

export default function RamadanPreparationScreen() {
  const router = useRouter();
  const { c } = useTheme();
  const owner = useMobileSession().session?.user.id ?? null;
  const [plan, setPlan] = useState<RamadanPreparation | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const lock = useRef(false);
  const mounted = useRef(false);
  const load = useCallback(async () => {
    try {
      const saved = await readRamadanPreparation(owner);
      if (mounted.current) {
        setPlan(saved);
        setError(false);
      }
    } catch { if (mounted.current) setError(true); }
  }, [owner]);
  useEffect(() => {
    mounted.current = true;
    let alive = true;
    void readRamadanPreparation(owner)
      .then((saved) => { if (alive) { setPlan(saved); setError(false); } })
      .catch(() => { if (alive) setError(true); });
    return () => { alive = false; mounted.current = false; };
  }, [owner]);
  async function save(next: RamadanPreparation, reset = false) {
    if (lock.current || !plan) return;
    lock.current = true;
    setBusy(true);
    setError(false);
    try {
      if (reset) await clearRamadanPreparation(owner);
      else await writeRamadanPreparation(next, owner);
      if (mounted.current) setPlan(next);
    } catch { if (mounted.current) setError(true); }
    finally {
      lock.current = false;
      if (mounted.current) setBusy(false);
    }
  }
  function openArea(area: PreparationArea) {
    if (area === "quran") router.push("/(tabs)/quran");
    if (area === "salah") router.push("/salah-planner");
    if (area === "reflection") router.push("/(tabs)/reflect");
  }
  function resetPlan() {
    Alert.alert("Clear your plan?", "This removes only the preparation preferences saved on this phone.", [
      { text: "Cancel", style: "cancel" },
      { text: "Clear", style: "destructive", onPress: () => void save(emptyPreparation(), true) },
    ]);
  }
  if (!plan) {
    return (
      <PushedPage title="Ramadan plan" fallback="/ramadan">
        {error ? (
          <>
            <Text variant="secondary">Your plan could not be loaded.</Text>
            <Button label="Try again" onPress={() => { setError(false); void load(); }} />
          </>
        ) : (
          <ActivityIndicator color={c.fill} accessibilityLabel="Loading preparation plan" />
        )}
      </PushedPage>
    );
  }
  return (
    <PushedPage title="Ramadan plan" fallback="/ramadan">
      <Text variant="heading">Prepare at your own pace</Text>
      <Text variant="secondary">Choose what you want to make room for before Ramadan. Your plan stays on this device, and you can change it anytime.</Text>
      <Section title="Focus" top={16}>
        {PREPARATION_AREAS.map((area, index) => {
          const selected = plan.areas.includes(area);
          const copy = PREPARATION_COPY[area];
          return (
            <View key={area}>
              <Row
                first={index === 0}
                kind="switch"
                title={copy.title}
                sub={copy.description}
                value={selected}
                disabled={busy}
                onPress={() => void save(togglePreparationArea(plan, area))}
              />
              {selected ? <Row title={copy.action} onPress={() => openArea(area)} /> : null}
            </View>
          );
        })}
      </Section>
      {plan.areas.includes("quran") ? (
        <Section title="Reading window" top={16}>
          <Text variant="secondary">An intention, not a timer or a requirement.</Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 8 }}>
            {READING_MINUTES.map((minutes) => (
              <Pressable
                key={minutes}
                accessibilityRole="button"
                accessibilityState={{ selected: plan.readingMinutes === minutes, disabled: busy }}
                disabled={busy}
                onPress={() => void save({ ...plan, readingMinutes: plan.readingMinutes === minutes ? null : minutes })}
                style={{ minHeight: 44, paddingHorizontal: 14, borderWidth: 1, borderColor: plan.readingMinutes === minutes ? c.fill : c.line, borderRadius: 22, justifyContent: "center", backgroundColor: plan.readingMinutes === minutes ? c.mint : "transparent" }}
              >
                <Text variant="small">{minutes} min</Text>
              </Pressable>
            ))}
          </View>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 8 }}>
            {READING_WINDOWS.map((window) => (
              <Pressable
                key={window}
                accessibilityRole="button"
                accessibilityState={{ selected: plan.readingWindow === window, disabled: busy }}
                disabled={busy}
                onPress={() => void save({ ...plan, readingWindow: plan.readingWindow === window ? null : window })}
                style={{ minHeight: 44, paddingHorizontal: 14, borderWidth: 1, borderColor: plan.readingWindow === window ? c.fill : c.line, borderRadius: 22, justifyContent: "center", backgroundColor: plan.readingWindow === window ? c.mint : "transparent" }}
              >
                <Text variant="small">{WINDOW_LABELS[window]}</Text>
              </Pressable>
            ))}
          </View>
        </Section>
      ) : null}
      <Section title="Reminders" top={16}>
        <Text variant="secondary">Review prayer reminder settings if you want them. This plan never schedules extra notifications.</Text>
        <Row first title="Review reminders" onPress={() => router.push("/settings/prayer")} />
      </Section>
      {error ? <Text variant="secondary" accessibilityRole="alert">Could not save changes. Your previous plan is kept. Try again.</Text> : null}
      <Button kind="text" label="Clear saved plan" onPress={resetPlan} disabled={busy} />
    </PushedPage>
  );
}
