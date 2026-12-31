import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";

import { ScreenErrorBoundary } from "../src/components/ScreenErrorBoundary";
import { Button } from "../src/design-system/Button";
import { NoteInput } from "../src/design-system/Fields";
import { Row, Section } from "../src/design-system/Row";
import { ErrorNote, Skeleton, StateMessage } from "../src/design-system/Status";
import { Text } from "../src/design-system/Text";
import { useAutosave } from "../src/hooks/useAutosave";
import { useMobileSession } from "../src/hooks/useMobileSession";
import { journeyHref, partName } from "../src/lib/journeys/registry";
import { readJourneys } from "../src/lib/journeys/storage";
import { phoneEntries } from "../src/lib/library/sources";
import { dayLabel } from "../src/lib/notes/day-label";
import { readContinueReading } from "../src/lib/quran-continue-reading";
import { ayahReference, surahName } from "../src/lib/quran/surah-names";
import { AHEAD_LIMIT, readRecap, setAhead, setReadingNotes, type RecapState } from "../src/lib/recap/recap-storage";
import { buildWeek, keptSentence, type Week } from "../src/lib/recap/week";
import { showToast } from "../src/lib/toast";
import { PushedPage } from "../src/screens/mihrab/PushedPage";

type Loaded = { recap: RecapState; week: Week; partial: boolean };

async function load(owner: string | null): Promise<Loaded> {
  const [recap, phone, journeys, place] = await Promise.all([readRecap(owner), phoneEntries(owner), readJourneys(owner).catch(() => null), readContinueReading(owner)]);
  return { recap, partial: phone.missing || !journeys, week: buildWeek({ now: Date.now(), recap, entries: phone.entries, journeys, place }) };
}

/** Made on this phone when it is opened, from what is already here. Nothing is sent, scored or compared. */
function Recap({ owner }: { owner: string | null }) {
  const router = useRouter();
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [failed, setFailed] = useState(false);
  const [all, setAll] = useState(false);
  const [ahead, setAheadText] = useState<string | null>(null);
  const saveAhead = useAutosave(useCallback(async (text: string) => void (await setAhead(owner, text)), [owner]));

  const reload = useCallback(async () => {
    try {
      setLoaded(await load(owner));
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, [owner]);
  useFocusEffect(
    useCallback(() => {
      void reload();
    }, [reload]),
  );

  if (failed) return <StateMessage title="Your week could not be opened" body="Nothing was changed." action="Try again" onAction={() => void reload()} />;
  if (!loaded) return <Skeleton height={180} />;
  const { recap, week, partial } = loaded;
  const { read, stopped, kept } = week;
  const shown = all ? kept : kept.slice(0, 5);
  const words = ahead ?? recap.ahead?.text ?? "";

  async function toggle() {
    try {
      await setReadingNotes(owner, !recap.reading);
      await reload();
    } catch {
      showToast("That did not save. Please try again.");
    }
  }

  return (
    <>
      <Text variant="secondary">
        Since {new Date(week.from).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}. Made on this phone, for you alone.
      </Text>

      <Section title="With the Quran" top={24}>
        {read.surahs.map(({ surah, stretch: [from, to] }, index) => (
          <Row key={surah} first={index === 0} title={surahName(surah)} sub={from === to ? `Around ayah ${from}` : `Between ayah ${from} and ayah ${to}`} onPress={() => router.push(`/quran/${surah}?ayahStart=${from}&mode=continueReading`)} />
        ))}
        {stopped ? <Row first={!read.surahs.length} title={`You stopped at ${ayahReference(stopped.surahId, stopped.ayah)}`} sub="Continue from there" onPress={() => router.push(`/quran/${stopped.surahId}?ayahStart=${stopped.ayah}&mode=continueReading`)} /> : null}
        {week.bookmarks ? <Row first={!read.surahs.length && !stopped} title={`${week.bookmarks} ${week.bookmarks === 1 ? "ayah" : "ayahs"} bookmarked`} onPress={() => router.navigate("/(tabs)/reflect?show=bookmark")} /> : null}
        {!read.surahs.length && !stopped && !week.bookmarks ? <Text variant="secondary" style={{ paddingVertical: 8 }}>The Quran is here whenever you are.</Text> : null}
        <Row
          first={!read.surahs.length && !stopped && !week.bookmarks}
          kind="switch"
          title="Remember where I read"
          sub={recap.reading ? "Two weeks at most, only on this phone. Turning it off erases it" : "Shows the surahs you read here. Only on this phone"}
          value={recap.reading}
          onPress={() => void toggle()}
        />
      </Section>

      <Section title="What you kept" top={28}>
        {kept.length ? (
          <>
            <Text variant="secondary" style={{ marginBottom: 6 }}>{keptSentence(kept)}.</Text>
            {shown.map((row, index) => <Row key={row.id} first={index === 0} title={row.heading} sub={dayLabel(row.at)} onPress={() => router.push(row.href)} />)}
            {shown.length < kept.length ? <Button kind="text" label="Show the rest" onPress={() => setAll(true)} /> : null}
          </>
        ) : (
          <Text variant="secondary" style={{ paddingVertical: 8 }}>A quiet week. There is nothing you need to fill in.</Text>
        )}
        {partial ? <Text variant="small" style={{ marginTop: 8 }}>Some of what is on this phone could not be read just now, so it may be missing here.</Text> : null}
        {owner ? <Text variant="small" style={{ marginTop: 8 }}>This looks only at this phone. Reflections kept in your account are in Reflections.</Text> : null}
      </Section>

      {week.journeys.length || week.gratitude ? (
        <Section title="Along the way" top={28}>
          {week.journeys.map(({ journey, kept: n, next }, index) => (
            <Row
              key={journey.slug}
              first={index === 0}
              title={journey.title}
              sub={`${n} ${journey.unit.toLowerCase()}${n === 1 ? "" : "s"} kept. ${next === null ? "All of it is yours to come back to" : `${partName(journey, next)} is here when you are`}`}
              onPress={() => router.push(journeyHref(journey.slug))}
            />
          ))}
          {week.gratitude ? <Row first={!week.journeys.length} title="Gratitude journal" sub={`${week.gratitude} ${week.gratitude === 1 ? "thing" : "things"} you were grateful for`} onPress={() => router.push("/gratitude")} /> : null}
        </Section>
      ) : null}

      <Section title="For the week ahead" top={28}>
        <Text variant="secondary" style={{ marginBottom: 12 }}>
          {recap.ahead && ahead === null ? `You wrote this ${dayLabel(recap.ahead.at) === "Today" ? "today" : `on ${dayLabel(recap.ahead.at)}`}. Keep it, change it or clear it.` : "One thing you would like to carry with you, if anything comes to mind."}
        </Text>
        <NoteInput
          label="One thing for the week ahead, optional"
          placeholder="Optional"
          minHeight={72}
          maxLength={AHEAD_LIMIT}
          value={words}
          onChangeText={(text) => {
            setAheadText(text);
            saveAhead.change(text);
          }}
          onBlur={() => void saveAhead.flush()}
        />
        <Text variant="small" style={{ marginTop: 8 }}>{saveAhead.state === "saved" ? "Kept on this phone" : "Saved as you type, on this phone"}</Text>
        {saveAhead.state === "failed" ? <ErrorNote>The last change did not save. Edit once more to try again.</ErrorNote> : null}
      </Section>
    </>
  );
}

export default function WeeklyRecapScreen() {
  const auth = useMobileSession();
  const owner = auth.session?.user.id ?? null;
  return (
    <ScreenErrorBoundary scope="weekly-recap">
      <PushedPage title="Your week" fallback="/(tabs)/reflect">{auth.ready ? <Recap key={owner ?? "guest"} owner={owner} /> : null}</PushedPage>
    </ScreenErrorBoundary>
  );
}
