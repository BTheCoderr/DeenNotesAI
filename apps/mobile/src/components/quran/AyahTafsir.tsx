import AsyncStorage from "@react-native-async-storage/async-storage";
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

function Retry({ retry }: { retry: () => void }) {
  return <Pressable accessibilityRole="button" style={styles.button} onPress={retry}>
    <Text style={styles.link}>Couldn’t load tafsir. Try again</Text>
  </Pressable>;
}

function Passage({ verseKey, source }: { verseKey: string; source: TafsirSource }) {
  const query = useQuery({
    queryKey: ["ayah-tafsir", verseKey, source.id],
    networkMode: "always",
    queryFn: ({ signal }) => cached<string | null>(String([...verseKey].reduce((n,c) => (n * 31 + c.charCodeAt(0)) % 48, source.id % 48)), JSON.stringify([verseKey, source.id, source.name, source.languageName, source.authorName]), signal, async () => {
      const { data, mode } = await load("/api/quran/verse/" + encodeURIComponent(verseKey) + "?tafsirIds=" + source.id, signal);
      return attributedPassage(mode, data, verseKey, source.id);
    }, value => typeof value === "string" && value.trim() && !/\[mock|<script/i.test(value) ? value : null),
    staleTime: 0, retry: false,
  });
  if (query.isError) return <Retry retry={() => void query.refetch()} />;
  if (query.isPending) return <Text style={styles.hint}>{query.isPaused ? "Waiting for connection…" : "Loading commentary…"}</Text>;
  if (!query.data?.value) return <Text style={styles.hint}>No matching commentary available for this ayah and source.</Text>;
  const arabic = /^(arabic|ar|العربية)$/i.test(source.languageName ?? "");
  return <View style={{ gap: 10 }}>
    <Text style={styles.title}>{source.name}</Text>
    <Text style={styles.hint}>{[source.authorName, source.languageName, verseKey].filter(Boolean).join(" · ")}</Text>
    <Text selectable accessibilityLanguage={arabic ? "ar" : undefined} style={[styles.body, arabic && { textAlign: "right", writingDirection: "rtl", lineHeight: 36 }]}>{query.data.value}</Text>
    {query.data.offlineUnavailable && <Text style={styles.hint}>This passage could not be saved offline.</Text>}
    {query.data.saved && <Text style={styles.hint}>Offline copy · {new Date(query.data.saved).toLocaleDateString()}</Text>}
  </View>;
}

export function AyahTafsir({ verseKey, selected, select }: { verseKey: string; selected: number | null; select: (value: number | null) => void }) {
  const sources = useQuery({
    queryKey: ["ayah-tafsir-sources"],
    networkMode: "always",
    queryFn: ({ signal }) => cached<TafsirSource[]>("sources", "sources", signal, async () => {
      const { data, mode } = await load("/api/quran/tafsirs", signal);
      return liveSources(mode, data.tafsirs);
    }, value => {
      const list = liveSources("live", value);
      return list.length ? list : null;
    }),
    staleTime: 0, retry: false,
  });
  if (sources.isError) return <Retry retry={() => void sources.refetch()} />;
  if (sources.isPending) return <Text style={styles.hint}>{sources.isPaused ? "Waiting for connection…" : "Loading sources…"}</Text>;
  if (!sources.data.value.length) return <Text style={styles.hint}>No live tafsir sources are available right now.</Text>;
  const active = sources.data.value.find(s => s.id === selected);
  if (active) return <>
    <Pressable accessibilityRole="button" style={styles.button} onPress={() => select(null)}><Text style={styles.link}>Change source</Text></Pressable>
    <Passage key={active.id} verseKey={verseKey} source={active} />
  </>;
  return <>
    <Text style={styles.title}>Choose a tafsir{sources.data.saved ? " · Saved list" : ""}</Text>
    {sources.data.value.map(source => <Pressable key={source.id} accessibilityRole="button" style={styles.button} onPress={() => select(source.id)}>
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
