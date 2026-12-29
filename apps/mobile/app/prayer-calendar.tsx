import { PrayerMonthCalendar } from "../src/components/prayer/PrayerMonthCalendar";
import { ScreenErrorBoundary } from "../src/components/ScreenErrorBoundary";
import { PushedPage } from "../src/screens/mihrab/PushedPage";

export default function PrayerCalendarScreen() {
  return (
    <ScreenErrorBoundary scope="prayer-calendar">
      <PushedPage title="Calendar" fallback="/(tabs)/prayer">
        <PrayerMonthCalendar />
      </PushedPage>
    </ScreenErrorBoundary>
  );
}
