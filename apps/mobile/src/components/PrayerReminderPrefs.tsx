import { View } from "react-native";

import { PRAYER_REMINDER_PRAYERS, PRAYER_SPECIAL_REMINDERS } from "../contracts/prayer-preferences";
import { Segmented } from "../design-system/Fields";
import { Row } from "../design-system/Row";
import { ErrorNote, Skeleton } from "../design-system/Status";
import { Text } from "../design-system/Text";
import { usePremium } from "../hooks/usePremium";
import { usePremiumFeatureFlags } from "../hooks/usePremiumFeatureFlags";
import type { usePrayerReminders } from "../hooks/usePrayerReminders";

const NAMES = { fajr: "Fajr", dhuhr: "Dhuhr", asr: "Asr", maghrib: "Maghrib", isha: "Isha" } as const;
const SPECIAL = {
  jumuah: { title: "Jumu’ah", sub: "Fridays" },
  suhoor: { title: "Suhoor", sub: "In Ramadan" },
  iftar: { title: "Iftar", sub: "In Ramadan" },
} as const;

type Props = {
  /** Shared with the bells on the Prayer page, so both always agree. */
  reminders: ReturnType<typeof usePrayerReminders>;
  /** Close whatever holds this list before the Plus page opens. */
  beforePlus?: () => void;
};

/** The five daily reminders are free. The extra ones belong to Plus. */
export function PrayerReminderPrefs({ reminders, beforePlus }: Props) {
  const { openPaywall } = usePremium();
  const { canUseAdvancedPrayerReminders: extra } = usePremiumFeatureFlags();
  const { prefs, message, toggle, change } = reminders;
  if (!prefs) return <Skeleton height={220} />;

  function plus() {
    beforePlus?.();
    openPaywall("advanced_prayer_reminders");
  }

  return (
    <View>
      {PRAYER_REMINDER_PRAYERS.map((prayer, index) => (
        <Row key={prayer} first={index === 0} kind="switch" title={NAMES[prayer]} value={prefs.prayers[prayer]} onPress={() => void toggle(prayer)} />
      ))}
      {message ? <ErrorNote>{message}</ErrorNote> : null}
      <Text variant="subheading" accessibilityRole="header" style={{ marginTop: 18, marginBottom: 8 }}>
        Minutes before
      </Text>
      <Segmented
        label="Minutes before each prayer"
        value={String(prefs.leadMinutes)}
        onChange={(next) => {
          const minutes = Number(next) as typeof prefs.leadMinutes;
          if (minutes === 30 && !extra) return plus();
          void change((prev) => ({ ...prev, leadMinutes: minutes }), false);
        }}
        options={["0", "5", "10", "15", "30"].map((id) => ({ id, label: id }))}
      />
      <View style={{ height: 10 }} />
      {PRAYER_SPECIAL_REMINDERS.map((key, index) => (
        <Row
          key={key}
          first={index === 0}
          kind="switch"
          title={SPECIAL[key].title}
          sub={extra ? SPECIAL[key].sub : `${SPECIAL[key].sub}, with Plus`}
          value={extra && prefs[key]}
          onPress={() => {
            if (!extra) return plus();
            void change((prev) => ({ ...prev, [key]: !prev[key] }), !prefs[key]);
          }}
        />
      ))}
    </View>
  );
}
