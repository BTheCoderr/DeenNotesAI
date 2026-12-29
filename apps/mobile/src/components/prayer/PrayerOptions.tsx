import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useState } from "react";
import { View } from "react-native";

import { Segmented } from "../../design-system/Fields";
import { Row, Section } from "../../design-system/Row";
import { Text } from "../../design-system/Text";
import type { usePrayerReminders } from "../../hooks/usePrayerReminders";
import { readMobilePrayerLocationPrefs, writeMobilePrayerLocationPrefs, type MobilePrayerLocationPrefs } from "../../lib/mobile-prayer-prefs";
import { bumpPrayerNotificationSchedule } from "../../lib/notifications/prayer-schedule-signal";
import { CALCULATION_METHOD_OPTIONS, coerceCalculationMethod } from "../../lib/prayer/prayer-methods";
import { PrayerReminderPrefs } from "../PrayerReminderPrefs";

type Props = {
  reminders: ReturnType<typeof usePrayerReminders>;
  beforePlus?: () => void;
  onChanged?: () => void;
};

/** Reminders, Asr, calculation, clock and Hijri date. The same list serves the Prayer page and Settings. */
export function PrayerOptions({ reminders, beforePlus, onChanged }: Props) {
  const queryClient = useQueryClient();
  const [prefs, setPrefs] = useState<Partial<MobilePrayerLocationPrefs>>({});

  useEffect(() => {
    let alive = true;
    void readMobilePrayerLocationPrefs().then((saved) => {
      if (alive && saved) setPrefs(saved);
    });
    return () => {
      alive = false;
    };
  }, []);

  const save = useCallback(
    (patch: Partial<MobilePrayerLocationPrefs>) => {
      setPrefs((prev) => ({ ...prev, ...patch }));
      void writeMobilePrayerLocationPrefs(patch).then(async () => {
        onChanged?.();
        bumpPrayerNotificationSchedule();
        await queryClient.invalidateQueries({ queryKey: ["prayer"] });
      });
    },
    [onChanged, queryClient],
  );

  const method = coerceCalculationMethod(prefs.method);
  return (
    <View>
      <Section title="Remind me at" top={4}>
        <PrayerReminderPrefs reminders={reminders} beforePlus={beforePlus} />
      </Section>
      <Section title="Asr" top={24}>
        <Segmented
          label="Asr"
          value={prefs.school === 1 ? "hanafi" : "standard"}
          onChange={(next) => save({ school: next === "hanafi" ? 1 : 0 })}
          options={[
            { id: "standard", label: "Standard" },
            { id: "hanafi", label: "Hanafi" },
          ]}
        />
      </Section>
      <Section title="Clock" top={24}>
        <Segmented
          label="Clock"
          value={prefs.timeFormat ?? "system"}
          onChange={(next) => save({ timeFormat: next })}
          options={[
            { id: "system", label: "iPhone" },
            { id: "12", label: "12 hour" },
            { id: "24", label: "24 hour" },
          ]}
        />
      </Section>
      <Section title="Calculation" top={24}>
        {CALCULATION_METHOD_OPTIONS.map((row, index) => (
          <Row key={row.id} first={index === 0} kind="choice" title={row.label} selected={method === row.id} onPress={() => save({ method: row.id })} />
        ))}
      </Section>
      <Section title="Hijri date" top={24}>
        <Text variant="secondary" style={{ marginBottom: 10 }}>
          Move the calculated date by a day or two if your community saw the moon at another time.
        </Text>
        <Segmented
          label="Days to add to the Hijri date"
          value={String(prefs.adjustment ?? 0)}
          onChange={(next) => save({ adjustment: Number(next) })}
          options={[
            { id: "-2", label: "−2" },
            { id: "-1", label: "−1" },
            { id: "0", label: "0" },
            { id: "1", label: "+1" },
            { id: "2", label: "+2" },
          ]}
        />
      </Section>
    </View>
  );
}
