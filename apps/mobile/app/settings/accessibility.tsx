import { Row, Section } from "../../src/design-system/Row";
import { Text } from "../../src/design-system/Text";
import { useReadingSize } from "../../src/hooks/useReadingSize";
import { READING_SIZE_OPTIONS } from "../../src/lib/reading-size-storage";
import { SettingsPage } from "../../src/screens/mihrab/SettingsPage";
import { useTheme } from "../../src/theme/ThemeProvider";

export default function AccessibilitySettingsScreen() {
  const { readingSize, setReadingSize } = useReadingSize();
  const { still } = useTheme();
  return (
    <SettingsPage title="Accessibility">
      <Section title="Reading size" top={8}>
        {READING_SIZE_OPTIONS.map((opt, index) => (
          <Row key={opt.id} first={index === 0} kind="choice" title={opt.label} selected={readingSize === opt.id} onPress={() => setReadingSize(opt.id)} />
        ))}
      </Section>
      <Section title="Motion">
        <Text variant="secondary">{still ? "Reduce Motion is on. Sheets and headers skip animation." : "Reduce Motion follows the system setting."}</Text>
      </Section>
    </SettingsPage>
  );
}
