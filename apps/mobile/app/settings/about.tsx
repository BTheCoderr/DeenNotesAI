import Constants from "expo-constants";
import { Linking, View } from "react-native";

import { P, SettingsDocScreen } from "../../src/components/settings/SettingsDocScreen";
import { Button } from "../../src/design-system/Button";
import { Section } from "../../src/design-system/Row";
import { Text } from "../../src/design-system/Text";
import {
  CANONICAL_SITE_ORIGIN,
  LEGAL_CONTACT_URL,
  LEGAL_PRIVACY_URL,
  LEGAL_TERMS_URL,
} from "../../src/lib/legal-urls";

export default function SettingsAboutScreen() {
  const v = Constants.expoConfig?.version ?? "1.0.0";

  return (
    <SettingsDocScreen title="About">
      <P>
        Version {v}. DeenNotes helps Muslims capture khutbahs, reflections, Qur&apos;an notes, prayer routines, and
        reminders in one calm place — for reflection, organization, and learning support alongside your worship.
      </P>
      <P>
        DeenNotes does not replace qualified scholars, imām-s, or local masjid leadership. Use it to organise what you
        heard, what you read, and what you intend to act on — then turn to trustworthy people for rulings, counselling,
        or community decisions.
      </P>
      <Section title="Help & legal" top={20}>
        <View style={{ gap: 10 }}>
          <Button
            label="Contact support"
            onPress={() => void Linking.openURL(LEGAL_CONTACT_URL).catch(() => {})}
          />
          <Button
            kind="quiet"
            label="Privacy policy"
            onPress={() => void Linking.openURL(LEGAL_PRIVACY_URL).catch(() => {})}
          />
          <Button
            kind="quiet"
            label="Terms of use"
            onPress={() => void Linking.openURL(LEGAL_TERMS_URL).catch(() => {})}
          />
          <Button
            kind="quiet"
            label="Open website"
            onPress={() => void Linking.openURL(CANONICAL_SITE_ORIGIN).catch(() => {})}
          />
        </View>
      </Section>
      <Text variant="small">Build {v}</Text>
    </SettingsDocScreen>
  );
}
