import { eventMoment } from "@shared/events";
import { useRouter } from "expo-router";
import { useState } from "react";
import { ScrollView } from "react-native";

import { Row, Section } from "../../src/design-system/Row";
import { Text } from "../../src/design-system/Text";
import { useJourneyNow, useJourneys } from "../../src/hooks/useJourneys";
import { setPretendNow } from "../../src/lib/journeys/clock";
import { findJourney, JOURNEYS, journeyHref, partName, SEVEN_DAYS_SLUG } from "../../src/lib/journeys/registry";
import { beginAgain, emptyJourneys, join, keepDay, pause } from "../../src/lib/journeys/state";
import { editJourneys } from "../../src/lib/journeys/storage";

const NEW_YORK = "America/New_York";

/** Development builds only. The folder's layout sends everyone else to Today. Places here have no notes behind them. */
export default function JourneyPreviews() {
  const router = useRouter();
  const { owner } = useJourneys();
  const now = useJourneyNow();
  const [slug, setSlug] = useState(SEVEN_DAYS_SLUG);
  const journey = findJourney(slug)!;
  const total = journey.days.length;
  const opens = eventMoment(journey.starts);
  const ends = eventMoment(journey.ends);
  const dates: [string, number | null][] = [["The real date", null], ["Two days before", opens - 2 * 86_400_000], ["The first minute", opens], ["The last minute", ends - 60_000], ["Just ended", ends]];
  const place = (days: number, then?: "pause" | "again") =>
    void editJourneys(owner, () => {
      let state = join(emptyJourneys(), journey, Date.now());
      for (let day = 1; day <= days; day++) state = keepDay(state, journey, day, `preview_${day}`, Date.now());
      return then === "pause" ? pause(state, journey.slug, Date.now()) : then === "again" ? beginAgain(state, journey.slug, Date.now()) : state;
    }).then(() => router.push(journeyHref(journey.slug)));
  return (
    <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 60 }}>
      <Text variant="small">Pretending it is {new Date(now).toLocaleString("en-US", { timeZone: NEW_YORK })} in New York</Text>
      <Section title="Journey">
        {JOURNEYS.map((row, index) => <Row key={row.slug} first={index === 0} kind="choice" title={row.title} sub={row.content} selected={row.slug === slug} onPress={() => setSlug(row.slug)} />)}
      </Section>
      <Section title="Date" top={24}>
        {dates.map(([title, ms], index) => <Row key={title} first={index === 0} title={title} onPress={() => setPretendNow(ms)} />)}
      </Section>
      <Section title="Your place" top={24}>
        <Row first title="Not joined" onPress={() => void editJourneys(owner, emptyJourneys).then(() => router.push(journeyHref(journey.slug)))} />
        {journey.days.map((day, n) => <Row key={day.theme} title={`On ${partName(journey, n + 1).toLowerCase()}`} onPress={() => place(n)} />)}
        <Row title="Paused" onPress={() => place(Math.min(3, total - 1), "pause")} />
        <Row title="Finished" onPress={() => place(total)} />
        <Row title="Begun again" onPress={() => place(total, "again")} />
      </Section>
      <Section title="Pages" top={24}>
        <Row first title="All journeys" onPress={() => router.push("/events")} />
        <Row title="An unknown link" onPress={() => router.push("/events/not-a-journey")} />
      </Section>
    </ScrollView>
  );
}
