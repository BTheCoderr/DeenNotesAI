import { Row, Section } from "../../src/design-system/Row";
import { useMobileAppearanceControl } from "../../src/hooks/useMobileAppearance";
import { SettingsPage } from "../../src/screens/mihrab/SettingsPage";
import type { Appearance } from "../../src/theme/ThemeProvider";

export default function AppearanceSettingsScreen() {
  const { appearance, setAppearance } = useMobileAppearanceControl();
  const options: { id: Appearance; title: string }[] = [
    { id: "light", title: "Light" },
    { id: "dark", title: "Dark" },
    { id: "auto", title: "Match system" },
  ];
  return (
    <SettingsPage title="Appearance">
      <Section title="Look" top={8}>
        {options.map((opt, index) => (
          <Row
            key={opt.id}
            first={index === 0}
            kind="choice"
            title={opt.title}
            selected={appearance === opt.id}
            onPress={() => setAppearance(opt.id)}
          />
        ))}
      </Section>
    </SettingsPage>
  );
}
