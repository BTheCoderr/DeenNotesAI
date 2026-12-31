import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { Pressable, View } from "react-native";

import { JourneyArt } from "../../src/components/journeys/JourneyArt";
import { JourneyReminder } from "../../src/components/journeys/JourneyReminder";
import { ShareJourney } from "../../src/components/journeys/ShareJourney";
import { ScreenErrorBoundary } from "../../src/components/ScreenErrorBoundary";
import { Row, Section } from "../../src/design-system/Row";
import { Skeleton, StateMessage } from "../../src/design-system/Status";
import { Text } from "../../src/design-system/Text";
import { useJourneyNow, useJourneys, useRamadanMoments } from "../../src/hooks/useJourneys";
import { readComposeDraft } from "../../src/lib/compose-draft-storage";
import { journeyDraft } from "../../src/lib/journeys/keep";
import { journeyHref, partName, type Journey } from "../../src/lib/journeys/registry";
import { journeyShelf, type ShelfRow } from "../../src/lib/journeys/shelf";
import { kept, nextDay, type JourneysState } from "../../src/lib/journeys/state";
import { eventDate } from "../../src/lib/journeys/window";
import { PushedPage } from "../../src/screens/mihrab/PushedPage";

/** Journeys with something written and not kept yet. */
function useWaitingDrafts(owner: string | null, state: JourneysState | null): Set<string> {
  const [held, setHeld] = useState<{ owner: string | null; slugs: Set<string> } | null>(null);
  useFocusEffect(
    useCallback(() => {
      if (!state) return;
      let alive = true;
      const days = Object.entries(state.mine).flatMap(([slug, { current }]) => Array.from({ length: 30 }, (_, i) => ({ slug, key: journeyDraft(slug, current.joinedAt, i + 1) })));
      void Promise.all(days.map(async ({ slug, key }) => ((await readComposeDraft(owner, key)) ? [slug] : []))).then((found) => alive && setHeld({ owner, slugs: new Set(found.flat()) }));
      return () => {
        alive = false;
      };
    }, [owner, state]),
  );
  return held?.owner === owner ? held.slugs : new Set();
}

/** Every journey in one place, so Today only ever needs to show one. */
function Journeys() {
  const router = useRouter();
  const { owner, state, failed, retry } = useJourneys();
  const now = useJourneyNow();
  const moments = useRamadanMoments();
  const drafts = useWaitingDrafts(owner, state);
  const [sharing, setSharing] = useState<Journey | null>(null);
  if (failed) return <StateMessage title="Your journeys could not be opened" body="Nothing was changed." action="Try again" onAction={retry} />;
  if (!state) return <Skeleton height={180} />;

  const { featured, going, open, upcoming, done, past, collections } = journeyShelf(state, now, moments);
  const go = (journey: Journey) => router.push(journeyHref(journey.slug));
  const current = going.find((row) => row.mine.state === "going");

  function place({ journey, window, mine }: ShelfRow): string {
    const run = state!.mine[journey.slug]?.current;
    if (!run) return window.phase === "upcoming" ? `Begins ${eventDate(window.opensAt)}` : journey.short;
    const next = nextDay(journey, run);
    if (next === null) return "Finished, and yours to come back to";
    return [mine.state === "paused" ? "Resting" : "", `${partName(journey, next)}, ${journey.days[next - 1].theme}`, `${kept(run)} of ${journey.days.length} kept`, drafts.has(journey.slug) ? "A draft is waiting" : ""].filter(Boolean).join(". ");
  }
  const shelf = (title: string, all: ShelfRow[], note?: string) => {
    // The one at the top is not listed a second time.
    const rows = all.filter((row) => row.journey !== featured?.journey);
    return rows.length ? (
      <Section title={title} top={30}>
        {note ? <Text variant="secondary" style={{ marginBottom: 6 }}>{note}</Text> : null}
        {rows.map((row, index) => <Row key={row.journey.slug} first={index === 0} title={row.journey.title} sub={place(row)} onPress={() => go(row.journey)} />)}
      </Section>
    ) : null;
  };

  return (
    <>
      <Text variant="title" accessibilityRole="header">Journeys</Text>
      <Text variant="secondary" style={{ marginTop: 8, marginBottom: 20 }}>Small guided times with the Quran, at your own pace. All of them are free.</Text>
      {featured ? (
        <Pressable accessibilityRole="button" accessibilityLabel={`${featured.journey.title}, ${place(featured)}`} onPress={() => go(featured.journey)} style={({ pressed }) => ({ opacity: pressed ? 0.85 : 1 })}>
          <JourneyArt slug={featured.journey.slug} />
          <Text variant="heading" style={{ marginTop: 14 }}>{featured.journey.title}</Text>
          <Text variant="secondary" style={{ marginTop: 4 }}>{place(featured)}</Text>
        </Pressable>
      ) : null}
      {shelf("Continue", going)}
      {current ? <View style={{ marginTop: 6 }}><JourneyReminder slug={current.journey.slug} owner={owner} clock={state.remind[current.journey.slug]} /></View> : null}
      {shelf("Open now", open)}
      {shelf("Coming up", upcoming)}
      {shelf("Finished", done)}
      {collections.length ? (
        <Section title="Your collections" top={30}>
          {collections.map(({ journey, kept: total }, index) => (
            <Row key={journey.slug} first={index === 0} title={journey.title} sub={`${total} ${total === 1 ? "reflection" : "reflections"}, private to you`} onPress={() => router.navigate(`/(tabs)/reflect?journey=${journey.slug}`)} />
          ))}
        </Section>
      ) : null}
      {shelf("From before", past, "These events have ended. You can still take the journeys.")}
      {featured ? (
        <Section title="Together" top={30}>
          <Row first title="Invite a friend" sub={`Shares ${featured.journey.title}, never what you wrote`} onPress={() => setSharing(featured.journey)} />
        </Section>
      ) : null}
      {sharing ? <ShareJourney journey={sharing} onClose={() => setSharing(null)} /> : null}
    </>
  );
}

export default function JourneysRoute() {
  return (
    <ScreenErrorBoundary scope="events">
      <PushedPage title="Journeys" fallback="/(tabs)">
        <Journeys />
      </PushedPage>
    </ScreenErrorBoundary>
  );
}
