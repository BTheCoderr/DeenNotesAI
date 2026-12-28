import { useEffect, useState } from "react";

import { Button } from "../../src/design-system/Button";
import { Row, Section } from "../../src/design-system/Row";
import { Text } from "../../src/design-system/Text";
import { useMobileSession } from "../../src/hooks/useMobileSession";
import {
  DEFAULT_TODAY_DASHBOARD,
  TODAY_SECTION_LABELS,
  moveTodaySection,
  setTodaySectionHidden,
  type TodayDashboardPrefs,
} from "../../src/lib/today-dashboard/dashboard";
import { readTodayDashboard, writeTodayDashboard } from "../../src/lib/today-dashboard/dashboard-storage";
import { SettingsPage } from "../../src/screens/mihrab/SettingsPage";

export default function CustomizeTodayScreen() {
  const owner = useMobileSession().session?.user.id ?? null;
  const [prefs, setPrefs] = useState<TodayDashboardPrefs>(DEFAULT_TODAY_DASHBOARD);

  useEffect(() => {
    void readTodayDashboard(owner).then(setPrefs);
  }, [owner]);

  async function save(next: TodayDashboardPrefs) {
    setPrefs(next);
    await writeTodayDashboard(owner, next);
  }

  return (
    <SettingsPage title="Customize Today">
      <Text variant="secondary">Move sections with the buttons. Dragging is optional.</Text>
      <Section title="Primary focus" top={12}>
        {([
          ["quran", "Quran"],
          ["salah", "Salah"],
          ["reflection", "Reflection"],
        ] as const).map(([id, label], index) => (
          <Row key={id} first={index === 0} kind="choice" title={label} selected={prefs.focus === id} onPress={() => void save({ ...prefs, focus: prefs.focus === id ? null : id })} />
        ))}
      </Section>
      <Section title="Sections">
        {prefs.order.map((id, index) => {
          const hidden = prefs.hidden.includes(id);
          return (
            <Row
              key={id}
              first={index === 0}
              title={TODAY_SECTION_LABELS[id]}
              sub={hidden ? "Hidden" : "Shown"}
              onPress={() => void save(setTodaySectionHidden(prefs, id, !hidden))}
            />
          );
        })}
      </Section>
      <Section title="Order">
        {prefs.order.map((id, index) => (
          <Row
            key={`move-${id}`}
            first={index === 0}
            title={TODAY_SECTION_LABELS[id]}
            sub="Move up"
            onPress={() => void save(moveTodaySection(prefs, id, -1))}
          />
        ))}
        {prefs.order.map((id) => (
          <Button key={`down-${id}`} kind="text" label={`Move ${TODAY_SECTION_LABELS[id]} down`} onPress={() => void save(moveTodaySection(prefs, id, 1))} />
        ))}
      </Section>
      <Button kind="quiet" label="Restore hidden sections" onPress={() => void save({ ...prefs, hidden: [] })} />
      <Button kind="text" label="Reset to the default layout" onPress={() => void save({ ...DEFAULT_TODAY_DASHBOARD, order: [...DEFAULT_TODAY_DASHBOARD.order], hidden: [...DEFAULT_TODAY_DASHBOARD.hidden] })} />
    </SettingsPage>
  );
}
