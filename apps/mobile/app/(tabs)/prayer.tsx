import { ScreenErrorBoundary } from "../../src/components/ScreenErrorBoundary";
import { PrayerTabScreen } from "../../src/screens/mihrab/PrayerTabScreen";

export default function PrayerScreen() {
  return (
    <ScreenErrorBoundary scope="prayer-tab">
      <PrayerTabScreen />
    </ScreenErrorBoundary>
  );
}
