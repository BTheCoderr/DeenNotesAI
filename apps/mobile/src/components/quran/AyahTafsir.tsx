import { useQuery } from "@tanstack/react-query";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { attributedPassage, liveSources, type TafsirSource } from "@shared/ayah-tafsir";
import { splitQuranApiJson } from "../../api/types";
import { apiUrl } from "../../lib/apiBase";
import { border, emerald, ink, muted } from "../../theme";

async function load(path: string, signal: AbortSignal) {
  const response = await fetch(apiUrl(path), { signal });
  if (!response.ok) throw new Error("Tafsir unavailable");
  const { data, meta } = splitQuranApiJson<Record<string, unknown>>(await response.json());
  return { data, mode: meta?.offlineReflectionDataset === false ? meta.servingMode : null };
}

function Retry({ retry }: { retry: () => void }) {
  return <Pressable accessibilityRole="button" style={styles.button} onPress={retry}>
    <Text style={styles.link}>Couldn’t load tafsir. Try again</Text>
  </Pressable>;
}

function Passage({ verseKey, source }: { verseKey: string; source: TafsirSource }) {
  const query = useQuery({
    queryKey: ["ayah-tafsir", verseKey, source.id],
    queryFn: async ({ signal }) => {
      const { data, mode } = await load("/api/quran/verse/" + encodeURIComponent(verseKey) + "?tafsirIds=" + source.id, signal);
      return attributedPassage(mode, data, verseKey, source.id);
    },
    staleTime: 1800000, retry: false,
  });
  if (query.isError) return <Retry retry={() => void query.refetch()} />;
  if (query.isPending) return <Text style={styles.hint}>{query.isPaused ? "Waiting for connection…" : "Loading commentary…"}</Text>;
  if (!query.data) return <Text style={styles.hint}>No matching commentary available for this ayah and source.</Text>;
  const arabic = /^(arabic|ar|العربية)$/i.test(source.languageName ?? "");
  return <View style={{ gap: 10 }}>
    <Text style={styles.title}>{source.name}</Text>
    <Text style={styles.hint}>{[source.authorName, source.languageName, "Quran Foundation", verseKey].filter(Boolean).join(" · ")}</Text>
    <Text selectable accessibilityLanguage={arabic ? "ar" : undefined} style={[styles.body, arabic && { textAlign: "right", writingDirection: "rtl", lineHeight: 36 }]}>{query.data}</Text>
  </View>;
}

export function AyahTafsir({ verseKey, selected, select }: { verseKey: string; selected: number | null; select: (value: number | null) => void }) {
  const sources = useQuery({
    queryKey: ["ayah-tafsir-sources"],
    queryFn: async ({ signal }) => {
      const { data, mode } = await load("/api/quran/tafsirs", signal);
      return liveSources(mode, data.tafsirs);
    },
    staleTime: 3600000, retry: false,
  });
  if (sources.isError) return <Retry retry={() => void sources.refetch()} />;
  if (sources.isPending) return <Text style={styles.hint}>{sources.isPaused ? "Waiting for connection…" : "Loading sources…"}</Text>;
  if (!sources.data.length) return <Text style={styles.hint}>No live tafsir sources are available right now.</Text>;
  const active = sources.data.find(s => s.id === selected);
  if (active) return <>
    <Pressable accessibilityRole="button" style={styles.button} onPress={() => select(null)}><Text style={styles.link}>Change source</Text></Pressable>
    <Passage key={active.id} verseKey={verseKey} source={active} />
  </>;
  return <>
    <Text style={styles.title}>Choose a tafsir</Text>
    {sources.data.map(source => <Pressable key={source.id} accessibilityRole="button" style={styles.button} onPress={() => select(source.id)}>
      <Text style={styles.link}>{source.name}</Text>
      <Text style={styles.hint}>{[source.authorName, source.languageName].filter(Boolean).join(" · ")}</Text>
    </Pressable>)}
  </>;
}

const styles = StyleSheet.create({
  button: { paddingVertical: 12, minHeight: 46, borderBottomWidth: 1, borderColor: border },
  title: { fontSize: 19, fontWeight: "600", color: ink },
  body: { fontSize: 17, lineHeight: 27, color: ink, writingDirection: "auto" },
  link: { fontSize: 16, fontWeight: "600", color: emerald },
  hint: { fontSize: 14, lineHeight: 21, color: muted },
});
