import { useEffect, useState } from "react";

import { Row, Section } from "../../src/design-system/Row";
import { Text } from "../../src/design-system/Text";
import { grantAiReflectionConsent, hasAiReflectionConsent, revokeAiReflectionConsent } from "../../src/lib/ai-consent";
import { SettingsPage } from "../../src/screens/mihrab/SettingsPage";

export default function AiConsentSettingsScreen() {
  const [allowed, setAllowed] = useState(false);
  useEffect(() => {
    void hasAiReflectionConsent().then(setAllowed);
  }, []);
  return (
    <SettingsPage title="AI consent">
      <Text variant="secondary">Written notes may be sent only after you agree. Recordings stay on this device.</Text>
      <Section title="Consent" top={12}>
        <Row
          first
          kind="switch"
          title="Allow AI reflections"
          value={allowed}
          onPress={() => {
            const next = !allowed;
            setAllowed(next);
            void (next ? grantAiReflectionConsent() : revokeAiReflectionConsent());
          }}
        />
      </Section>
      <Text variant="small">Five free saved AI reflections apply to each account. A shared daily limit applies to everyone, including Plus.</Text>
    </SettingsPage>
  );
}
