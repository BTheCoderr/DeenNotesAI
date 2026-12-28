import { Share } from "react-native";

import { Button } from "../../src/design-system/Button";
import { Text } from "../../src/design-system/Text";
import { SettingsPage } from "../../src/screens/mihrab/SettingsPage";

const INVITE_URL = "https://deennotesai.netlify.app/app";

export default function SettingsInviteScreen() {
  async function invite() {
    await Share.share({
      message: `DeenNotes — Quran reading, prayer times, and private reflections.\n${INVITE_URL}`,
      url: INVITE_URL,
    });
  }

  return (
    <SettingsPage title="Invite a friend">
      <Text variant="secondary">Share DeenNotes with someone who wants a calmer Quran, prayer, and reflection habit.</Text>
      <Button label="Share invite" onPress={() => void invite()} style={{ marginTop: 16 }} />
    </SettingsPage>
  );
}
