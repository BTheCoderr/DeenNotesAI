import { useRouter } from "expo-router";
import { useState } from "react";
import { View } from "react-native";

import { usePrayerToday } from "../../api/hooks/usePrayerToday";
import { Button, IconButton } from "../../design-system/Button";
import { NoteInput } from "../../design-system/Fields";
import { Row, Section } from "../../design-system/Row";
import { Text } from "../../design-system/Text";
import { useCompanion } from "../../hooks/useCompanion";
import { useJourneyNow, useRamadanSeason } from "../../hooks/useJourneys";
import type { Panel } from "../../lib/journeys/content";
import { formatPrayerClock } from "../../lib/prayer/prayer-display";
import type { RamadanCompanionState } from "../../lib/ramadan/companion-storage";
import { nextFastTime, timeLeft } from "../../lib/ramadan/next-fast-time";
import { useRestMode } from "../RestMode";

const CHECKS = [
  { id: "times", title: "Check the prayer times for my city", href: "/(tabs)/prayer" },
  { id: "sleep", title: "Protect sleep before Fajr" },
  { id: "quran", title: "Choose a quiet Quran window", href: "/ramadan-prep" },
  { id: "health", title: "Ask a doctor first if fasting could affect my health" },
  { id: "meals", title: "Plan a few simple meals" },
  { id: "charity", title: "Set aside a charity intention, if I want one" },
] as const;

type Props = { panels: readonly Panel[]; owner: string | null };

/** The parts of a seasonal journey that are more than writing. They read and change the plan someone already has. */
export function JourneyPanels({ panels, owner }: Props) {
  const { plan, change } = useCompanion(owner);
  return (
    <>
      {panels.map((panel) => {
        if (panel === "fasting") return <Fasting key={panel} plan={plan} />;
        if (panel === "saved") return <Saved key={panel} />;
        if (!plan) return null;
        const props = { plan, change };
        return panel === "prepare" ? <Prepare key={panel} {...props} /> : panel === "duas" ? <Duas key={panel} {...props} /> : <Carry key={panel} {...props} />;
      })}
    </>
  );
}

type Edit = { plan: RamadanCompanionState; change: ReturnType<typeof useCompanion>["change"] };

function Prepare({ plan, change }: Edit) {
  const router = useRouter();
  return (
    <>
      <Section title="Your checklist" top={30}>
        {CHECKS.map((item, index) => (
          <Row key={item.id} first={index === 0} kind="switch" title={item.title} value={Boolean(plan.checklist[item.id])} onPress={() => void change((now) => ({ checklist: { ...now.checklist, [item.id]: !now.checklist[item.id] } }))} />
        ))}
        <Text variant="small" style={{ marginTop: 8 }}>Only what helps you. Leave out the rest.</Text>
      </Section>
      <Section title="Your Quran goal" top={30}>
        <Line label="How many ayahs you hope to read" placeholder="A number, if you like one" value={plan.quranGoalAyahs ? String(plan.quranGoalAyahs) : ""} keyboardType="number-pad" onSave={(value) => void change(() => ({ quranGoalAyahs: Number(value.replace(/\D/g, "")) || null }))} />
        <Row title="Set a reading time" sub="Minutes and time of day" onPress={() => router.push("/ramadan-prep")} />
      </Section>
      <Lines title="Your intentions" field="intentions" label="An intention" placeholder="What you hope for this month" action="Add intention" plan={plan} change={change} />
      <Duas plan={plan} change={change} />
      <Section title="Giving, if you like" top={30}>
        <Line label="A charity goal" placeholder="Optional, and only you see it" value={plan.charityGoal} limit={160} onSave={(charityGoal) => void change(() => ({ charityGoal }))} />
      </Section>
    </>
  );
}

const Duas = (props: Edit) => <Lines title="Your duas" field="duas" label="A dua to keep" placeholder="In your own words" action="Add dua" {...props} />;

function Lines({ title, field, label, placeholder, action, plan, change }: Edit & { title: string; field: "duas" | "intentions"; label: string; placeholder: string; action: string }) {
  const router = useRouter();
  const [text, setText] = useState("");
  const words = text.trim();
  return (
    <Section title={title} top={30}>
      {plan[field].map((item) => (
        <View key={item} style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <Text variant="body" style={{ flex: 1, paddingVertical: 8 }}>{item}</Text>
          <IconButton icon="close" iconSize={18} label={`Remove, ${item.slice(0, 40)}`} onPress={() => void change((now) => ({ [field]: now[field].filter((row) => row !== item) }))} />
        </View>
      ))}
      <NoteInput label={label} placeholder={placeholder} minHeight={56} maxLength={1000} value={text} onChangeText={setText} />
      <Button kind="quiet" label={action} disabled={!words} onPress={() => void change((now) => ({ [field]: now[field].includes(words) ? now[field] : [...now[field], words] })).then((saved) => saved && setText(""))} style={{ marginTop: 10 }} />
      {field === "duas" && plan.duas.length ? <Button kind="text" label="See them in Reflections" onPress={() => router.navigate("/(tabs)/reflect?show=dua")} /> : null}
    </Section>
  );
}

/** One private line, saved when someone leaves it. */
function Line({ label, value, limit = 280, onSave, ...input }: { label: string; placeholder: string; value: string; limit?: number; keyboardType?: "number-pad"; onSave: (value: string) => void }) {
  const [text, setText] = useState<string | null>(null);
  return (
    <View style={{ marginBottom: 12 }}>
      <Text variant="rowTitle" style={{ marginBottom: 8 }}>{label}</Text>
      <NoteInput {...input} label={label} minHeight={52} maxLength={limit} value={text ?? value} onChangeText={setText} onBlur={() => text !== null && text.trim() !== value && onSave(text.trim())} />
    </View>
  );
}

function Fasting({ plan }: { plan: RamadanCompanionState | null }) {
  const router = useRouter();
  const rest = useRestMode();
  const now = useJourneyNow();
  const { data } = usePrayerToday();
  const { days, startMs } = useRamadanSeason();
  const today = data?.ok ? data : null;
  const next = nextFastTime(days, startMs, now);
  const clock = next ? formatPrayerClock(next.at, today?.timezone) : null;
  return (
    <Section title={rest.paused ? "Your Ramadan" : "Your fasting times"} top={30}>
      {rest.paused ? (
        <Text variant="secondary" style={{ marginBottom: 6 }}>Rest mode is on, so there are no fasting times here. The rest of the month is still yours.</Text>
      ) : next && clock ? (
        <View accessible accessibilityLabel={`${next.name} at ${clock.time} ${clock.period}, in ${timeLeft(next.at - now)}`} style={{ marginBottom: 6 }}>
          <Text variant="prayerTime">{clock.time} {clock.period}</Text>
          <Text variant="secondary">{next.name}, in {timeLeft(next.at - now)}</Text>
        </View>
      ) : (
        <Text variant="secondary" style={{ marginBottom: 6 }}>{today ? "The countdown begins when Ramadan does on your prayer calendar." : "Choose your city and your local times appear here."}</Text>
      )}
      {plan?.quranGoalAyahs ? <Text variant="secondary" style={{ marginBottom: 6 }}>Your Quran goal: {plan.quranGoalAyahs} ayahs</Text> : null}
      <Row title="Your Ramadan plan" sub="Goals, intentions and the full countdown" onPress={() => router.push("/ramadan")} />
      <Row title="Prayer times" sub={today ? "Today and the days ahead" : "Choose your city"} onPress={() => router.push("/(tabs)/prayer")} />
      <Row title="Reminders" sub="Off unless you want them" onPress={() => router.push("/settings/prayer")} />
      <Text variant="small" style={{ marginTop: 8 }}>These dates are calculated and can differ from local moon sighting. Follow your community. If your community is a day ahead or behind, you can correct the Hijri date in Prayer settings.</Text>
    </Section>
  );
}

function Saved() {
  const router = useRouter();
  return (
    <Section title="What you saved" top={30}>
      <Row first title="Your bookmarks" sub="Ayahs you marked to come back to" onPress={() => router.navigate("/(tabs)/reflect?show=bookmark")} />
      <Row title="Your ayah reflections" onPress={() => router.navigate("/(tabs)/reflect?show=ayah")} />
      <Row title="Open the Quran" onPress={() => router.navigate("/(tabs)/quran")} />
    </Section>
  );
}

function Carry({ plan, change }: Edit) {
  const router = useRouter();
  return (
    <>
      <Section title="To carry forward" top={30}>
        <Line label="One goal for ordinary weeks" placeholder="Small enough for a busy day" value={plan.carryForwardGoal} onSave={(carryForwardGoal) => void change(() => ({ carryForwardGoal }))} />
        <Row title="Continue reading" sub="Your place in the Quran is kept" onPress={() => router.navigate("/(tabs)/quran")} />
      </Section>
      <Section title="Shawwal, if you like" top={30}>
        <Line label="Your plans for Shawwal" placeholder="Optional" limit={500} value={plan.shawwalPlan} onSave={(shawwalPlan) => void change(() => ({ shawwalPlan }))} />
      </Section>
      {plan.intentions.length || plan.duas.length ? (
        <Section title="What you hoped for" top={30}>
          {[...plan.intentions, ...plan.duas].map((item) => <Text key={item} variant="body" style={{ paddingVertical: 6 }}>{item}</Text>)}
        </Section>
      ) : null}
    </>
  );
}
