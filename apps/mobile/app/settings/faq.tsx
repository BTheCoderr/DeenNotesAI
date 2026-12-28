import { Linking, View } from "react-native";

import { Button } from "../../src/design-system/Button";
import { Text } from "../../src/design-system/Text";
import { LEGAL_CONTACT_URL } from "../../src/lib/legal-urls";
import { SettingsPage } from "../../src/screens/mihrab/SettingsPage";

const ITEMS: { q: string; a: string }[] = [
  {
    q: "What is DeenNotes?",
    a: "A private-first companion for Muslims: capture khutbahs and reminders, jot Quran reflections, see prayer times, and keep notes organized on mobile and web.",
  },
  {
    q: "Is DeenNotes a fatwa app?",
    a: "No. DeenNotes does not issue rulings or replace your imam, scholar, or local authority. Verify religious questions with trustworthy people.",
  },
  {
    q: "How do Quran reflections work?",
    a: "You choose verses, add notes beside Arabic and translation when available, and save privately. Nothing is posted publicly unless you share it yourself.",
  },
  {
    q: "How do prayer reminders work?",
    a: "If you allow notifications, local alerts use your saved calculation method and location. You can turn them off anytime. In-app times still update when you open Today or Prayer.",
  },
  {
    q: "How does khutbah recording work?",
    a: "Plus members can record on this device. Audio stays local. Crafting a reflection uses the written notes you approve.",
  },
  {
    q: "Why do prayer times vary?",
    a: "Regions use different calculation methods, Asr rules, and high-latitude adjustments. Small differences between apps and community timetables are normal.",
  },
  {
    q: "What is DeenNotes Plus?",
    a: "Plus adds optional tools such as khutbah recording, offline audio, advanced reminders, and advanced planning. Free paths still cover daily prayer, calendar browsing, Quran reading, personal notes, and the Ramadan companion. AI reflections are never unlimited.",
  },
  {
    q: "How do I restore my subscription?",
    a: "Open Settings, then DeenNotes Plus, then Restore purchases. You can also manage subscriptions in Apple ID subscriptions.",
  },
];

export default function SettingsFaqScreen() {
  return (
    <SettingsPage title="FAQ">
      <View style={{ gap: 16 }}>
        {ITEMS.map((item) => (
          <View key={item.q} style={{ gap: 6 }}>
            <Text variant="subheading">{item.q}</Text>
            <Text variant="secondary">{item.a}</Text>
          </View>
        ))}
        <Text variant="secondary">Still stuck? Send feedback and we will reply with care.</Text>
        <Button kind="quiet" label="Open contact form" onPress={() => void Linking.openURL(LEGAL_CONTACT_URL).catch(() => {})} />
      </View>
    </SettingsPage>
  );
}
