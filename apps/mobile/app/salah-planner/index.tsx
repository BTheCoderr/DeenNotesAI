import { useFocusEffect, useNavigation, useRouter } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { usePrayerToday } from "../../src/api/hooks/usePrayerToday";
import type { PrayerName } from "../../src/api/types";
import { setRestPaused, useRestMode } from "../../src/components/RestMode";
import { ScreenErrorBoundary } from "../../src/components/ScreenErrorBoundary";
import {
  REFLECTION_PROMPT,
  REFLECTION_PROMPT_LEARNING,
  SALAH_SLOT_ORDER,
  SLOT_DISPLAY,
  type SalahPlannerDay,
  type SalahPlannerTask,
  type SalahSlotId,
} from "../../src/contracts/salah-planner";
import { Button } from "../../src/design-system/Button";
import { HeaderBar } from "../../src/design-system/Chrome";
import { NoteInput } from "../../src/design-system/Fields";
import { PlannerAdd, PlannerSection, PlannerTask } from "../../src/design-system/Prayer";
import { Row, Section } from "../../src/design-system/Row";
import { Sheet } from "../../src/design-system/Sheet";
import { ErrorNote, Skeleton } from "../../src/design-system/Status";
import { Text } from "../../src/design-system/Text";
import { useAutosave } from "../../src/hooks/useAutosave";
import { readLearningMode, writeLearningMode } from "../../src/lib/learning-mode-storage";
import { readMobilePrayerLocationPrefs } from "../../src/lib/mobile-prayer-prefs";
import { safeBack } from "../../src/lib/navigation/safe-back";
import { formatPrayerClockLabel } from "../../src/lib/prayer/prayer-display";
import {
  addSalahPlannerTask,
  placeSalahPlannerTask,
  readSalahPlannerDay,
  removeSalahPlannerTask,
  toggleSalahPlannerTask,
  updateSalahPlannerReflection,
} from "../../src/lib/salah-planner-storage";
import { showToast } from "../../src/lib/toast";
import { markTodayRhythm } from "../../src/lib/today-rhythm-storage";
import { haptic } from "../../src/theme/haptics";
import { useTheme } from "../../src/theme/ThemeProvider";

type Picked = { slot: SalahSlotId; task: SalahPlannerTask; index: number };

export default function SalahPlannerScreen() {
  return (
    <ScreenErrorBoundary scope="salah-planner">
      <Planner />
    </ScreenErrorBoundary>
  );
}

function Planner() {
  const router = useRouter();
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const { c, gutter } = useTheme();
  const rest = useRestMode();
  const { data } = usePrayerToday();
  const prayer = data?.ok ? data : null;
  const [day, setDay] = useState<SalahPlannerDay | null>(null);
  const [learning, setLearning] = useState(false);
  const [hour12, setHour12] = useState<boolean | undefined>();
  const [picked, setPicked] = useState<Picked | null>(null);
  const [shown, setShown] = useState<Picked | null>(null);
  const [failed, setFailed] = useState(false);
  const queue = useRef(Promise.resolve());

  if (picked && picked !== shown) setShown(picked);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      void Promise.all([readSalahPlannerDay(), readLearningMode(), readMobilePrayerLocationPrefs()]).then(([plan, mode, prefs]) => {
        if (!active) return;
        setDay(plan);
        setLearning(mode.enabled);
        setHour12(prefs?.timeFormat === "12" ? true : prefs?.timeFormat === "24" ? false : undefined);
      });
      return () => {
        active = false;
      };
    }, []),
  );

  useEffect(() => {
    if (rest.ready && !rest.paused) void markTodayRhythm("salah").catch(() => {});
  }, [rest.paused, rest.ready]);

  /** One change at a time, so two quick taps never overwrite each other. */
  const run = useCallback((change: () => Promise<SalahPlannerDay>) => {
    queue.current = queue.current
      .then(change)
      .then((next) => {
        setFailed(false);
        setDay((prev) => ({ ...next, reflection: prev?.reflection ?? next.reflection }));
      })
      .catch(() => setFailed(true));
  }, []);

  const reflection = useAutosave(
    useCallback(async (text: string) => {
      const saving = queue.current.then(() => updateSalahPlannerReflection(text));
      queue.current = saving.then(
        () => undefined,
        () => undefined,
      );
      await saving;
    }, []),
  );

  function remove({ slot, task, index }: Picked) {
    setPicked(null);
    run(() => removeSalahPlannerTask(slot, task.id));
    showToast("Removed", () => run(() => placeSalahPlannerTask(slot, task, index)));
  }

  const tasks = day ? SALAH_SLOT_ORDER.flatMap((slot) => day.slots[slot]) : [];
  const left = tasks.filter((task) => !task.done).length;
  const title = !tasks.length ? "Plan around prayer" : left ? "Your day, by prayer" : "All settled";
  const sub = !tasks.length
    ? "Tie one small thing to a prayer, so it has a place to happen."
    : left
      ? "Move what does not fit. Nothing is counted against you."
      : "Nothing left on today’s plan.";

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <HeaderBar title="Salah planner" onBack={() => safeBack(router, navigation, "/(tabs)/prayer")} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: gutter, paddingBottom: insets.bottom + 40 }}>
          {!day || !rest.ready ? (
            <View accessible accessibilityRole="progressbar" accessibilityLabel="Opening your plan" style={{ gap: 18, paddingTop: 8 }}>
              <Skeleton height={36} width="75%" />
              <Skeleton height={90} />
              <Skeleton height={90} />
            </View>
          ) : rest.paused ? (
            <View style={{ alignItems: "center", paddingVertical: 40 }}>
              <Text variant="title" center>
                Paused for now
              </Text>
              <Text variant="secondary" center style={{ marginTop: 10, marginBottom: 20 }}>
                Your plan is kept exactly as it was.
              </Text>
              <Button kind="quiet" label="Turn off rest mode" disabled={rest.busy} onPress={() => setRestPaused(false)} style={{ alignSelf: "stretch" }} />
            </View>
          ) : (
            <>
              <Text variant="title">{title}</Text>
              <Text variant="secondary" style={{ marginTop: 8, marginBottom: 6 }}>
                {sub}
              </Text>
              {failed ? <ErrorNote>That change did not save. Please try again.</ErrorNote> : null}
              {SALAH_SLOT_ORDER.map((slot) => {
                const name = SLOT_DISPLAY[slot] as PrayerName;
                return (
                  <PlannerSection
                    key={slot}
                    prayer={name}
                    time={prayer ? formatPrayerClockLabel(prayer.timings[name], prayer.timingsIso?.[name], prayer.timezone, hour12) : undefined}
                  >
                    {day.slots[slot].map((task, index) => (
                      <PlannerTask
                        key={task.id}
                        text={task.text}
                        done={task.done}
                        onToggle={() => {
                          haptic(task.done ? "selection" : "success");
                          run(() => toggleSalahPlannerTask(slot, task.id));
                        }}
                        onMore={() => setPicked({ slot, task, index })}
                      />
                    ))}
                    <PlannerAdd prayer={name} onAdd={(text) => run(() => addSalahPlannerTask(slot, text))} />
                  </PlannerSection>
                );
              })}
              <Section title={learning ? REFLECTION_PROMPT_LEARNING : REFLECTION_PROMPT}>
                <NoteInput
                  label={learning ? REFLECTION_PROMPT_LEARNING : REFLECTION_PROMPT}
                  placeholder="A line for yourself"
                  value={day.reflection}
                  minHeight={96}
                  scrollEnabled={false}
                  onChangeText={(text) => {
                    setDay((prev) => (prev ? { ...prev, reflection: text } : prev));
                    reflection.change(text);
                  }}
                  onBlur={() => void reflection.flush()}
                />
                <Row
                  first
                  kind="switch"
                  title="Learning mode"
                  sub="Gentler wording if salah is new to you"
                  value={learning}
                  onPress={() => {
                    setLearning(!learning);
                    void writeLearningMode({ enabled: !learning });
                  }}
                />
              </Section>
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
      <Sheet open={picked !== null} title="Move it after" onClose={() => setPicked(null)}>
        {shown ? (
          <>
            <Text variant="secondary" style={{ marginBottom: 6 }}>
              {shown.task.text}
            </Text>
            {SALAH_SLOT_ORDER.map((slot, index) => (
              <Row
                key={slot}
                first={index === 0}
                kind="choice"
                title={SLOT_DISPLAY[slot]}
                selected={slot === shown.slot}
                onPress={() => {
                  if (slot !== shown.slot) run(() => placeSalahPlannerTask(slot, shown.task));
                  setPicked(null);
                }}
              />
            ))}
            <Button kind="destructive" icon="bin" label="Remove" onPress={() => remove(shown)} style={{ marginTop: 12 }} />
          </>
        ) : null}
      </Sheet>
    </View>
  );
}
