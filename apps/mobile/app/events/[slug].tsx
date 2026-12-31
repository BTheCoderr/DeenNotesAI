import { useLocalSearchParams, useRouter } from "expo-router";

import { ScreenErrorBoundary } from "../../src/components/ScreenErrorBoundary";
import { StateMessage } from "../../src/design-system/Status";
import { findJourney } from "../../src/lib/journeys/registry";
import { JourneyScreen } from "../../src/screens/mihrab/JourneyScreen";
import { PushedPage } from "../../src/screens/mihrab/PushedPage";

/** deennotes://events/7-days-of-quran and the others. A link that is not ours says so, and goes nowhere by itself. */
export default function EventRoute() {
  const router = useRouter();
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const journey = findJourney(slug);
  return (
    <ScreenErrorBoundary scope="event">
      {journey ? (
        <JourneyScreen key={journey.slug} journey={journey} />
      ) : (
        <PushedPage title="Journey" fallback="/(tabs)">
          <StateMessage title="We could not find that journey" body="The link may be old or mistyped. Everything you kept is safe." action="See all journeys" onAction={() => router.replace("/events")} />
        </PushedPage>
      )}
    </ScreenErrorBoundary>
  );
}
