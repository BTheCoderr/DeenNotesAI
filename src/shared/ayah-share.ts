import { plainQuranText } from "./ayah-tafsir";
import { checkedVerseKey } from "./chapter-verse-counts";

function clean(s: unknown): s is string {
  return typeof s === "string" && !!s.trim() && !/[<>]|&[#\w]+;|\[mock|\b(placeholder|undefined)\b/i.test(s);
}

export function shareableAyah(chapter: number, number: number, raw: unknown) {
  const key = checkedVerseKey(chapter, number);
  if (!key || !raw || typeof raw !== "object") return null;
  const { _quran, verse, key: returned } = raw as Record<string, unknown>;
  if (!_quran || typeof _quran !== "object" || !verse || typeof verse !== "object") return null;
  const meta = _quran as Record<string, unknown>, v = verse as Record<string, unknown>;
  if (meta.servingMode !== "live" || meta.offlineReflectionDataset !== false ||
      returned !== key || v.verseKey !== key || v.chapterId !== chapter || v.verseNumber !== number ||
      !clean(v.textUthmani) || !/[ء-ي]/.test(v.textUthmani) || !Array.isArray(v.translations)) return null;
  const t = v.translations.map(row => ({
    resourceName: row?.resourceName,
    text: typeof row?.text === "string" && !/<(?!\/?(?:sup|foot_note|i|em|b|strong|span|br)\b)/i.test(row.text)
      ? plainQuranText(row.text) : null,
  })).find(row => clean(row.resourceName) && typeof row.text === "string" && !!row.text.trim() && !/\[mock|\b(placeholder|undefined)\b|&[#\w]+;/i.test(row.text));
  if (!t?.text) return null;
  const arabic = v.textUthmani.trim(), translation: string = t.text.trim(), source: string = t.resourceName.trim();
  return { key, arabic, translation, source,
    message: [arabic, translation, "Quran " + key + " · " + source, "https://quran.com/" + chapter + "/" + number].join("\n\n") };
}
