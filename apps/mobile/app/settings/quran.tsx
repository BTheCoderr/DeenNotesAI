import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";

import { Segmented } from "../../src/design-system/Fields";
import { Row, Section } from "../../src/design-system/Row";
import { Skeleton } from "../../src/design-system/Status";
import { ArabicText, Text } from "../../src/design-system/Text";
import { useReadingSize } from "../../src/hooks/useReadingSize";
import { DEFAULT_TRANSLATION_ID, readMobileQuranPrefs, writeMobileQuranPrefs } from "../../src/lib/mobile-quran-prefs";
import { fetchMobileTranslations } from "../../src/lib/quran/translations";
import { READING_SIZE_OPTIONS } from "../../src/lib/reading-size-storage";
import { SettingsPage } from "../../src/screens/mihrab/SettingsPage";

export default function QuranTextSettingsScreen() {
  const { readingSize, setReadingSize } = useReadingSize();
  const [translationId, setTranslationId] = useState(DEFAULT_TRANSLATION_ID);
  const [focus, setFocus] = useState(false);
  const query = useQuery({ queryKey: ["mobile", "quran", "translations"], queryFn: fetchMobileTranslations, staleTime: 86_400_000 });

  useEffect(() => {
    let alive = true;
    void readMobileQuranPrefs().then((prefs) => {
      if (!alive) return;
      setTranslationId(prefs.translationId ?? DEFAULT_TRANSLATION_ID);
      setFocus(Boolean(prefs.immersiveReading));
    });
    return () => {
      alive = false;
    };
  }, []);

  const translations = (query.data ?? []).filter((row) => row.id && ((row.languageName ?? "").toLowerCase() === "english" || row.id === translationId));

  return (
    <SettingsPage title="Text and translation">
      <Section title="Reading size" top={4}>
        <Segmented label="Reading size" value={readingSize} onChange={setReadingSize} options={READING_SIZE_OPTIONS} />
        <ArabicText center style={{ marginTop: 18 }}>
          بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ
        </ArabicText>
      </Section>
      <Row first kind="switch" title="Focus mode" sub="Starts with the Arabic alone, and quieter controls" value={focus} onPress={() => { setFocus(!focus); void writeMobileQuranPrefs({ immersiveReading: !focus }); }} />
      <Section title="Translation" top={22}>
        {translations.length ? (
          translations.map((row, index) => (
            <Row
              key={row.id}
              first={index === 0}
              kind="choice"
              title={row.name ?? row.authorName ?? "Translation"}
              sub={row.authorName && row.authorName !== row.name ? row.authorName : undefined}
              selected={row.id === translationId}
              onPress={() => {
                if (!row.id) return;
                setTranslationId(row.id);
                void writeMobileQuranPrefs({ translationId: row.id });
              }}
            />
          ))
        ) : query.isError ? (
          <Text variant="secondary">The list needs a connection. Your last choice is still in use.</Text>
        ) : (
          <Skeleton height={180} />
        )}
      </Section>
    </SettingsPage>
  );
}
