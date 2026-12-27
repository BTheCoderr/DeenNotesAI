import { usableDraft } from "@shared/device-library";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Ionicons } from "@expo/vector-icons";
import { isLoaded } from "expo-font";
import { Stack, useFocusEffect, useRouter } from "expo-router";
import { useCallback, useMemo, useRef, useState } from "react";
import { Alert, FlatList, Pressable, Share, StyleSheet, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ayahNoteKey, encodeAyahNote, AYAH_NOTE_LIMIT, localVerseKey, notePrefix, readAyahNote, searchText } from "@shared/ayah-note";
import { useMobileSession } from "../../src/hooks/useMobileSession";
import { readChaptersSnapshot } from "../../src/lib/quran-chapters-snapshot";
import { readCachedChapterVerses } from "../../src/lib/quran-offline-cache";
import { border, cardBg, emerald, ink, muted, stone } from "../../src/theme";

type Entry = { key: string; chapter: number; verse: number; name: string; body: string; arabic: string; updated: number };

async function readLibrary(owner: string | null) {
  const keys = (await AsyncStorage.getAllKeys()).filter(k => localVerseKey(owner, k));
  const chapters = await readChaptersSnapshot();
  const rows: Entry[] = [];
  let skipped = 0;
  for (let i = 0; i < keys.length; i += 50) {
    const batch = await AsyncStorage.multiGet(keys.slice(i, i + 50));
    for (const [key, value] of batch) {
      const coords = localVerseKey(owner, key);
      if (!coords || value == null) continue;
      try {
        const body = readAyahNote(value);
        const date = JSON.parse(value).updatedAt;
        const updated = Number.isSafeInteger(date) && date > 0 && date <= 8640000000000000 ? date : 0;
        const name = chapters?.chapters.find(c => c.id === coords.chapter)?.nameSimple ?? "Surah " + coords.chapter;
        rows.push({ ...coords, key, name, body, updated, arabic: "" });
      } catch { skipped++; }
    }
  }
  for (const chapter of new Set(rows.map(row => row.chapter))) {
    const cache = await readCachedChapterVerses(chapter);
    for (const row of rows) {
      if (row.chapter !== chapter) continue;
      const match = cache?.verses.find(v => v?.verseKey === chapter + ":" + row.verse && v.verseNumber === row.verse);
      if (typeof match?.textUthmani === "string" && !/مَوْك|mock/i.test(match.textUthmani)) row.arabic = match.textUthmani;
    }
  }
  rows.sort((a,b) => b.updated - a.updated || a.chapter - b.chapter || a.verse - b.verse);
  return { rows, skipped };
}

export default function Notes() {
  const auth = useMobileSession();
  if (!auth.ready) return null;
  const owner = auth.session?.user.id ?? null;
  return <Library key={notePrefix(owner)} owner={owner} />;
}

function Library({ owner }: { owner: string | null }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState("");
  const [library, setLibrary] = useState<Awaited<ReturnType<typeof readLibrary>> | null>(null);
  const [error, setError] = useState(false);
  const [attempt, retry] = useState(0);
  const [importing, setImporting] = useState(false);
  const focused = useRef(false);
  useFocusEffect(useCallback(() => {
    let active = true;
    focused.current = true;
    setError(false);
    setLibrary(null);
    void readLibrary(owner).then(data => { if (active) setLibrary(data); })
      .catch(() => { if (active) setError(true); });
    return () => { active = false; focused.current = false; };
  }, [owner, attempt]));

  const results = useMemo(() => {
    const needle = searchText(query);
    return (library?.rows ?? []).filter(row =>
      !needle || searchText([row.chapter + ":" + row.verse, row.name, row.body, row.arabic].join(" ")).includes(needle));
  }, [library, query]);

  function exportNotes() {
    Alert.alert("Export " + results.length + (results.length === 1 ? " note?" : " notes?"),
      "The share sheet will contain the displayed results, including full personal notes and verse references, as unencrypted Markdown text.", [
        { text: "Cancel", style: "cancel" },
        { text: "Continue", onPress: () => {
          if (!focused.current) return;
          const message = results.map(r => "## " + r.chapter + ":" + r.verse + " · " + r.name + "\n\n" + r.body).join("\n\n");
          void Share.share({ message }).catch(() => Alert.alert("Could not export", "Try a smaller selection."));
        } },
      ]);
  }

  async function copyDrafts(account: string) {
    if (importing || !focused.current) return;
    setImporting(true);
    let copied = 0, skipped = 0;
    try {
      for (const source of await AsyncStorage.getAllKeys()) {
        if (!source.endsWith(":draft")) continue;
        const guest = source.slice(0, -6);
        const coords = localVerseKey(null, guest);
        if (!coords) continue;
        const key = ayahNoteKey(account, coords.chapter, coords.verse);
        const raw = await AsyncStorage.getItem(source);
        let original: string, current: string;
        try {
          original = readAyahNote(await AsyncStorage.getItem(guest));
          current = readAyahNote(await AsyncStorage.getItem(key));
        } catch { skipped++; continue; }
        const body = usableDraft(raw, original);
        if (body === undefined || current !== original || await AsyncStorage.getItem(key + ":draft") !== null) {
          skipped++; continue;
        }
        if (!focused.current) return;
        await AsyncStorage.setItem(key + ":draft", JSON.stringify({original, body}));
        copied++;
      }
      if (focused.current) Alert.alert("Guest drafts", "Copied " + copied + ". Skipped " + skipped + ". Open the same ayah to resume.");
    } catch { if (focused.current) Alert.alert("Draft import interrupted"); }
    finally { setImporting(false); }
  }

  async function copyGuest(account: string) {
    if (!focused.current || importing) return;
    setImporting(true);
    let copied = 0, skipped = 0;
    try {
      const guests = await readLibrary(null);
      skipped = guests.skipped;
      for (const row of guests.rows) {
        if (!focused.current) return;
        const key = ayahNoteKey(account, row.chapter, row.verse);
        const before = await AsyncStorage.getItem(key);
        let current: string;
        try { current = readAyahNote(before); } catch { skipped++; continue; }
        if (current === row.body || current.endsWith("\n\n" + row.body) || usableDraft(await AsyncStorage.getItem(key + ":draft"), current) !== undefined) {
          skipped++; continue;
        }
        const body = current ? current + "\n\n" + row.body : row.body;
        if (body.length > AYAH_NOTE_LIMIT) { skipped++; continue; }
        if (current) {
          if (!focused.current) return;
          const append = await new Promise<boolean>(resolve => Alert.alert(
            "Existing note · " + row.chapter + ":" + row.verse,
            "Append the guest text below your existing note?",
            [{ text: "Skip", onPress: () => resolve(false) }, { text: "Append", onPress: () => resolve(true) }],
            { cancelable: false }));
          if (!append) { skipped++; continue; }
        }
        if ((await AsyncStorage.getItem(key)) !== before) { skipped++; continue; }
        if (!focused.current) return;
        if (usableDraft(await AsyncStorage.getItem(key + ":draft"), current) !== undefined || !focused.current) { skipped++; continue; }
        await AsyncStorage.setItem(key, !current && row.updated > 0
          ? JSON.stringify({version:1, body, updatedAt:row.updated}) : encodeAyahNote(body));
        copied++;
      }
      if (focused.current) Alert.alert("Guest notes", "Copied " + copied + ". Skipped " + skipped + ". Guest originals remain on this device.");
    } catch { if (focused.current) Alert.alert("Import interrupted", "Copied " + copied + ". Guest originals are unchanged."); }
    finally { if (focused.current) retry(n => n + 1); setImporting(false); }
  }

  return <View style={styles.page}>
    <Stack.Screen options={{ headerRight: () => <Pressable accessibilityRole="button" disabled={!results.length}
      style={{ paddingVertical: 12, paddingHorizontal: 12, minHeight: 44, opacity: results.length ? 1 : 0.4 }} onPress={exportNotes}>
      <Text style={styles.link}>Export</Text></Pressable> }} />
    {owner && <Pressable accessibilityRole="button" style={{ padding: 14 }} disabled={importing}
      onPress={() => Alert.alert("Copy guest notes?", "Only import your own notes. Copies stay in this account on this device. Guest originals stay visible in guest mode. Active drafts are protected. Import drafts separately after copying notes.", [
        { text: "Cancel", style: "cancel" }, { text: "Copy", onPress: () => void copyGuest(owner) }
      ])}><Text style={styles.link}>{importing ? "Copying…" : "Import guest notes"}</Text></Pressable>}
    {owner && <Pressable accessibilityRole="button" style={{ padding: 14 }} disabled={importing}
      onPress={() => Alert.alert("Copy guest drafts?", "Copies your guest drafts only where saved notes match and no account draft exists. Originals stay in guest mode.", [
        {text:"Cancel",style:"cancel"}, {text:"Copy drafts",onPress:()=>void copyDrafts(owner)}
      ])}><Text style={styles.link}>Import guest drafts</Text></Pressable>}
    <View style={styles.search}>
      <Ionicons name="search-outline" color={muted} size={20} />
      <TextInput value={query} onChangeText={setQuery} accessibilityLabel="Search notes, surahs and verses"
        clearButtonMode="while-editing" placeholder="Search notes, surahs or 94:5" placeholderTextColor={muted}
        style={{ flex: 1, color: ink, minHeight: 48, fontSize: 16 }} />
    </View>
    <Text style={styles.hint}>{owner ? "On this device only. No automatic sync." : "Guest notes are visible to anyone using guest mode on this device."}</Text>
    {library?.skipped ? <Text style={styles.hint}>{library.skipped} unreadable notes left unchanged and excluded from export.</Text> : null}
    <FlatList data={results} keyExtractor={item => item.key} keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ paddingBottom: insets.bottom + 100 }}
      ListEmptyComponent={error ? <Pressable accessibilityRole="button" onPress={() => retry(n => n + 1)}>
        <Text style={styles.link}>Couldn’t open notes. Tap to retry.</Text></Pressable> :
        <Text style={styles.hint}>{!library ? "Opening notes…" : library.rows.length ? "No matching notes." : "Open an ayah and tap Reflect on this to save your first note."}</Text>}
      renderItem={({item}) => <Pressable accessibilityRole="button" accessibilityHint="Open this ayah in the reader"
        onPress={() => router.push(`/quran/${item.chapter}?ayahStart=${item.verse}&mode=singleAyah`)} style={styles.card}>
        <View style={styles.row}><Text style={styles.badge}>{item.chapter}:{item.verse} · {item.name}</Text>
          <Ionicons name="chevron-forward" size={18} color={emerald} /></View>
        {item.arabic ? <Text accessibilityLanguage="ar" numberOfLines={2} style={[styles.arabic, isLoaded("AmiriQuran") && { fontFamily: "AmiriQuran" }]}>{item.arabic}</Text> : null}
        <Text style={styles.body} numberOfLines={5}>{item.body}</Text>
        <Text style={styles.hint}>{item.updated ? new Date(item.updated).toLocaleDateString() + " · " : ""}Local</Text>
      </Pressable>} />
  </View>;
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: stone, paddingHorizontal: 16, paddingTop: 12, gap: 14 },
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  search: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 14, backgroundColor: cardBg, borderColor: border, borderWidth: 1, borderRadius: 14 },
  card: { backgroundColor: cardBg, padding: 16, gap: 10, marginBottom: 14, borderRadius: 18, borderColor: border, borderWidth: 1 },
  link: { fontWeight: "700", color: emerald, fontSize: 16 },
  badge: { flexShrink: 1, backgroundColor: "#E7F3EA", color: "#10543E", padding: 8, borderRadius: 10, fontWeight: "600" },
  arabic: { writingDirection: "rtl", textAlign: "right", color: ink, fontSize: 24, lineHeight: 52 },
  body: { color: ink, fontSize: 17, lineHeight: 25, writingDirection: "auto", borderTopWidth: 1, borderColor: border, paddingTop: 10 },
  hint: { color: muted, fontSize: 14, lineHeight: 20 },
});
