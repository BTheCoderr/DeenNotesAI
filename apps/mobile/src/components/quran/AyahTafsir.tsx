import AsyncStorage from "@react-native-async-storage/async-storage";
import { useQuery } from "@tanstack/react-query";
import { View } from "react-native";
import { attributedPassage, liveSources, type TafsirSource } from "@shared/ayah-tafsir";
import { splitQuranApiJson } from "../../api/types";
import { apiUrl } from "../../lib/apiBase";
import { Button } from "../../design-system/Button";
import { Row } from "../../design-system/Row";
import { Skeleton, StateMessage } from "../../design-system/Status";
import { ArabicText, Text } from "../../design-system/Text";
import { ayahReference } from "../../lib/quran/surah-names";
import { useTheme } from "../../theme/ThemeProvider";
import { font } from "../../theme/tokens";

async function load(path: string, signal: AbortSignal) {
  const response = await fetch(apiUrl(path), { signal });
  if (!response.ok) throw new Error("Tafsir unavailable");
  const { data, meta } = splitQuranApiJson<Record<string, unknown>>(await response.json());
  if (meta?.servingMode !== "live" || meta.offlineReflectionDataset !== false) throw new Error("Live commentary unavailable");
  return { data, mode: meta?.offlineReflectionDataset === false ? meta.servingMode : null };
}

// Fixed slots bound disk usage. A collision is a cache miss, never a substitute passage.
async function cached<T>(slot: string, identity: string, signal: AbortSignal,
  fetchValue: () => Promise<T>, validate: (value: unknown) => T | null) {
  const key = "deennotes.tafsir.v1." + slot;
  try {
    const value = await fetchValue();
    if (validate(value) === null) return { value, saved: null, offlineUnavailable: false };
    let offlineUnavailable = false;
    if (!signal.aborted) {
      const encoded = JSON.stringify({ identity, value, saved: Date.now() });
      if (encoded.length <= 100000) await AsyncStorage.setItem(key, encoded).catch(() => { offlineUnavailable = true; });
      else offlineUnavailable = true;
    }
    return { value, saved: null, offlineUnavailable };
  } catch (error) {
    if (signal.aborted) throw error;
    const row = JSON.parse((await AsyncStorage.getItem(key)) || "null");
    const age = Date.now() - row?.saved;
    if (row?.identity !== identity || !Number.isFinite(age) || age < 0 || age > 30 * 86400000) throw error;
    const value = validate(row.value);
    if (value === null) throw error;
    return { value, saved: row.saved as number, offlineUnavailable: false };
  }
}

function Unavailable({ retry }: { retry: () => void }) {
  return (
    <StateMessage
      title="Tafsir did not load"
      body="It is always shown from its source, so nothing is filled in while it cannot be reached."
      action="Try again"
      onAction={retry}
    />
  );
}

function Waiting({ label }: { label: string }) {
  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel={label} style={{ gap: 12, paddingVertical: 12 }}>
      <Skeleton height={22} width="55%" />
      <Skeleton height={16} />
      <Skeleton height={16} width="80%" />
    </View>
  );
}

const passageKey = (verseKey: string, source: TafsirSource) =>
  String([...verseKey].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 48, source.id % 48));

function Passage({ verseKey, source, change }: { verseKey: string; source: TafsirSource; change: () => void }) {
  const { c, k } = useTheme();
  const query = useQuery({
    queryKey: ["ayah-tafsir", verseKey, source.id],
    networkMode: "always",
    queryFn: ({ signal }) =>
      cached<string | null>(
        passageKey(verseKey, source),
        JSON.stringify([verseKey, source.id, source.name, source.languageName, source.authorName]),
        signal,
        async () => {
          const { data, mode } = await load("/api/quran/verse/" + encodeURIComponent(verseKey) + "?tafsirIds=" + source.id, signal);
          return attributedPassage(mode, data, verseKey, source.id);
        },
        (value) => (typeof value === "string" && value.trim() && !/\[mock|<script/i.test(value) ? value : null),
      ),
    staleTime: 0,
    retry: false,
  });
  if (query.isError) return <Unavailable retry={() => void query.refetch()} />;
  if (query.isPending) return <Waiting label="Loading commentary" />;
  const [surah, ayah] = verseKey.split(":").map(Number);
  const arabic = /^(arabic|ar|العربية)$/i.test(source.languageName ?? "");
  const language = source.languageName ? source.languageName.charAt(0).toUpperCase() + source.languageName.slice(1) : "";
  const text = query.data?.value;
  return (
    <View>
      <Text variant="heading" accessibilityRole="header">
        {source.name}
      </Text>
      <Text variant="small" style={{ marginTop: 2, marginBottom: 12 }}>
        {[source.authorName && source.authorName !== source.name ? source.authorName : "", language, "from Quran.com"].filter(Boolean).join(", ")}
      </Text>
      {!text ? (
        <Text variant="secondary">This source has no commentary listed for {ayahReference(surah ?? 0, ayah ?? 0)}.</Text>
      ) : arabic ? (
        <ArabicText selectable size={22} leading={1.9}>
          {text}
        </ArabicText>
      ) : (
        <Text selectable style={{ fontFamily: font.serif, fontSize: 20 * k, lineHeight: Math.round(31 * k), color: c.ink }}>
          {text}
        </Text>
      )}
      {text ? (
        <Text variant="small" style={{ marginTop: 16 }}>
          This is a scholar’s commentary, kept apart from your notes and never written by AI.
        </Text>
      ) : null}
      {query.data?.saved ? (
        <Text variant="small" style={{ marginTop: 6 }}>
          Saved on this phone {new Date(query.data.saved).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
        </Text>
      ) : null}
      <Button kind="text" label="Choose another tafsir" onPress={change} style={{ marginTop: 8 }} />
    </View>
  );
}

export function AyahTafsir({ verseKey, selected, select }: { verseKey: string; selected: number | null; select: (value: number | null) => void }) {
  const sources = useQuery({
    queryKey: ["ayah-tafsir-sources"],
    networkMode: "always",
    queryFn: ({ signal }) =>
      cached<TafsirSource[]>(
        "sources",
        "sources",
        signal,
        async () => {
          const { data, mode } = await load("/api/quran/tafsirs", signal);
          return liveSources(mode, data.tafsirs);
        },
        (value) => {
          const list = liveSources("live", value);
          return list.length ? list : null;
        },
      ),
    staleTime: 0,
    retry: false,
  });
  if (sources.isError) return <Unavailable retry={() => void sources.refetch()} />;
  if (sources.isPending) return <Waiting label="Loading tafsir sources" />;
  const list = sources.data.value;
  if (!list.length) return <Unavailable retry={() => void sources.refetch()} />;
  const active = list.find((source) => source.id === selected);
  if (active) return <Passage key={active.id} verseKey={verseKey} source={active} change={() => select(null)} />;
  // English first, since the rest of the app is in English. The order inside a language is the source's own.
  const english = (source: TafsirSource) => (/^english$/i.test(source.languageName ?? "") ? 0 : 1);
  return (
    <View>
      <Text variant="heading" accessibilityRole="header" style={{ marginBottom: 6 }}>
        Choose a tafsir
      </Text>
      {[...list]
        .sort((a, b) => english(a) - english(b))
        .map((source, index) => (
          <Row
            key={source.id}
            first={index === 0}
            title={source.name}
            sub={[source.authorName !== source.name ? source.authorName : "", source.languageName].filter(Boolean).join(", ")}
            onPress={() => select(source.id)}
          />
        ))}
    </View>
  );
}
