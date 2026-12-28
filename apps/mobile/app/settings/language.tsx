import { useEffect, useState } from "react";

import { REFLECTION_LANGUAGE_OPTIONS, type ReflectionLanguageCode } from "../../src/contracts/quran-preferences";
import { Row, Section } from "../../src/design-system/Row";
import { readMobileQuranPrefs, writeMobileQuranPrefs } from "../../src/lib/mobile-quran-prefs";
import { SettingsPage } from "../../src/screens/mihrab/SettingsPage";

export default function LanguageSettingsScreen() {
  const [language, setLanguage] = useState<ReflectionLanguageCode>("en");
  useEffect(() => {
    void readMobileQuranPrefs().then((prefs) => setLanguage(prefs.language ?? "en"));
  }, []);
  return (
    <SettingsPage title="Language">
      <Section title="Reflection language" top={8}>
        {REFLECTION_LANGUAGE_OPTIONS.map((opt, index) => (
          <Row
            key={opt.code}
            first={index === 0}
            kind="choice"
            title={opt.label}
            selected={language === opt.code}
            onPress={() => {
              setLanguage(opt.code);
              void writeMobileQuranPrefs({ language: opt.code });
            }}
          />
        ))}
      </Section>
    </SettingsPage>
  );
}
