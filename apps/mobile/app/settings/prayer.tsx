import { useEffect, useState } from "react";

import { usePrayerToday } from "../../src/api/hooks/usePrayerToday";
import { LiveActivityControls } from "../../src/components/prayer/LiveActivityControls";
import { PrayerOptions } from "../../src/components/prayer/PrayerOptions";
import { usePrayerReminders } from "../../src/hooks/usePrayerReminders";
import { SettingsPage } from "../../src/screens/mihrab/SettingsPage";

export default function PrayerSettingsScreen() {
  const reminders = usePrayerReminders();
  const { data } = usePrayerToday();
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);
  return (
    <SettingsPage title="Times and reminders">
      <PrayerOptions reminders={reminders} />
      <LiveActivityControls prayer={data?.ok ? data : null} now={now} />
    </SettingsPage>
  );
}
