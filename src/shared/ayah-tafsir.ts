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
  if (/\[mock|<\s*(script|style|iframe)\b/i.test(raw)) return null;
  // Native Text only. Keep paragraph boundaries without loading external markup.
  const text = raw.replace(/<\s*(?:br\b|\/(?:p|div|h[1-6]|li)\b)[^>]*>/gi, "\n")
    .replace(/<[^>]+>/g, "").replace(/&nbsp;/gi, " ").replace(/&quot;/gi, '"')
    .replace(/&apos;|&#39;/gi, "'").replace(/&lt;/gi, "<").replace(/&gt;/gi, ">")
    .replace(/&amp;/gi, "&").replace(/\n{3,}/g, "\n\n").trim();
  return text || null;
}
