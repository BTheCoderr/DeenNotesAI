import { useState } from "react";
import { Linking, View } from "react-native";

import { Button, IconButton } from "../../design-system/Button";
import { Row } from "../../design-system/Row";
import { ErrorNote } from "../../design-system/Status";
import { Text } from "../../design-system/Text";
import { REMINDERS_BLOCKED } from "../../hooks/usePrayerReminders";
import { logProductEvent } from "../../lib/analytics/mobile-product-events";
import { allowedClock, EARLIEST, LATEST, type Clock } from "../../lib/journeys/state";
import { editJourneys } from "../../lib/journeys/storage";
import { requestNotificationPermissions } from "../../lib/notifications";

const STEP = 30;
const label = ({ hour, minute }: Clock) => `${hour % 12 || 12}:${String(minute).padStart(2, "0")} ${hour < 12 ? "AM" : "PM"}`;

/** Off until chosen. One silent message a day at most, and none on a day that already has a reflection. */
export function JourneyReminder({ slug, owner, clock }: { slug: string; owner: string | null; clock?: Clock }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const blocked = message === REMINDERS_BLOCKED;

  async function set(next: Clock | null) {
    setBusy(true);
    setMessage("");
    try {
      if (next && !clock && !(await requestNotificationPermissions())) return setMessage(REMINDERS_BLOCKED);
      await editJourneys(owner, (state) => {
        const remind = { ...state.remind };
        if (next) remind[slug] = allowedClock(next);
        else delete remind[slug];
        return { ...state, remind };
      });
      if (next && !clock) logProductEvent("reminder_enabled");
    } catch {
      setMessage("The reminder did not save. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  const total = clock ? clock.hour * 60 + clock.minute : 0;
  const move = (by: number) => void set({ hour: Math.floor((total + by) / 60), minute: (total + by) % 60 });
  return (
    <View>
      <Row first kind="switch" title="A gentle reminder" sub={clock ? "One silent message a day, while the journey is open" : "Off unless you want one"} value={Boolean(clock)} disabled={busy} onPress={() => void set(clock ? null : { hour: 19, minute: 0 })} />
      {clock ? (
        <View style={{ flexDirection: "row", alignItems: "center", paddingBottom: 8 }}>
          <Text variant="body" accessibilityLiveRegion="polite" style={{ flex: 1 }}>At {label(clock)}</Text>
          <IconButton icon="down" label="Earlier" disabled={busy || total <= EARLIEST} onPress={() => move(-STEP)} />
          <IconButton icon="up" label="Later" disabled={busy || total >= LATEST} onPress={() => move(STEP)} />
        </View>
      ) : null}
      {clock ? <Text variant="small" style={{ marginBottom: 8 }}>Never between 9 at night and 7 in the morning. If you are away for a week, they stop on their own.</Text> : null}
      {message ? <ErrorNote>{message}</ErrorNote> : null}
      {blocked ? <Button kind="text" label="Open Settings" onPress={() => void Linking.openSettings()} /> : null}
    </View>
  );
}
