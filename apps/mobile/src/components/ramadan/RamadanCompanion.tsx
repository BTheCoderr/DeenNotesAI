import type { UseQueryResult } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { type ComponentProps, useEffect, useMemo, useState } from "react";
import { AppState, View } from "react-native";

import type { PrayerRamadanResponse, PrayerTodayPayload } from "../../api/types";
import { Button, IconButton } from "../../design-system/Button";
import { NoteInput } from "../../design-system/Fields";
import { Mark } from "../../design-system/Mark";
import { Row, Section } from "../../design-system/Row";
import { Text } from "../../design-system/Text";
import { useMobileSession } from "../../hooks/useMobileSession";
import { ShareSheet } from "../share/ShareSheet";
import { FadeInView } from "../FadeInView";
import { useRestMode } from "../RestMode";
import { readContinueReading } from "../../lib/quran-continue-reading";
import {
  EMPTY_RAMADAN_COMPANION,
  readRamadanCompanion,
  writeRamadanCompanion,
  type RamadanCompanionState,
} from "../../lib/ramadan/companion-storage";
import { epochFromIso, ramadanDaysFromCalendar } from "../../lib/ramadan/days";
import {
  developmentDateOverride,
  resolveRamadanSeason,
  type RamadanSeason,
} from "../../lib/ramadan/season-engine";
import { ramadanCountdownFact } from "../../lib/ramadan/share-countdown";
import { readReflectionLibrary } from "../../lib/reflection-library";
import { formatPrayerClock, formatPrayerClockLabel } from "../../lib/prayer/prayer-display";
import { useTheme } from "../../theme/ThemeProvider";

const PREP_CHECKS = [
  { id: "sleep", label: "Protect sleep before Fajr" },
  { id: "quran", label: "Choose a quiet Quran window" },
  { id: "charity", label: "Set aside a charity intention" },
] as const;

const DATE_PREVIEWS: { id: string; label: string; month: number; day: number }[] = [
  { id: "before", label: "Before Ramadan · 15 Sha’ban", month: 8, day: 15 },
  { id: "during", label: "During Ramadan · day 10", month: 9, day: 10 },
  { id: "lastTen", label: "Last ten nights · day 25", month: 9, day: 25 },
  { id: "eid", label: "Eid · 1 Shawwal", month: 10, day: 1 },
  { id: "post", label: "After Ramadan · 12 Shawwal", month: 10, day: 12 },
  { id: "prepareNext", label: "Toward the next Ramadan · Dhu al-Qi’dah", month: 11, day: 5 },
];

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

type Props = { today: PrayerTodayPayload | null; query: UseQueryResult<PrayerRamadanResponse>; now?: number };

/** A new copy for each account, so what one person typed can never be saved for the next. */
export function RamadanCompanion(props: Props) {
  const auth = useMobileSession();
  if (!auth.ready) return null;
  const owner = auth.session?.user.id ?? null;
  return <Companion key={owner ?? "guest"} owner={owner} {...props} />;
}

function Companion({ owner, today, query }: Props & { owner: string | null }) {
  const router = useRouter();
  const { c } = useTheme();
  const rest = useRestMode();
  const [companion, setCompanion] = useState<RamadanCompanionState>(EMPTY_RAMADAN_COMPANION);
  const [intention, setIntention] = useState("");
  const [dua, setDua] = useState("");
  const [sharing, setSharing] = useState<Omit<ComponentProps<typeof ShareSheet>, "onClose"> | null>(null);
  const [datePreview, setDatePreview] = useState<string | null>(null);
  const [continueLabel, setContinueLabel] = useState<string | null>(null);
  const [reflectionTitles, setReflectionTitles] = useState<string[]>([]);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    void readRamadanCompanion(owner).then(setCompanion);
    void readContinueReading(owner).then((reading) => {
      setContinueLabel(reading ? `${reading.surahId}:${reading.ayah}` : null);
    });
    void readReflectionLibrary(owner).then((rows) => {
      setReflectionTitles(rows.slice(0, 3).map((row) => row.title).filter(Boolean));
    });
  }, [owner]);

  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | undefined;
    const start = () => {
      if (timer) clearInterval(timer);
      if (AppState.currentState !== "active") return;
      setNow(Date.now());
      timer = setInterval(() => setNow(Date.now()), 1000);
    };
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") start();
      else if (timer) {
        clearInterval(timer);
        timer = undefined;
      }
    });
    start();
    return () => {
      if (timer) clearInterval(timer);
      sub.remove();
    };
  }, []);

  const calendarDays = query.data && "ok" in query.data && query.data.ok ? query.data.days : undefined;
  const eve = query.data && "ok" in query.data && query.data.ok ? query.data.eve : undefined;
  const preview = developmentDateOverride(
    __DEV__,
    DATE_PREVIEWS.find((item) => item.id === datePreview)?.month ?? null,
    DATE_PREVIEWS.find((item) => item.id === datePreview)?.day ?? null,
  );
  const hijriMonth = preview?.hijriMonth ?? today?.hijriMonthNum ?? null;
  const hijriDay = preview?.hijriDay ?? (today?.hijriDay ? Number(today.hijriDay) : null);
  const hijriYear = today?.hijriYear ? Number(today.hijriYear) : query.data && "ok" in query.data && query.data.ok ? query.data.hijriYear : null;
  const season = useMemo(
    () =>
      resolveRamadanSeason({
        nowMs: now,
        hijriMonth: Number.isFinite(hijriMonth) ? hijriMonth : null,
        hijriDay: Number.isFinite(hijriDay) ? hijriDay : null,
        hijriYear: Number.isFinite(hijriYear) ? hijriYear : null,
        ramadanDays: ramadanDaysFromCalendar(calendarDays),
        ramadanStartMs: epochFromIso(eve?.timingsIso?.Maghrib),
        todayFajrMs: epochFromIso(today?.timingsIso?.Fajr),
        todayMaghribMs: epochFromIso(today?.timingsIso?.Maghrib),
        restMode: rest.paused,
        overrideSeason: null,
      }),
    [calendarDays, eve, hijriDay, hijriMonth, hijriYear, now, rest.paused, today],
  );

  async function save(next: RamadanCompanionState) {
    setCompanion(next);
    await writeRamadanCompanion(owner, next);
  }

  const countdown = season.countdown;
  const clock = countdown ? formatPrayerClock(countdown.targetMs, today?.timezone) : null;
  const countdownCard = ramadanCountdownFact(season, now, today?.timezone);
  const during = season.season === "during" || season.season === "lastTen";
  const after = season.season === "eid" || season.season === "post";

  return (
    <View style={{ gap: 16 }}>
      <FadeInView>
        <View style={{ paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: c.line, gap: 8, alignItems: "center" }}>
          <Mark height={56}  />
          <Text variant="small" tone="goldText">
            {season.certain ? seasonTitle(season.season) : "Calendar needs a clearer reading"}
          </Text>
          <Text variant="heading" center>
            {heroLine(season.season, season.ramadanDay, countdown?.days ?? null)}
          </Text>
          {countdown ? (
            <View
              accessible
              accessibilityLabel={`${countdown.days} days, ${countdown.hours} hours, ${countdown.minutes} minutes remaining`}
              style={{ flexDirection: "row", gap: 14, paddingVertical: 4 }}
            >
              <CountdownUnit value={countdown.days} label="Days" />
              <CountdownUnit value={countdown.hours} label="Hours" />
              <CountdownUnit value={countdown.minutes} label="Minutes" />
              {countdown.days === 0 ? <CountdownUnit value={countdown.seconds} label="Seconds" /> : null}
            </View>
          ) : (
            <Text variant="secondary" center>
              A live countdown appears when local prayer times are available.
            </Text>
          )}
          {clock ? (
            <Text variant="secondary">
              {countdown?.label}, {clock.time} {clock.period}
            </Text>
          ) : null}
          {season.startDate ? <Text variant="secondary">Expected to begin around {season.startDate}</Text> : null}
          <Text variant="small" center>
            {season.moonSightingNote}
          </Text>
          {countdownCard ? <Button kind="text" icon="share" label="Share the countdown" onPress={() => setSharing({ title: "Share the countdown", fact: countdownCard })} /> : null}
        </View>
      </FadeInView>

      {query.isLoading ? <Text variant="secondary">Loading the Ramadan calendar…</Text> : null}
      {query.error || (query.data && "ok" in query.data && !query.data.ok) ? (
        <Text variant="secondary">Ramadan dates could not be confirmed. Prayer times for today still follow your saved location.</Text>
      ) : null}

      {rest.paused ? (
        <Text variant="secondary">Rest mode is on. Nothing here asks you to record fasting or worship.</Text>
      ) : null}

      {season.season === "before" || season.season === "prepareNext" ? (
        <Section title="Preparation" top={4}>
          {PREP_CHECKS.map((item, index) => (
            <Row
              key={item.id}
              first={index === 0}
              kind="switch"
              title={item.label}
              value={Boolean(companion.checklist[item.id])}
              onPress={() =>
                void save({
                  ...companion,
                  checklist: { ...companion.checklist, [item.id]: !companion.checklist[item.id] },
                })
              }
            />
          ))}
          <NoteInput
            minHeight={52}
            label="Quran completion goal in ayahs"
            placeholder="How many ayahs you hope to read"
            keyboardType="number-pad"
            value={companion.quranGoalAyahs ? String(companion.quranGoalAyahs) : ""}
            onChangeText={(value) => {
              const n = Number(value);
              void save({ ...companion, quranGoalAyahs: Number.isFinite(n) && n > 0 ? Math.trunc(n) : null });
            }}
          />
          <NoteInput
            minHeight={52}
            label="Optional charity goal"
            placeholder="A charity intention, if you like"
            value={companion.charityGoal}
            onChangeText={(charityGoal) => setCompanion({ ...companion, charityGoal })}
            onBlur={() => void save(companion)}
          />
          <NoteInput
            minHeight={52}
            label="Optional charity note"
            placeholder="A note on charity"
            value={companion.charityNote}
            onChangeText={(charityNote) => setCompanion({ ...companion, charityNote })}
            onBlur={() => void save(companion)}
          />
          <Button label="Create my Ramadan plan" onPress={() => router.push("/ramadan-prep")} />
        </Section>
      ) : null}

      {during ? (
        <Section title={season.season === "lastTen" ? "Last ten nights" : "This Ramadan day"} top={4}>
          <Text variant="secondary">
            {season.ramadanDay ? `Day ${season.ramadanDay}` : "Day unavailable"}
            {season.ramadanLength ? ` of ${season.ramadanLength}` : ""}
          </Text>
          {season.season === "lastTen" ? (
            <Text variant="secondary">
              {season.lastTenRemaining != null
                ? `${season.lastTenRemaining} night${season.lastTenRemaining === 1 ? "" : "s"} remain on this calculated calendar.`
                : "Remaining nights cannot be calculated yet."}{" "}
              This does not identify Laylat al-Qadr.
            </Text>
          ) : null}
          {today ? (
            <Text variant="secondary">
              Fajr {formatPrayerClockLabel(today.timings.Fajr, today.timingsIso?.Fajr, today.timezone)}, Maghrib {formatPrayerClockLabel(today.timings.Maghrib, today.timingsIso?.Maghrib, today.timezone)}
            </Text>
          ) : null}
          <Text variant="secondary">
            {continueLabel ? `Quran progress: last read ${continueLabel}.` : "Quran progress appears after you open a surah."}
            {companion.quranGoalAyahs ? ` Your optional goal is ${companion.quranGoalAyahs} ayahs.` : ""}
          </Text>
          {companion.charityGoal ? <Text variant="secondary">Charity goal: {companion.charityGoal}</Text> : null}
          {!rest.paused ? (
            <NoteInput
              label="Optional fasting journal"
              placeholder="Only if you want to write"
              value={companion.fastingJournal}
              onChangeText={(fastingJournal) => setCompanion({ ...companion, fastingJournal })}
              onBlur={() => void save(companion)}
              minHeight={88}
            />
          ) : null}
          <NoteInput
            minHeight={52}
            label="Taraweeh notes"
            placeholder="Optional"
            value={companion.taraweehNotes}
            onChangeText={(taraweehNotes) => setCompanion({ ...companion, taraweehNotes })}
            onBlur={() => void save(companion)}
          />
          {season.season === "lastTen" ? (
            <Row title="Reminders" sub="Suhoor, iftar and the five prayers" onPress={() => router.push("/settings/prayer")} />
          ) : null}
        </Section>
      ) : null}

      {after ? (
        <Section title="Ramadan recap" top={4}>
          <Text variant="secondary">Keep what you saved. Continue only if it helps.</Text>
          {companion.intentions.length ? (
            companion.intentions.map((item) => (
              <Text key={item} variant="secondary">
                {item}
              </Text>
            ))
          ) : (
            <Text variant="secondary">No saved intentions yet.</Text>
          )}
          {companion.quranGoalAyahs ? <Text variant="secondary">Quran goal: {companion.quranGoalAyahs} ayahs</Text> : null}
          {companion.charityGoal ? <Text variant="secondary">Charity goal: {companion.charityGoal}</Text> : null}
          {companion.fastingJournal ? <Text variant="secondary">A fasting journal entry is saved on this device.</Text> : null}
          {companion.taraweehNotes ? <Text variant="secondary">Taraweeh notes are saved on this device.</Text> : null}
          {reflectionTitles.length ? (
            reflectionTitles.map((title) => (
              <Text key={title} variant="secondary">
                {title}
              </Text>
            ))
          ) : (
            <Text variant="secondary">Saved reflections stay in Reflect.</Text>
          )}
          <NoteInput
            minHeight={52}
            label="Carry-forward goal"
            placeholder="Optional"
            value={companion.carryForwardGoal}
            onChangeText={(carryForwardGoal) => setCompanion({ ...companion, carryForwardGoal })}
            onBlur={() => void save(companion)}
          />
          <NoteInput
            minHeight={52}
            label="Optional Shawwal planner"
            placeholder="A plan you choose"
            value={companion.shawwalPlan}
            onChangeText={(shawwalPlan) => setCompanion({ ...companion, shawwalPlan })}
            onBlur={() => void save(companion)}
          />
          <Button kind="quiet" label="Prepare for the next Ramadan" onPress={() => router.push("/ramadan-prep")} />
        </Section>
      ) : null}

      <Section title="Intentions and duas" top={4}>
        {companion.intentions.map((item) => (
          <Text key={item} variant="secondary">
            {item}
          </Text>
        ))}
        <NoteInput label="Add an intention" value={intention} onChangeText={setIntention} placeholder="Optional" />
        <Button
          kind="quiet"
          label="Save intention"
          onPress={() => {
            const text = intention.trim();
            if (!text) return;
            setIntention("");
            void save({ ...companion, intentions: [...companion.intentions, text] });
          }}
        />
        {companion.duas.map((item) => (
          <View key={item} style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <Text variant="secondary" style={{ flex: 1 }}>
              {item}
            </Text>
            <IconButton icon="share" iconSize={20} label={`Share this dua, ${item.slice(0, 40)}`} onPress={() => setSharing({ title: "Share a dua", words: item, wordsLabel: "A dua I wrote down" })} />
          </View>
        ))}
        <NoteInput label="Add a dua" value={dua} onChangeText={setDua} placeholder="A dua you want to remember" />
        <Button
          kind="quiet"
          label="Save dua"
          onPress={() => {
            const text = dua.trim();
            if (!text) return;
            setDua("");
            void save({ ...companion, duas: companion.duas.includes(text) ? companion.duas : [...companion.duas, text] });
          }}
        />
      </Section>

      <Row
        first
        title={continueLabel ? `Continue reading ${continueLabel}` : "Open the Quran"}
        onPress={() => {
          const [surah, ayah] = (continueLabel ?? "").split(":");
          if (surah && ayah) router.push(`/quran/${surah}?ayahStart=${ayah}&mode=continueReading`);
          else router.push("/(tabs)/quran");
        }}
      />
      <Row title="Share a Ramadan card" sub="Al-Baqarah 2:185, about the month of Ramadan" onPress={() => setSharing({ title: "Share a Ramadan card", verse: "2:185" })} />
      <Row title="Write a reflection" sub="Your draft stays if you leave" onPress={() => router.push("/compose/plain_note")} />

      {__DEV__ ? (
        <Section title="Development date preview" top={8}>
          <Text variant="small">These date overrides stay off in production builds.</Text>
          {DATE_PREVIEWS.map((item, index) => (
            <Row
              key={item.id}
              first={index === 0}
              kind="choice"
              title={item.label}
              selected={datePreview === item.id}
              onPress={() => setDatePreview(item.id)}
            />
          ))}
          <Row title="Use the real calendar" selected={datePreview == null} kind="choice" onPress={() => setDatePreview(null)} />
        </Section>
      ) : null}
      {sharing ? <ShareSheet {...sharing} onClose={() => setSharing(null)} /> : null}
    </View>
  );
}

function CountdownUnit({ value, label }: { value: number; label: string }) {
  return (
    <View style={{ alignItems: "center", minWidth: 64 }}>
      <Text variant="prayerTime">{label === "Days" ? String(value) : pad(value)}</Text>
      <Text variant="small">{label}</Text>
    </View>
  );
}

function seasonTitle(season: RamadanSeason): string {
  if (season === "before") return "Before Ramadan";
  if (season === "during") return "Ramadan";
  if (season === "lastTen") return "Last ten nights";
  if (season === "eid") return "Eid";
  if (season === "post") return "After Ramadan";
  if (season === "prepareNext") return "Toward the next Ramadan";
  return "Ramadan";
}

function heroLine(season: RamadanSeason, day: number | null, days: number | null): string {
  if (season === "before" || season === "prepareNext") return days != null ? `${days} days remaining` : "Preparing for Ramadan";
  if (season === "during" || season === "lastTen") return day ? `Ramadan day ${day}` : "Ramadan";
  if (season === "eid") return "Eid Mubarak";
  if (season === "post") return "Carry forward what you saved";
  return "Ramadan dates are not confirmed";
}
