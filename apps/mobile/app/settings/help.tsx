import Constants from "expo-constants";
import { useRouter } from "expo-router";
import { Linking, Share } from "react-native";

import { Row, Section } from "../../src/design-system/Row";
import { Text } from "../../src/design-system/Text";
import { CANONICAL_SITE_ORIGIN, LEGAL_CONTACT_URL, LEGAL_TERMS_URL } from "../../src/lib/legal-urls";
import { showToast } from "../../src/lib/toast";
import { SettingsPage } from "../../src/screens/mihrab/SettingsPage";

const INVITE_URL = `${CANONICAL_SITE_ORIGIN}/app`;

function openPage(url: string) {
  void Linking.openURL(url).catch(() => showToast("The page did not open"));
}

export default function HelpSettingsScreen() {
  const router = useRouter();
  return (
    <SettingsPage title="Help and about">
      <Row first title="Common questions" onPress={() => router.push("/settings/faq")} />
      <Row title="Send feedback" sub="Opens the contact page" onPress={() => openPage(LEGAL_CONTACT_URL)} />
      <Row title="Invite a friend" onPress={() => void Share.share({ message: `DeenNotes, for reading the Quran, prayer times and private notes.\n${INVITE_URL}` }).catch(() => {})} />
      <Row title="Terms" onPress={() => openPage(LEGAL_TERMS_URL)} />
      <Text variant="secondary" style={{ marginTop: 20 }}>
        DeenNotes helps you keep what you read and hear. It does not give rulings or replace a scholar, your imam or your masjid.
      </Text>
      <Text variant="small" style={{ marginTop: 14 }}>
        Version {Constants.expoConfig?.version ?? ""}
      </Text>
      {__DEV__ ? (
        <Section title="Developer builds only">
          <Row first title="Replay onboarding" onPress={() => router.replace("/onboarding")} />
          <Row title="Development tools" onPress={() => router.push("/internal/qa")} />
          <Row title="Beta feedback" onPress={() => router.push("/settings/beta-feedback")} />
        </Section>
      ) : null}
    </SettingsPage>
  );
}
