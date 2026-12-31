import type { Href } from "expo-router";
import { useState } from "react";
import { View } from "react-native";

import { Button } from "../../design-system/Button";
import { Row } from "../../design-system/Row";
import { useLibrary } from "../../hooks/useLibrary";
import { reflectionsOn } from "../../lib/library/sources";
import { dayLabel } from "../../lib/notes/day-label";

/** Everything else written about this ayah, shown only when asked for, and a way to write one more beside it. */
export function AyahThoughts({ chapter, verse, saved, go }: { chapter: number; verse: number; /** This ayah already holds a kept thought. */ saved: boolean; /** Leaves the sheet safely, then opens the page. */ go: (href: Href) => void }) {
  const { entries } = useLibrary();
  const [open, setOpen] = useState(false);
  const others = reflectionsOn(entries, `${chapter}:${verse}`).filter((row) => row.id !== `ayah-${chapter}-${verse}`);
  if (!others.length && !saved) return null;
  return (
    <View style={{ marginTop: 10 }}>
      {others.length ? (
        <Button
          kind="text"
          label={open ? "Hide other reflections" : `Show ${others.length} other ${others.length === 1 ? "reflection" : "reflections"} on this ayah`}
          onPress={() => setOpen(!open)}
        />
      ) : null}
      {open
        ? others.map((row, index) => (
            <Row key={row.id} first={index === 0} title={row.body.length > 90 ? `${row.body.slice(0, 90).trim()}…` : row.body} sub={[row.heading, row.at ? dayLabel(row.at) : ""].filter(Boolean).join(", ")} onPress={() => go(row.href)} />
          ))
        : null}
      <Button kind="text" label="Write another reflection on this ayah" onPress={() => go(`/compose/plain_note?verse=${chapter}:${verse}`)} />
    </View>
  );
}
