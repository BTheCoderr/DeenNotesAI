import * as Linking from "expo-linking";
import { View } from "react-native";

import { PRAYER_REMINDER_PRAYERS, PRAYER_SPECIAL_REMINDERS } from "../contracts/prayer-preferences";
import { Button } from "../design-system/Button";
import { Segmented } from "../design-system/Fields";
import { Row } from "../design-system/Row";
import { ErrorNote, Skeleton } from "../design-system/Status";
import { Text } from "../design-system/Text";
import { useReminderStatus } from "../hooks/useReminderStatus";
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
  const anyOn = Boolean(prefs && (Object.values(prefs.prayers).some(Boolean) || prefs.jumuah || prefs.suhoor || prefs.iftar));
  const status = useReminderStatus(anyOn);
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
      {!message && anyOn && status.permission && status.permission !== "granted" ? (
        <ErrorNote>Notifications are off for DeenNotes, so these reminders cannot arrive. Your choices are kept.</ErrorNote>
      ) : null}
      {status.permission === "denied" ? <Button kind="text" label="Open Settings" onPress={() => void Linking.openSettings().catch(() => {})} /> : null}
      {anyOn && status.permission === "granted" && status.through ? (
        <Text variant="small" style={{ marginTop: 10 }}>
          Set on this phone through {status.through}. Opening DeenNotes keeps them going, and updates them if you travel.
        </Text>
      ) : null}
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
      <Row first kind="switch" title="Play a sound" sub="Your phone’s own notification sound, not an adhan" value={prefs.sound} onPress={() => void reminders.setSound(!prefs.sound)} />
      <Row title="Send a test reminder" sub="Silent mode and Focus still apply" onPress={() => void reminders.test()} />
      {PRAYER_SPECIAL_REMINDERS.map((key) => (
        <Row
          key={key}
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
