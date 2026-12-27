export type TafsirSource = { id: number; name: string; authorName?: string; languageName?: string };

export function liveSources(mode: unknown, list: unknown): TafsirSource[] {
  if (mode !== "live" || !Array.isArray(list)) return [];
  const sources: TafsirSource[] = [];
  for (const item of list) {
    if (!item || !Number.isSafeInteger(item.id) || item.id <= 0 ||
        typeof item.name !== "string" || !item.name.trim() || /\bmock\b/i.test(item.name)) continue;
    if (sources.some(s => s.id === item.id)) continue;
    sources.push({ id: item.id, name: item.name.trim(),
      authorName: typeof item.authorName === "string" ? item.authorName.trim() : undefined,
      languageName: typeof item.languageName === "string" ? item.languageName.trim() : undefined });
  }
  return sources;
}

export function attributedPassage(mode: unknown, data: Record<string, unknown>, key: string, id: number): string | null {
  if (mode !== "live" || data.key !== key || !data.verse || typeof data.verse !== "object") return null;
  const verse = data.verse as Record<string, unknown>;
  if (verse.verseKey !== key || !Array.isArray(verse.tafsirs)) return null;
  const matches = verse.tafsirs.filter(line => line?.resourceId === id);
  if (matches.length !== 1 || typeof matches[0].text !== "string") return null;
  const raw: string = matches[0].text;
  return plainQuranText(raw);
}

export function plainQuranText(raw: string): string | null {
  if (/\[mock|<\s*(script|iframe)\b/i.test(raw)) return null;
  const cleaned = raw.replace(/<style\b[^>]*>[\s\S]*?<\/style\s*>/gi, "")
    .replace(/<sup\b[^>]*\b(?:data-footnote-id|foot_note|footnote)\b[^>]*>[\s\S]*?<\/sup\s*>/gi, "")
    .replace(/<foot_note\b[^>]*>[\s\S]*?<\/foot_note\s*>/gi, "");
  if (/<(?:style|foot_note)\b/i.test(cleaned)) return null;
  // Native Text only. Keep paragraph boundaries without loading external markup.
  const text = cleaned.replace(/<\s*(?:br\b|\/(?:p|div|h[1-6]|li)\b)[^>]*>/gi, "\n")
    .replace(/<[^>]+>/g, "").replace(/&nbsp;/gi, " ").replace(/&quot;/gi, '"')
    .replace(/&apos;|&#39;/gi, "'").replace(/&lt;/gi, "<").replace(/&gt;/gi, ">")
    .replace(/&#(x[\da-f]+|\d+);/gi, (_, code: string) => {
      const n = /^x/i.test(code) ? parseInt(code.slice(1), 16) : Number(code);
      return n >= 32 && n <= 0x10ffff && !(n >= 0xd800 && n <= 0xdfff) ? String.fromCodePoint(n) : "";
    })
    .replace(/&(ldquo|rdquo|lsquo|rsquo|ndash|mdash|hellip);/gi, (_, name: string) =>
      ({ ldquo: "“", rdquo: "”", lsquo: "‘", rsquo: "’", ndash: "–", mdash: "—", hellip: "…" } as Record<string, string>)[name.toLowerCase()])
    .replace(/&copy;/gi, "©").replace(/&amp;/gi, "&").replace(/\n{3,}/g, "\n\n").trim();
  return text || null;
}
