import { View } from "react-native";

import type { PrayerTodayPayload } from "../../api/types";
import { PrayerArch, PrayerRow } from "../../design-system/Prayer";
import { Text } from "../../design-system/Text";
import { formatPrayerClock, formatRelativeMinutes } from "../../lib/prayer/prayer-display";
import { prayerArchEpochs } from "../../lib/prayer/prayer-arch-times";
import type { PrayerName } from "../../api/types";

const ORDER: PrayerName[] = ["Fajr", "Sunrise", "Dhuhr", "Asr", "Maghrib", "Isha"];

type Props = {
  data: PrayerTodayPayload;
  now: number;
  reminderFor?: (name: PrayerName) => { on: boolean; onToggle: () => void } | undefined;
};

export function PrayerTodayArch({ data, now, reminderFor }: Props) {
  const epochs = prayerArchEpochs(data);
  const next = data.schedule.nextPrayer;
  const nextEpoch = data.schedule.nextAtEpochMs;
  const { time, period } = formatPrayerClock(nextEpoch, data.timezone);
  const relative = formatRelativeMinutes(nextEpoch, now);

  return (
    <>
      {epochs.length >= 3 ? (
        <PrayerArch
          times={epochs}
          now={now}
          name={next}
          time={time}
          period={period}
          relative={relative}
        />
      ) : (
        <Text variant="secondary">Prayer arch needs a full day of timings.</Text>
      )}
      <View style={{ marginTop: 8 }}>
        {ORDER.map((name) => {
          const iso = data.timingsIso?.[name];
          const epoch = iso ? Date.parse(iso) : NaN;
          const clock = formatPrayerClock(Number.isFinite(epoch) ? epoch : null, data.timezone);
          const display = clock.period ? `${clock.time} ${clock.period}` : data.timings[name];
          let state: "past" | "next" | "later" = "later";
          if (name === next) state = "next";
          else if (Number.isFinite(epoch) && epoch < now) state = "past";
          if (name === "Sunrise") {
            return (
              <PrayerRow key={name} name={name} time={display} state={state} />
            );
          }
          const rem = reminderFor?.(name);
          return (
            <PrayerRow
              key={name}
              name={name}
              time={display}
              state={state}
              reminder={rem}
            />
          );
        })}
      </View>
    </>
  );
}