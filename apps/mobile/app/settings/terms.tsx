import { Linking, View } from "react-native";

import { Button } from "../../src/design-system/Button";
import { Text } from "../../src/design-system/Text";
import { CANONICAL_SITE_ORIGIN, LEGAL_TERMS_URL } from "../../src/lib/legal-urls";
import { SettingsPage } from "../../src/screens/mihrab/SettingsPage";

export default function SettingsTermsScreen() {
  return (
    <SettingsPage title="Terms">
      <View style={{ gap: 12 }}>
        <Text variant="secondary">By using DeenNotes you agree to these practical expectations:</Text>
        <Text variant="secondary">The app is for education, reflection, and personal organisation. It is not a substitute for scholars, imams, clinicians, or lawyers.</Text>
        <Text variant="secondary">Nothing in the product is religious verdict, medical, or legal advice.</Text>
        <Text variant="secondary">Subscriptions are billed and managed by Apple according to App Store rules.</Text>
        <Text variant="secondary">Use DeenNotes respectfully. Do not abuse people, scrape the service, or misuse shared content.</Text>
        <Text variant="secondary">Quran text, audio, tafsir excerpts, and prayer times may come from third-party sources and can differ by method or region.</Text>
        <Button kind="quiet" label="Terms on the web" onPress={() => void Linking.openURL(LEGAL_TERMS_URL).catch(() => {})} />
        <Button kind="text" label="Open DeenNotes home" onPress={() => void Linking.openURL(CANONICAL_SITE_ORIGIN).catch(() => {})} />
      </View>
    </SettingsPage>
  );
}
