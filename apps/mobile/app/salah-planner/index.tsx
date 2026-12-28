import { RestMode, useRestMode } from "../../src/components/RestMode";
import { Button } from "../../src/design-system/Button";
import { NoteInput, SearchField } from "../../src/design-system/Fields";
import { PlannerSection, PlannerTask } from "../../src/design-system/Prayer";
import { ErrorNote, Skeleton } from "../../src/design-system/Status";
import { Text as MihrabText } from "../../src/design-system/Text";
import { useTheme } from "../../src/theme/ThemeProvider";
import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

import { usePrayerToday } from "../../src/api/hooks/usePrayerToday";
import type { PrayerName } from "../../src/api/types";
import { ScreenErrorBoundary } from "../../src/components/ScreenErrorBoundary";
import {
  REFLECTION_PROMPT,
  REFLECTION_PROMPT_LEARNING,
  REFLECTION_SLOT,
  SALAH_SLOT_ORDER,
  SLOT_DISPLAY,
  type SalahPlannerDay,
  type SalahSlotId,
} from "../../src/contracts/salah-planner";
import { readLearningMode } from "../../src/lib/learning-mode-storage";
import {
  addSalahPlannerTask,
  readSalahPlannerDay,
  removeSalahPlannerTask,
  toggleSalahPlannerTask,
  updateSalahPlannerReflection,
} from "../../src/lib/salah-planner-storage";
import { spacing } from "../../src/theme";

const SLOT_TO_TIMING: Record<SalahSlotId, PrayerName> = {
  fajr: "Fajr",
  dhuhr: "Dhuhr",
  asr: "Asr",
  maghrib: "Maghrib",
  isha: "Isha",
};

export default function SalahPlannerScreen() {
  return (
    <ScreenErrorBoundary scope="salah-planner">
      <SalahPlannerInner />
    </ScreenErrorBoundary>
  );
}

function SalahPlannerInner() {
  const { c, gutter } = useTheme();
  const rest = useRestMode();
  const canMark = rest.ready && !rest.paused && !rest.busy;
  const insets = useSafeAreaInsets();
  const { data: prayerData, isLoading: prayerLoading } = usePrayerToday();
  const [day, setDay] = useState<SalahPlannerDay | null>(null);
  const [learningMode, setLearningMode] = useState(false);
  const [drafts, setDrafts] = useState<Record<SalahSlotId, string>>({
    fajr: "",
    dhuhr: "",
    asr: "",
    maghrib: "",
    isha: "",
  });

  const reload = useCallback(async () => {
    const [planner, lm] = await Promise.all([readSalahPlannerDay(), readLearningMode()]);
    setDay(planner);
    setLearningMode(lm.enabled);
  }, []);

  useFocusEffect(
    useCallback(() => {
      void reload();
    }, [reload]),
  );

  const prayerPayload =
    prayerData && "ok" in prayerData && prayerData.ok ? prayerData : null;
  const timings = prayerPayload?.timings ?? null;
  const nextPrayer = prayerPayload?.schedule.nextPrayer ?? null;
  const currentPrayer = prayerPayload?.schedule.currentPrayer ?? null;

  async function onAddTask(slot: SalahSlotId) {
    const text = drafts[slot];
    if (!text.trim()) return;
    const next = await addSalahPlannerTask(slot, text);
    setDay(next);
    setDrafts((d) => ({ ...d, [slot]: "" }));
  }

  async function onToggle(slot: SalahSlotId, taskId: string) {
    const next = await toggleSalahPlannerTask(slot, taskId);
    setDay(next);
  }

  async function onRemove(slot: SalahSlotId, taskId: string) {
    const next = await removeSalahPlannerTask(slot, taskId);
    setDay(next);
  }

  function onReflectionDraft(text: string) {
    setDay((d) => (d ? { ...d, reflection: text } : d));
  }

  async function persistReflection() {
    if (!day) return;
    await updateSalahPlannerReflection(day.reflection);
  }

  const reflectionPrompt = learningMode ? REFLECTION_PROMPT_LEARNING : REFLECTION_PROMPT;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }} edges={["bottom", "left", "right"]}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        keyboardVerticalOffset={88}
      >
        <ScrollView
          contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 28) + spacing.xl, gap: 12 }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={{ paddingHorizontal: gutter, marginBottom: spacing.md }}>
            <MihrabText variant="title">Salah plan</MihrabText>
            <MihrabText variant="secondary" style={{ marginTop: 6 }}>
              {learningMode
                ? "Shape your day around the five daily prayers — one small step at a time."
                : "Organise today's intentions around the five daily prayers."}
            </MihrabText>
            {currentPrayer || nextPrayer ? (
              <MihrabText variant="small" style={{ marginTop: 6 }}>
                {currentPrayer ? `Now: ${currentPrayer}` : "Prayer window unavailable"}
                {nextPrayer ? ` · Next: ${nextPrayer}` : ""}
              </MihrabText>
            ) : null}
          </View>

          <RestMode/>
          {prayerLoading ? (
            <View accessibilityRole="progressbar" style={{ paddingHorizontal: gutter, gap: 10, paddingVertical: 12 }}>
              <Skeleton height={72} />
              <MihrabText variant="secondary">Loading prayer windows…</MihrabText>
            </View>
          ) : null}

          {!prayerLoading && !prayerPayload ? (
            <View style={{ paddingHorizontal: gutter }}>
              <ErrorNote>Prayer times are offline — you can still plan tasks. Times appear when connected.</ErrorNote>
            </View>
          ) : null}

          {!day ? (
            <MihrabText variant="secondary" style={{ paddingHorizontal: gutter }}>
              Gathering today&apos;s plan…
            </MihrabText>
          ) : (
            SALAH_SLOT_ORDER.map((slot) => {
              const timingName = SLOT_TO_TIMING[slot];
              const timeLabel = timings?.[timingName] ?? "—";
              const tasks = day.slots[slot];
              const showReflection = slot === REFLECTION_SLOT;

              return (
                <View key={slot} style={{ paddingHorizontal: gutter }}>
                  <PlannerSection prayer={SLOT_DISPLAY[slot]} time={timeLabel}>
                  {tasks.map((task) => (
                    <PlannerTask
                      key={task.id}
                      text={task.text}
                      done={task.done}
                      onToggle={() => {
                        if (canMark) void onToggle(slot, task.id);
                      }}
                      onMore={() => void onRemove(slot, task.id)}
                    />
                  ))}

                  <View style={{ flexDirection: "row", alignItems: "center", gap: 10, marginTop: 8 }}>
                    <View style={{ flex: 1 }}>
                      <SearchField
                        label={`Add task for ${SLOT_DISPLAY[slot]}`}
                        icon={false}
                        value={drafts[slot]}
                        onChangeText={(v) => setDrafts((d) => ({ ...d, [slot]: v }))}
                        placeholder={learningMode ? "A small step for this window…" : "Add a task…"}
                        returnKeyType="done"
                        onSubmitEditing={() => void onAddTask(slot)}
                      />
                    </View>
                    <Button
                      label="Add"
                      kind="quiet"
                      onPress={() => void onAddTask(slot)}
                      style={{ alignSelf: "stretch", paddingHorizontal: 16 }}
                    />
                  </View>

                  {showReflection ? (
                    <View style={{ marginTop: 16, gap: 8 }}>
                      <MihrabText variant="small" tone="goldText" style={{ fontWeight: "700" }}>
                        REFLECTION
                      </MihrabText>
                      <MihrabText variant="quoteOwn">{reflectionPrompt}</MihrabText>
                      <NoteInput
                        label="Salah plan reflection"
                        value={day.reflection}
                        onChangeText={onReflectionDraft}
                        onBlur={() => void persistReflection()}
                        placeholder={
                          learningMode ? "A thought to return to…" : "Write what you want to return to…"
                        }
                        minHeight={100}
                      />
                    </View>
                  ) : null}
                  </PlannerSection>
                </View>
              );
            })
          )}

          <View style={{ paddingHorizontal: gutter, marginTop: 24, gap: 8 }}>
            <MihrabText variant="subheading">First step toward a salah-centered day</MihrabText>
            <MihrabText variant="secondary">
              This planner stays on your device for now. Habits and reminders can anchor here without changing how you
              pray.
            </MihrabText>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

