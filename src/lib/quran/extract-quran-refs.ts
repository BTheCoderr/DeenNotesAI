import type { QuranRef } from "@/lib/quran/types";

import { checkedVerseKey } from "./chapter-verse-counts";

export function normalizeQuranRefs(refs: QuranRef[]): QuranRef[] {
  const seen = new Set<string>();
  const out: QuranRef[] = [];
  for (const r of refs) {
    const { chapter: c, verse: v } = r;
    const k = checkedVerseKey(c, v);
    if (!k || seen.has(k)) continue;
    seen.add(k);
    out.push({ chapter: c, verse: v });
  }
  return out;
}

export function extractQuranRefsFromPlainText(text: string): QuranRef[] {
  return Array.from(explicitVerseKeys(text), (key) => {
    const [chapter, verse] = key.split(":").map(Number);
    return { chapter, verse };
  });
}

/** Only accept explicit numeric references. Bare clock times and timestamps are ambiguous. */
export function explicitVerseKeys(input: string): Set<string> {
  const keys = new Set<string>();
  const patterns = [
    /\b(?:qur['’]?an|surah?|ayah|verse|q)\s*(?:[\[(#:]\s*)?(\d{1,3})\s*:\s*(\d{1,3})\b(?!\s*(?:[ap]\.?m\.?\b|:\d|\.\d))/gi,
    /\bsurah?\s+(\d{1,3})\s*,?\s+(?:ayah|verse)\s+(\d{1,3})\b(?!\.\d)/gi,
  ];
  for (const pattern of patterns) {
    for (const match of input.matchAll(pattern)) {
      const key = checkedVerseKey(Number(match[1]), Number(match[2]));
      if (key) keys.add(key);
    }
  }
  return keys;
}
