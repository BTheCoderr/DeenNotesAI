import { usePrayerRamadan } from "../src/api/hooks/usePrayerRamadan";
import { usePrayerToday } from "../src/api/hooks/usePrayerToday";
import { RamadanCompanion } from "../src/components/ramadan/RamadanCompanion";
import { ScreenErrorBoundary } from "../src/components/ScreenErrorBoundary";
import { PushedPage } from "../src/screens/mihrab/PushedPage";

export default function RamadanScreen() {
  const { data } = usePrayerToday();
  const query = usePrayerRamadan({ enabled: true });
  return (
    <ScreenErrorBoundary scope="ramadan">
      <PushedPage title="Ramadan" fallback="/(tabs)/prayer">
        <RamadanCompanion today={data?.ok ? data : null} query={query} />
      </PushedPage>
    </ScreenErrorBoundary>
  );
}
