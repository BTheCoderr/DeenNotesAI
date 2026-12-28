import { PrayerOptions } from "../../src/components/prayer/PrayerOptions";
import { usePrayerReminders } from "../../src/hooks/usePrayerReminders";
import { SettingsPage } from "../../src/screens/mihrab/SettingsPage";

export default function PrayerSettingsScreen() {
  const reminders = usePrayerReminders();
  return (
    <SettingsPage title="Prayer times and reminders">
      <PrayerOptions reminders={reminders} />
    </SettingsPage>
  );
}
