import { useEffect, useState } from "react";

import type { PrayerTodayPayload } from "../../api/types";
import { Row, Section } from "../../design-system/Row";
import { ErrorNote } from "../../design-system/Status";
import { useMobileSession } from "../../hooks/useMobileSession";
import type { LiveActivityKind } from "../../lib/live-activity/eligibility";
import { writeLiveActivityPrefs, readLiveActivityPrefs } from "../../lib/live-activity/prefs";
import {
  liveActivitySupport,
  readLiveActivityActive,
  reconcilePrayerLiveActivity,
  startPrayerLiveActivity,
  stopPrayerLiveActivity,
} from "../../lib/live-activity/runtime";
import { formatPrayerClock } from "../../lib/prayer/prayer-display";
import { epochFromIso } from "../../lib/ramadan/days";

const PREF = { iftar: "iftar", fajr: "fajr", next_prayer: "nextPrayer" } as const;

/** Starts or stops a Lock Screen countdown. Draws nothing where the phone cannot show one. */
export function LiveActivityControls({ prayer, now, hour12 }: { prayer: PrayerTodayPayload | null; now: number; hour12?: boolean }) {
  const owner = useMobileSession().session?.user.id ?? null;
  const supported = liveActivitySupport().supported;
  const [active, setActive] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (!supported) return;
    let alive = true;
    const fajr = epochFromIso(prayer?.timingsIso?.Fajr);
    const maghrib = epochFromIso(prayer?.timingsIso?.Maghrib);
    const target = fajr && now < fajr ? fajr : maghrib && now < maghrib ? maghrib : prayer?.schedule.nextAtEpochMs ?? null;
    void reconcilePrayerLiveActivity({ targetMs: target, locationChanged: false })
      .then(readLiveActivityActive)
      .then((on) => {
        if (alive) setActive(on);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [now, prayer, supported]);

  if (!supported || !prayer) return null;

  async function start(kind: LiveActivityKind, title: string, targetMs: number | null) {
    setMessage("");
    try {
      // Choosing it here is the permission. The same switches stay in Settings.
      await writeLiveActivityPrefs(owner, { ...(await readLiveActivityPrefs(owner)), [PREF[kind]]: true });
      const clock = formatPrayerClock(targetMs, prayer?.timezone, hour12);
      const result = await startPrayerLiveActivity({
        kind,
        title,
        localTime: `${clock.time} ${clock.period}`.trim(),
        targetMs: targetMs ?? Number.NaN,
        ramadanDay: prayer?.isRamadanDay ? prayer.ramadanDay ?? null : null,
        enabled: true,
      });
      if (!result.ok) setMessage(result.message);
      setActive(await readLiveActivityActive());
    } catch {
      setMessage("The countdown did not start. Please try again.");
    }
  }

  const { nextPrayer, nextAtEpochMs } = prayer.schedule;
  const maghrib = epochFromIso(prayer.timingsIso?.Maghrib);
  return (
    <Section title="Lock Screen countdown" top={24}>
      {active ? (
        <Row
          first
          title="Stop the countdown"
          trailing={null}
          onPress={() =>
            void stopPrayerLiveActivity()
              .then(() => setActive(false))
              .catch(() => setMessage("The countdown did not stop. Swipe it off the Lock Screen."))
          }
        />
      ) : (
        <>
          <Row first title={`Count down to ${nextPrayer}`} sub="Stays for up to eight hours" trailing={null} onPress={() => void start(nextPrayer === "Fajr" ? "fajr" : "next_prayer", nextPrayer === "Fajr" ? "Until Fajr" : "Next prayer", nextAtEpochMs)} />
          {prayer.isRamadanDay && maghrib && maghrib > now && nextPrayer !== "Maghrib" ? <Row title="Count down to iftar" trailing={null} onPress={() => void start("iftar", "Until iftar", maghrib)} /> : null}
        </>
      )}
      {message ? <ErrorNote>{message}</ErrorNote> : null}
    </Section>
  );
}
