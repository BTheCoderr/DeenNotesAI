import { CHAPTER_VERSE_COUNTS } from "@shared/chapter-verse-counts";
import { AYAH_NOTE_LIMIT } from "@shared/ayah-note";
import { useFocusEffect, useRouter } from "expo-router";
import { type ComponentRef, useCallback, useEffect, useRef, useState } from "react";
import { Linking, Pressable, View, ScrollView } from "react-native";

import { JourneyArt } from "../../components/journeys/JourneyArt";
import { JourneyPanels } from "../../components/journeys/JourneyPanels";
import { JourneyReminder } from "../../components/journeys/JourneyReminder";
import { ShareJourney } from "../../components/journeys/ShareJourney";
import { ShareSheet } from "../../components/share/ShareSheet";
import { useQuranPlayback } from "../../context/QuranPlaybackContext";
import { Button, IconButton } from "../../design-system/Button";
import { NoteInput } from "../../design-system/Fields";
import { AyahQuote } from "../../design-system/Quran";
import { Row, Section } from "../../design-system/Row";
import { ErrorNote, RibbonTick, Skeleton, StateMessage } from "../../design-system/Status";
import { Text } from "../../design-system/Text";
import { ayahContent } from "../../hooks/useAyah";
import { useJourneyAyah, useJourneyNow, useJourneys, useRamadanMoments } from "../../hooks/useJourneys";
import { REMINDERS_BLOCKED } from "../../hooks/usePrayerReminders";
import { logProductEvent, logProductEventOnce } from "../../lib/analytics/mobile-product-events";
import { readComposeDraft, writeComposeDraft } from "../../lib/compose-draft-storage";
import { journeyDraft, keepJourneyDay } from "../../lib/journeys/keep";
import { canJoin, partName, type Journey } from "../../lib/journeys/registry";
import { saveJourneyAyahs } from "../../lib/journeys/saved-ayahs";
import { beginAgain, join, kept, nextDay, pause, resume, type Run } from "../../lib/journeys/state";
import { editJourneys } from "../../lib/journeys/storage";
import { eventDate, journeyWindow, localSeason } from "../../lib/journeys/window";
import { splitVerse, verseLabel, verseRoute, type VerseKey } from "../../lib/library/verse-links";
import { requestNotificationPermissions } from "../../lib/notifications";
import { localNoteText, readReflectionLibrary, type ReflectionLibraryItem } from "../../lib/reflection-library";
import { showToast } from "../../lib/toast";
import { haptic } from "../../theme/haptics";
import { useTheme } from "../../theme/ThemeProvider";
import { PushedPage } from "./PushedPage";

const DID_NOT_SAVE = "That did not save. Please try again.";
const LIST = "/events" as const;

/** One event page: what it is before joining, one day at a time after, and what was kept at the end. */
export function JourneyScreen({ journey }: { journey: Journey }) {
  const { auth, owner, state, failed, retry } = useJourneys();
  useEffect(() => logProductEventOnce("journey_viewed", journey.slug), [journey.slug]);
  const run = state?.mine[journey.slug]?.current;
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null);
  const toTop = useCallback(() => scroller.current?.scrollTo({ y: 0, animated: false }), []);
  return (
    <PushedPage title="Journey" fallback="/(tabs)" scroller={scroller}>
      {failed ? (
        <StateMessage title="Your journey could not be opened" body="Nothing was changed." action="Try again" onAction={retry} />
      ) : !auth.ready || !state ? (
        <View style={{ gap: 14, marginTop: 20 }}>
          <Skeleton height={60} />
          <Skeleton height={180} />
        </View>
      ) : run ? (
        <Joined key={`${owner ?? "guest"}:${run.joinedAt}`} journey={journey} owner={owner} run={run} past={state.mine[journey.slug].past} clock={state.remind[journey.slug]} toTop={toTop} />
      ) : (
        <Welcome journey={journey} owner={owner} telling={state.tell.includes(journey.slug)} />
      )}
    </PushedPage>
  );
}

/** Said about someone's own calendar, never about the campaign. */
function SeasonNote({ journey }: { journey: Journey }) {
  const season = localSeason(journey, useRamadanMoments(Boolean(journey.season)));
  if (!journey.season) return null;
  const day = (ms: number) => new Date(ms).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", timeZone: season!.timeZone });
  return (
    <Text variant="small" style={{ marginTop: 6 }}>
      {season ? `On your prayer calendar this runs from the evening of ${day(season.from)} to ${day(season.to)}. ` : ""}Calculated dates can differ from local moon sighting. Follow your community.
    </Text>
  );
}

function Welcome({ journey, owner, telling }: { journey: Journey; owner: string | null; telling: boolean }) {
  const router = useRouter();
  const { c } = useTheme();
  const now = useJourneyNow();
  const moments = useRamadanMoments(Boolean(journey.season));
  const { opensAt, closesAt, phase } = journeyWindow(journey, now, moments);
  const [busy, setBusy] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [all, setAll] = useState(false);
  const [sharing, setSharing] = useState(false);
  const ready = canJoin(journey);
  const unit = journey.unit.toLowerCase();
  const shown = all ? journey.days : journey.days.slice(0, 7);

  async function start() {
    setBusy(true);
    try {
      const { before, after } = await editJourneys(owner, (state) => join(state, journey, Date.now()));
      if (before !== after) logProductEvent("journey_started");
      haptic("success");
      void saveJourneyAyahs(journey, ayahContent);
    } catch {
      showToast(DID_NOT_SAVE);
      setBusy(false);
    }
  }

  async function tell() {
    setBusy(true);
    setBlocked(false);
    try {
      if (!telling && !(await requestNotificationPermissions())) return setBlocked(true);
      await editJourneys(owner, (state) => ({ ...state, tell: telling ? state.tell.filter((slug) => slug !== journey.slug) : [...state.tell, journey.slug] }));
      if (!telling) logProductEvent("reminder_enabled");
    } catch {
      showToast(DID_NOT_SAVE);
    } finally {
      setBusy(false);
    }
  }

  const when =
    phase === "upcoming" ? `Begins ${eventDate(opensAt)}`
    : phase === "active" ? `On now, until ${eventDate(closesAt - 1)}`
    : "The event has ended. The journey has not, and it is here whenever you are.";
  return (
    <View>
      <JourneyArt slug={journey.slug} />
      <Text variant="title" accessibilityRole="header" style={{ marginTop: 20 }}>{journey.title}</Text>
      <Text variant="note" style={{ marginTop: 10 }}>{journey.short}</Text>
      <Text variant="secondary" tone="goldText" style={{ marginTop: 8, fontWeight: "600" }}>{when}</Text>
      <SeasonNote journey={journey} />
      <Text variant="secondary" style={{ marginTop: 18, marginBottom: 18 }}>{journey.about}</Text>
      {!ready ? (
        <Text variant="secondary">This one is still being prepared.</Text>
      ) : phase === "upcoming" ? (
        <>
          <Row first kind="switch" title="Tell me when it opens" sub="One quiet message, on the morning it begins" value={telling} disabled={busy} onPress={() => void tell()} />
          {blocked ? (
            <>
              <ErrorNote>{REMINDERS_BLOCKED}</ErrorNote>
              <Button kind="text" label="Open Settings" onPress={() => void Linking.openSettings()} />
            </>
          ) : null}
          {journey.meanwhile ? <Row title={journey.meanwhile.title} sub={journey.meanwhile.sub} onPress={() => router.push(journey.meanwhile!.href)} /> : null}
        </>
      ) : (
        <>
          <Button label="Join this journey" busy={busy} onPress={() => void start()} />
          <Text variant="small" center style={{ marginTop: 10 }}>Free, with or without an account. What you write stays on this phone.</Text>
        </>
      )}
      <Button kind="text" icon="share" label="Invite a friend" onPress={() => setSharing(true)} style={{ marginTop: 6 }} />
      {ready && phase === "upcoming" ? <FirstLook journey={journey} /> : null}
      {journey.days.length ? (
        <Section title={journey.days.length > 1 ? `The ${journey.days.length} ${unit}s` : `The ${unit}`} top={28}>
          {shown.map(({ theme, verse, question }, index) => {
            const title = `${partName(journey, index + 1)}, ${theme}`;
            if (verse) return <Row key={theme} first={index === 0} title={title} sub={verseLabel(verse)} onPress={() => router.push(verseRoute(verse))} />;
            return (
              <View key={theme} accessible style={{ paddingVertical: 12, borderTopWidth: index ? 1 : 0, borderTopColor: c.line }}>
                <Text variant="rowTitle">{title}</Text>
                <Text variant="secondary">{question}</Text>
              </View>
            );
          })}
          {shown.length < journey.days.length ? <Button kind="text" label={`Show all ${journey.days.length}`} onPress={() => setAll(true)} /> : null}
        </Section>
      ) : null}
      <Button kind="text" label="See all journeys" onPress={() => router.navigate(LIST)} style={{ marginTop: 18 }} />
      {sharing ? <ShareJourney journey={journey} onClose={() => setSharing(false)} /> : null}
    </View>
  );
}

/** Before it opens: the real first page, to read and hear. Writing begins when the journey does. */
function FirstLook({ journey }: { journey: Journey }) {
  const plan = journey.days[0];
  return (
    <Section title={`A first look at ${partName(journey, 1).toLowerCase()}, ${plan.theme.toLowerCase()}`} top={28}>
      {plan.verse ? <DayAyah verse={plan.verse} /> : null}
      <Text variant="note" style={{ marginTop: 14 }}>{plan.question}</Text>
      <Text variant="small" style={{ marginTop: 6 }}>You can write your answer once it opens.</Text>
    </Section>
  );
}

/** One ayah with its reference, words and recitation. */
function DayAyah({ verse }: { verse: VerseKey }) {
  const router = useRouter();
  const at = splitVerse(verse);
  const ayah = useJourneyAyah(verse);
  const audio = useQuranPlayback();
  const playingThis = audio.current?.surahId === at.chapter && audio.current.ayah === at.verse;
  return (
    <View>
      <Text variant="secondary" tone="goldText" center style={{ fontWeight: "600", marginTop: 4, marginBottom: 10 }}>{verseLabel(verse)}</Text>
      {ayah.content ? <AyahQuote ayah={ayah.content} /> : ayah.missing ? <StateMessage title="This ayah did not load" body="It opens when you are back online. You can still write." action="Try again" onAction={ayah.retry} /> : <Skeleton height={150} />}
      <Button
        kind="quiet"
        icon={playingThis && audio.playing ? "pause" : "play"}
        label={playingThis && audio.playing ? "Pause" : "Listen"}
        busy={audio.busy && playingThis}
        onPress={() => void (playingThis ? (audio.playing ? audio.pause() : audio.resume()) : audio.playVerse({ surahId: at.chapter, ayah: at.verse, verseCount: CHAPTER_VERSE_COUNTS[at.chapter - 1] }))}
        style={{ marginTop: 12 }}
      />
      {playingThis && audio.playbackError ? <ErrorNote>{audio.playbackError}</ErrorNote> : null}
      <Button kind="text" label="Read around this ayah" onPress={() => router.push(verseRoute(verse))} />
    </View>
  );
}

function Joined({ journey, owner, run, past, clock, toTop }: { toTop: () => void; journey: Journey; owner: string | null; run: Run; past: Run[]; clock?: { hour: number; minute: number } }) {
  const router = useRouter();
  const [chosen, setChosen] = useState<number | null>(null);
  const next = nextDay(journey, run);
  const day = chosen ?? next;
  const total = journey.days.length;
  const unit = journey.unit.toLowerCase();
  const [sharing, setSharing] = useState(false);
  // The next ayah starts at the top, not where the last page was left.
  useEffect(toTop, [day, toTop]);
  const [notes, setNotes] = useState<Map<string, ReflectionLibraryItem> | null>(null);
  const [unread, setUnread] = useState(false);

  // Looks again after a day is kept, and when coming back from a note that was edited or deleted.
  useFocusEffect(
    useCallback(() => {
      let alive = true;
      readReflectionLibrary(owner).then(
        (rows) => alive && run && setNotes(new Map(rows.map((row) => [row.id, row]))),
        () => alive && setUnread(true),
      );
      return () => {
        alive = false;
      };
    }, [owner, run]),
  );
  const noteFor = (n: number) => (run.days[n] ? notes?.get(run.days[n].noteId) : undefined);

  const edit = (change: Parameters<typeof editJourneys>[1], done?: () => void) => void editJourneys(owner, change).then(done).catch(() => showToast(DID_NOT_SAVE));

  if (run.pausedAt) {
    return (
      <View>
        <Text variant="title" accessibilityRole="header">{journey.title}</Text>
        <Text variant="secondary" style={{ marginTop: 10, marginBottom: 18 }}>Resting for now. Everything you kept is safe, and your place is held at {unit} {next}.</Text>
        <Button label="Continue where you left off" onPress={() => edit((state) => resume(state, journey.slug), () => logProductEvent("journey_resumed"))} />
        <Button kind="text" label="See what you kept" onPress={() => router.navigate(`/(tabs)/reflect?journey=${journey.slug}`)} />
        <Button kind="text" label="See all journeys" onPress={() => router.navigate(LIST)} />
      </View>
    );
  }

  return (
    <View>
      <Text variant="title" accessibilityRole="header">{journey.title}</Text>
      <Text variant="secondary" style={{ marginTop: 8 }}>
        {next === null ? `All ${total === 7 ? "seven" : total} are kept. They are yours to come back to.` : kept(run) ? `${kept(run)} of ${total} kept` : "One question at a time"}
      </Text>
      <Progress key={day ?? "end"} journey={journey} run={run} day={day} onDay={setChosen} />
      {day !== null ? (
        notes ? (
          <Day
            key={`${day}:${noteFor(day) ? JSON.stringify([localNoteText(noteFor(day)!), noteFor(day)!.short_summary]) : ""}`}
            journey={journey}
            owner={owner}
            run={run}
            day={day}
            note={noteFor(day)}
            notes={notes}
            onKept={(finished) => {
              setChosen(null);
              if (finished) logProductEvent("journey_completed");
              else if (!run.days[day]) showToast(`Kept. The next ${unit} is here whenever you are.`);
              else showToast("Your changes are kept");
            }}
          />
        ) : unread ? (
          <StateMessage title="Your notes could not be opened" body="Nothing was changed. Close this page and try once more." />
        ) : (
          <Skeleton height={220} />
        )
      ) : (
        <Recap journey={journey} run={run} notes={notes} onDay={setChosen} />
      )}
      {journey.panels ? <JourneyPanels panels={journey.panels} owner={owner} /> : null}
      {next === null ? (
        <View style={{ marginTop: 14 }}>
          <Button kind="quiet" label="See them in Reflections" onPress={() => router.navigate(`/(tabs)/reflect?journey=${journey.slug}`)} />
          <Button kind="text" label="Begin again" hint="What you kept stays, and you start with fresh pages" onPress={() => edit((state) => beginAgain(state, journey.slug, Date.now()), () => logProductEvent("journey_started"))} />
          <Button kind="text" icon="share" label="Invite a friend" onPress={() => setSharing(true)} />
          <Button kind="text" label="Discover another journey" onPress={() => router.navigate(LIST)} />
        </View>
      ) : (
        <Section title="At your own pace" top={30}>
          <JourneyReminder slug={journey.slug} owner={owner} clock={clock} />
          <Row title="Pause this journey" sub="Your reflections stay, and so does your place" onPress={() => edit((state) => pause(state, journey.slug, Date.now()))} />
          <Row title="Invite a friend" sub="Shares the journey, never what you wrote" onPress={() => setSharing(true)} />
          <Row title="All journeys" onPress={() => router.navigate(LIST)} />
        </Section>
      )}
      {past.length ? (
        <Section title="Earlier times" top={28}>
          {past.map((old, index) => (
            <Row
              key={old.run}
              first={index === 0}
              title={old.completedAt ? new Date(old.completedAt).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" }) : "Not finished"}
              sub={`${kept(old)} of ${total} kept`}
              onPress={() => router.navigate(`/(tabs)/reflect?journey=${journey.slug}`)}
            />
          ))}
        </Section>
      ) : null}
      {sharing ? <ShareJourney journey={journey} onClose={() => setSharing(false)} /> : null}
    </View>
  );
}

/** Ribbons, one a day and a week at a time. Filled when kept. An empty one is only a day that has not been opened yet. */
function Progress({ journey, run, day, onDay }: { journey: Journey; run: Run; day: number | null; onDay: (day: number) => void }) {
  const [week, setWeek] = useState(Math.floor(((day ?? 1) - 1) / 7));
  const weeks = Math.ceil(journey.days.length / 7);
  const first = week * 7;
  return (
    <View style={{ marginTop: 14, marginBottom: 18 }}>
      {weeks > 1 ? (
        <View style={{ flexDirection: "row", alignItems: "center" }}>
          <Text variant="secondary" style={{ flex: 1 }}>{journey.unit}s {first + 1} to {Math.min(first + 7, journey.days.length)}</Text>
          <IconButton icon="back" iconSize={20} label={`Earlier ${journey.unit.toLowerCase()}s`} disabled={week === 0} onPress={() => setWeek(week - 1)} />
          <IconButton icon="next" iconSize={20} label={`Later ${journey.unit.toLowerCase()}s`} disabled={week === weeks - 1} onPress={() => setWeek(week + 1)} />
        </View>
      ) : null}
      <View accessibilityRole="tablist" accessibilityLabel={`${journey.unit}s`} style={{ flexDirection: "row", marginHorizontal: -4 }}>
        {journey.days.slice(first, first + 7).map((plan, index) => {
          const n = first + index + 1;
          const on = day === n;
          const done = Boolean(run.days[n]);
          return (
            <Pressable
              key={n}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              accessibilityLabel={`${partName(journey, n)}, ${plan.theme}${done ? ", kept" : ""}`}
              onPress={() => onDay(n)}
              style={{ flex: 1, minHeight: 64, alignItems: "center", justifyContent: "center", gap: 4 }}
            >
              <RibbonTick done={done} />
              <Text variant="small" tone={on ? "emerald" : "muted"} style={on ? { fontWeight: "700", textDecorationLine: "underline" } : undefined}>{String(n)}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

type Draft = { reflection: string; takeaway: string };
function readDraft(raw: string): Draft | null {
  try {
    const row = JSON.parse(raw) as Partial<Draft>;
    return typeof row.reflection === "string" && typeof row.takeaway === "string" ? { reflection: row.reflection, takeaway: row.takeaway } : null;
  } catch {
    return null;
  }
}

function Day({ journey, owner, run, day, note, notes, onKept }: { journey: Journey; owner: string | null; run: Run; day: number; note?: ReflectionLibraryItem; notes: Map<string, ReflectionLibraryItem>; onKept: (finished: boolean) => void }) {
  const router = useRouter();
  const plan = journey.days[day - 1];
  const unit = journey.unit.toLowerCase();
  const saved: Draft = { reflection: note ? localNoteText(note) : "", takeaway: note?.short_summary?.trim() ?? "" };
  const [draft, setDraft] = useState<Draft>(saved);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sharing, setSharing] = useState(false);
  const draftKey = journeyDraft(journey.slug, run.joinedAt, day);
  const writes = useRef<Promise<unknown>>(Promise.resolve());

  useEffect(() => {
    let alive = true;
    void readComposeDraft(owner, draftKey).then((raw) => {
      if (!alive) return;
      const mine = readDraft(raw);
      if (mine) setDraft(mine);
      setReady(true);
    });
    return () => {
      alive = false;
    };
  }, [draftKey, owner]);

  function change(patch: Partial<Draft>) {
    const next = { ...draft, ...patch };
    setDraft(next);
    setError("");
    const same = next.reflection === saved.reflection && next.takeaway === saved.takeaway;
    writes.current = writes.current.then(() => writeComposeDraft(owner, draftKey, same || !(next.reflection + next.takeaway).trim() ? "" : JSON.stringify(next))).catch(() => setError("Your draft is not saving. Keep this page open until you have kept it."));
  }

  async function keep() {
    setBusy(true);
    setError("");
    try {
      const result = await keepJourneyDay({ owner, journey, run: run.run, day, ...draft });
      writes.current = writes.current.then(() => writeComposeDraft(owner, draftKey, "")).catch(() => {});
      await writes.current;
      if (result.collectionMade) logProductEvent("collection_created");
      haptic("success");
      onKept(result.finished);
      if (!result.filed) showToast("Kept. It could not be put in its folder, so look in the Inbox.");
    } catch {
      setError("That did not save. Your words are still here, so you can try again.");
      setBusy(false);
    }
  }

  const changed = draft.reflection !== saved.reflection || draft.takeaway !== saved.takeaway;
  const gone = Boolean(run.days[day] && !note);
  return (
    <View>
      <Text variant="heading" center accessibilityRole="header">{partName(journey, day)}, {plan.theme}</Text>
      {plan.verse ? <DayAyah verse={plan.verse} /> : null}
      {plan.review ? <Review journey={journey} run={run} notes={notes} days={plan.review} /> : null}
      <Section title="A question for you" top={18}>
        {plan.guide ? <Text variant="secondary" style={{ marginBottom: 12 }}>{plan.guide}</Text> : null}
        {plan.tool ? <Row first title={plan.tool.label} onPress={() => router.push(plan.tool!.href)} /> : null}
        <Text variant="note" style={{ marginTop: plan.tool ? 12 : 0, marginBottom: 4 }}>{plan.question}</Text>
        <Text variant="small" style={{ marginBottom: 12 }}>{plan.verse ? "It is about your own life. It is not an explanation of the ayah." : "Only you see what you write."}</Text>
        {gone ? <Text variant="secondary" style={{ marginBottom: 12 }}>You removed what you kept here. This {unit} still counts, and you can write again if you like.</Text> : null}
        <NoteInput label={`Your reflection. ${plan.question}`} placeholder="Write it the way you would say it" editable={ready && !busy} maxLength={AYAH_NOTE_LIMIT} value={draft.reflection} onChangeText={(reflection) => change({ reflection })} />
        <Text variant="rowTitle" style={{ marginTop: 18, marginBottom: 8 }}>One thing to take with you</Text>
        <NoteInput label="One thing to take with you, optional" placeholder="Optional" minHeight={64} editable={ready && !busy} maxLength={500} value={draft.takeaway} onChangeText={(takeaway) => change({ takeaway })} />
        {error ? <ErrorNote>{error}</ErrorNote> : null}
        <Button label={note ? "Keep the changes" : day === journey.days.length ? `Save this ${unit}` : "Save and continue"} disabled={!ready || !draft.reflection.trim() || !changed} busy={busy} onPress={() => void keep()} style={{ marginTop: 16 }} />
        {note ? <Row first title="Open this note" sub="Organize, share or delete it" onPress={() => router.push(`/notes/${note.id}`)} /> : null}
        {note && !changed ? <Button kind="text" icon="share" label="Share a card" onPress={() => setSharing(true)} /> : null}
      </Section>
      {sharing ? <ShareSheet title="Share a card" verse={plan.verse} words={draft.reflection} onClose={() => setSharing(false)} /> : null}
    </View>
  );
}

/** What someone wrote in the days before, in their own words, to read again. */
function Review({ journey, run, notes, days: [from, to] }: { journey: Journey; run: Run; notes: Map<string, ReflectionLibraryItem>; days: readonly [number, number] }) {
  const router = useRouter();
  const rows = journey.days.slice(from - 1, to).flatMap((plan, index) => {
    const note = notes.get(run.days[from + index]?.noteId ?? "");
    return note ? [{ plan, note, words: note.short_summary?.trim() || localNoteText(note) }] : [];
  });
  return (
    <Section title="A look back" top={18}>
      {rows.length ? rows.map(({ plan, note, words }, index) => <Row key={note.id} first={index === 0} title={plan.theme} sub={short(words)} onPress={() => router.push(`/notes/${note.id}`)} />) : <Text variant="secondary">What you keep on the other {journey.unit.toLowerCase()}s shows here. You can write today’s without it.</Text>}
    </Section>
  );
}

const short = (words: string) => (words.length > 90 ? `${words.slice(0, 90).trim()}…` : words);

function Recap({ journey, run, notes, onDay }: { journey: Journey; run: Run; notes: Map<string, ReflectionLibraryItem> | null; onDay: (day: number) => void }) {
  return (
    <Section title="What you kept" top={4}>
      {journey.days.map((plan, index) => {
        const row = run.days[index + 1];
        const note = row ? notes?.get(row.noteId) : undefined;
        const words = note ? note.short_summary?.trim() || localNoteText(note) : "";
        return (
          <Row
            key={plan.theme}
            first={index === 0}
            title={plan.verse ? `${plan.theme}, ${verseLabel(plan.verse)}` : plan.theme}
            sub={words ? short(words) : notes ? "Removed from your notes" : undefined}
            leading={<RibbonTick done />}
            onPress={() => onDay(index + 1)}
          />
        );
      })}
    </Section>
  );
}
