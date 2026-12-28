import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { useRouter } from "expo-router";

import { FALLBACK_MOBILE_RECITER_ID, fetchRecitations } from "../../src/api/quran";
import type { RecitationResourceDto } from "../../src/api/types";
import { REFLECTION_LANGUAGE_OPTIONS, type ReflectionLanguageCode } from "../../src/contracts/quran-preferences";
import { Row, Section } from "../../src/design-system/Row";
import { Text } from "../../src/design-system/Text";
import { useReadingSize } from "../../src/hooks/useReadingSize";
import { readMobileQuranPrefs, writeMobileQuranPrefs } from "../../src/lib/mobile-quran-prefs";
import { QURAN_PLAYBACK_RATES, formatPlaybackRate, repeatModeLabel, type QuranPlaybackRate, type QuranRepeatMode } from "../../src/lib/quran/quran-playback-policy";
import { fetchMobileTranslations, type MobileTranslation } from "../../src/lib/quran/translations";
import { READING_SIZE_OPTIONS } from "../../src/lib/reading-size-storage";
import { readRecitersSnapshot, writeRecitersSnapshot } from "../../src/lib/reciters-snapshot-storage";
import { SettingsPage } from "../../src/screens/mihrab/SettingsPage";

export default function QuranSettingsScreen() {
  const router = useRouter();
  const { readingSize, setReadingSize } = useReadingSize();
  const [language, setLanguage] = useState<ReflectionLanguageCode>("en");
  const [immersive, setImmersive] = useState(false);
  const [translationId, setTranslationId] = useState(20);
  const [reciterId, setReciterId] = useState(FALLBACK_MOBILE_RECITER_ID);
  const [playbackRate, setPlaybackRate] = useState<QuranPlaybackRate>(1);
  const [repeatMode, setRepeatMode] = useState<QuranRepeatMode>("off");
  const [offlineReciters, setOfflineReciters] = useState<RecitationResourceDto[]>([]);
  const translationsQ = useQuery({
    queryKey: ["mobile", "quran", "translations"],
    queryFn: fetchMobileTranslations,
    staleTime: 86_400_000,
  });
  const recitationsQ = useQuery({
    queryKey: ["mobile", "quran", "recitations"],
    queryFn: fetchRecitations,
    staleTime: 86_400_000,
  });
  const reciters = recitationsQ.data?.length ? recitationsQ.data : offlineReciters;

  useEffect(() => {
    void readMobileQuranPrefs().then((p) => {
      setLanguage(p.language ?? "en");
      setImmersive(Boolean(p.immersiveReading));
      setTranslationId(p.translationId ?? 20);
      setReciterId(p.reciterId?.trim() || FALLBACK_MOBILE_RECITER_ID);
      setPlaybackRate(p.playbackRate ?? 1);
      setRepeatMode(p.repeatMode ?? "off");
    });
    void readRecitersSnapshot().then((s) => {
      if (s?.items?.length) setOfflineReciters(s.items);
    });
  }, []);

  useEffect(() => {
    if (recitationsQ.data?.length) void writeRecitersSnapshot(recitationsQ.data);
  }, [recitationsQ.data]);

  const translations: MobileTranslation[] = translationsQ.data ?? [];

  return (
    <SettingsPage title="Quran">
      <Section title="Arabic font size" top={8}>
        {READING_SIZE_OPTIONS.map((opt, index) => (
          <Row key={opt.id} first={index === 0} kind="choice" title={opt.label} selected={readingSize === opt.id} onPress={() => setReadingSize(opt.id)} />
        ))}
      </Section>
      <Section title="Translation">
        {translations.length ? translations.filter((t) => (t.languageName ?? "").toLowerCase() === "english" || t.id === translationId).slice(0, 12).map((t, index) => (
          <Row
            key={t.id ?? index}
            first={index === 0}
            kind="choice"
            title={t.name ?? `Translation ${t.id}`}
            sub={[t.authorName, t.languageName].filter(Boolean).join(" · ")}
            selected={t.id === translationId}
            onPress={() => {
              if (!t.id) return;
              setTranslationId(t.id);
              void writeMobileQuranPrefs({ translationId: t.id });
            }}
          />
        )) : (
          <Text variant="secondary">{translationsQ.isError ? "Translations need a connection." : "Loading translations…"}</Text>
        )}
      </Section>
      <Section title="Reciter">
        <Row first kind="choice" title="Default" selected={reciterId === FALLBACK_MOBILE_RECITER_ID} onPress={() => { setReciterId(FALLBACK_MOBILE_RECITER_ID); void writeMobileQuranPrefs({ reciterId: FALLBACK_MOBILE_RECITER_ID }); }} />
        {reciters.slice(0, 16).map((r) => {
          const id = String(r.id);
          return (
            <Row key={id} kind="choice" title={r.reciterName ?? r.translatedName ?? `Reciter ${id}`} selected={id === reciterId} onPress={() => { setReciterId(id); void writeMobileQuranPrefs({ reciterId: id }); }} />
          );
        })}
      </Section>
      <Section title="Playback">
        {QURAN_PLAYBACK_RATES.map((rate, index) => (
          <Row key={rate} first={index === 0} kind="choice" title={formatPlaybackRate(rate)} selected={playbackRate === rate} onPress={() => { setPlaybackRate(rate); void writeMobileQuranPrefs({ playbackRate: rate }); }} />
        ))}
        {(["off", "ayah", "surah"] as QuranRepeatMode[]).map((mode) => (
          <Row key={mode} kind="choice" title={repeatModeLabel(mode)} selected={repeatMode === mode} onPress={() => { setRepeatMode(mode); void writeMobileQuranPrefs({ repeatMode: mode }); }} />
        ))}
      </Section>
      <Section title="Reading mode">
        <Row first kind="switch" title="Focus mode" sub="Larger Arabic and quieter controls in the reader" value={immersive} onPress={() => { const next = !immersive; setImmersive(next); void writeMobileQuranPrefs({ immersiveReading: next }); }} />
      </Section>
      <Section title="Reflection language">
        {REFLECTION_LANGUAGE_OPTIONS.map((opt, index) => (
          <Row key={opt.code} first={index === 0} kind="choice" title={opt.label} selected={language === opt.code} onPress={() => { setLanguage(opt.code); void writeMobileQuranPrefs({ language: opt.code }); }} />
        ))}
      </Section>
      <Section title="Listening storage">
        <Text variant="secondary">
          Recitation can cache on this device for steadier listening. Nothing uploads unless you share. Offline surah bundles stay with DeenNotes Plus.
        </Text>
      </Section>
      <Row title="Offline reading" sub="Surahs kept on this device" onPress={() => router.push("/settings/offline")} />
    </SettingsPage>
  );
}
