import { useEffect, useState } from "react";
import { View } from "react-native";

import type { PrayerTodayPayload } from "../../api/types";
import { Button } from "../../design-system/Button";
import { Section } from "../../design-system/Row";
import { Text } from "../../design-system/Text";
import { useMobileSession } from "../../hooks/useMobileSession";
import { epochFromIso } from "../../lib/ramadan/days";
import { readLiveActivityPrefs } from "../../lib/live-activity/prefs";
import {
  liveActivitySupport,
  readLiveActivityActive,
  reconcilePrayerLiveActivity,
  startPrayerLiveActivity,
  stopPrayerLiveActivity,
} from "../../lib/live-activity/runtime";
import type { LiveActivityKind } from "../../lib/live-activity/eligibility";
import { formatPrayerClock } from "../../lib/prayer/prayer-display";

export function LiveActivityControls({ prayer, now }: { prayer: PrayerTodayPayload | null; now: number }) {
  const owner = useMobileSession().session?.user.id ?? null;
  const support = liveActivitySupport();
  const [active, setActive] = useState(false);
  const [message, setMessage] = useState(support.explanation);

  useEffect(() => {
    void readLiveActivityActive().then(setActive);
    const fajr = epochFromIso(prayer?.timingsIso?.Fajr);
    const maghrib = epochFromIso(prayer?.timingsIso?.Maghrib);
    const target = fajr && now < fajr ? fajr : maghrib && now < maghrib ? maghrib : prayer?.schedule.nextAtEpochMs ?? null;
    void reconcilePrayerLiveActivity({ targetMs: target, locationChanged: false }).then(() => readLiveActivityActive().then(setActive));
  }, [now, prayer]);

  async function start(kind: LiveActivityKind) {
    const prefs = await readLiveActivityPrefs(owner);
    const enabled = kind === "iftar" ? prefs.iftar : kind === "fajr" ? prefs.fajr : prefs.nextPrayer;
    const target =
      kind === "iftar"
        ? epochFromIso(prayer?.timingsIso?.Maghrib)
        : kind === "fajr"
          ? epochFromIso(prayer?.timingsIso?.Fajr)
          : prayer?.schedule.nextAtEpochMs ?? null;
    const clock = formatPrayerClock(target, prayer?.timezone);
    const result = await startPrayerLiveActivity({
      kind,
      title: kind === "iftar" ? "Until iftar" : kind === "fajr" ? "Until Fajr" : "Next prayer",
      localTime: `${clock.time} ${clock.period}`.trim(),
      targetMs: target ?? Number.NaN,
      ramadanDay: prayer?.isRamadanDay ? prayer.ramadanDay ?? null : null,
      enabled,
    });
    setMessage(result.message);
    setActive(await readLiveActivityActive());
  }

  return (
    <Section title="Show countdown on Lock Screen" top={8}>
      <Text variant="secondary">{message}</Text>
      <Text variant="small">{active ? "A countdown is on the Lock Screen." : "No countdown is active."}</Text>
      <View style={{ gap: 8, marginTop: 8 }}>
        <Button kind="quiet" label="Start iftar countdown" onPress={() => void start("iftar")} />
        <Button kind="quiet" label="Start Fajr countdown" onPress={() => void start("fajr")} />
        <Button kind="quiet" label="Start next prayer countdown" onPress={() => void start("next_prayer")} />
        <Button
          kind="text"
          label="Stop countdown"
          onPress={() => {
            void stopPrayerLiveActivity().then(async () => {
              setActive(false);
              setMessage("Countdown stopped.");
            });
          }}
        />
        {__DEV__ ? (
          <Button
            kind="text"
            label="Preview a two-minute countdown"
            onPress={() => {
              void startPrayerLiveActivity({
                kind: "next_prayer",
                title: "Preview",
                localTime: "Two minutes",
                targetMs: Date.now() + 120_000,
                ramadanDay: null,
                enabled: true,
              }).then(async (result) => {
                setMessage(result.message);
                setActive(await readLiveActivityActive());
              });
            }}
          />
        ) : null}
      </View>
    </Section>
  );
}
