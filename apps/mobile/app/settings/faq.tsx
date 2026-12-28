import { Linking, View } from "react-native";

import { Button } from "../../src/design-system/Button";
import { Text } from "../../src/design-system/Text";
import { LEGAL_CONTACT_URL } from "../../src/lib/legal-urls";
import { SettingsPage } from "../../src/screens/mihrab/SettingsPage";

const ITEMS: { q: string; a: string }[] = [
  { q: "Does DeenNotes give rulings?", a: "No. It helps you keep what you read and hear. Take religious questions to a scholar or your imam." },
  { q: "Where are my notes kept?", a: "Ayah notes, personal notes and recordings stay on this phone. AI reflections are kept in your account when you are signed in. You can copy the notes on this phone from Privacy and AI." },
  { q: "Why do prayer times differ from my masjid?", a: "There are several ways to calculate them, and two ways to set Asr. You can change both in Times and reminders. Follow your masjid where it differs." },
  { q: "How do reminders work?", a: "They come from this phone, using your city and calculation. Open DeenNotes now and then so it can set the next days." },
  { q: "What happens when I am offline?", a: "Surahs you opened before stay readable, and prayer times come from the month saved on your phone. Listening needs a connection unless you saved the recitation with Plus." },
  { q: "What does Plus add?", a: "Khutbah recording, saved recitation, extra reminders, and AI help beyond the five free uses, within a shared daily limit. Reading the Quran, basic prayer times and writing notes are always free." },
  { q: "How do I restore my subscription?", a: "Open DeenNotes Plus in Settings and choose Restore. Use the same Apple Account you subscribed with." },
];

export default function SettingsFaqScreen() {
  return (
    <SettingsPage title="Common questions">
      <View style={{ gap: 16 }}>
        {ITEMS.map((item) => (
          <View key={item.q} style={{ gap: 6 }}>
            <Text variant="subheading">{item.q}</Text>
            <Text variant="secondary">{item.a}</Text>
          </View>
        ))}
        <Button kind="quiet" label="Ask something else" onPress={() => void Linking.openURL(LEGAL_CONTACT_URL).catch(() => {})} />
      </View>
    </SettingsPage>
  );
}
