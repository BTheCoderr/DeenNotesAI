export type TafsirSource = { id: number; name: string; authorName?: string; languageName?: string };

/**
 * Listed by the Quran service, but it never answers for an ayah from them. Seen on production, 2026-12-30.
 * Hidden so nobody picks one that cannot open. Take an id out once it answers.
 */
const NEVER_ANSWERS: ReadonlySet<number> = new Set([231, 925, 926, 1119]);

export function liveSources(mode: unknown, list: unknown): TafsirSource[] {
  if (mode !== "live" || !Array.isArray(list)) return [];
  const sources: TafsirSource[] = [];
  for (const item of list) {
    if (!item || !Number.isSafeInteger(item.id) || item.id <= 0 ||
        typeof item.name !== "string" || !item.name.trim() || /\bmock\b/i.test(item.name)) continue;
    if (NEVER_ANSWERS.has(item.id) || sources.some(s => s.id === item.id)) continue;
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

export type QuranFootnote = { id: string; marker: string };

const NAMED_ENTITIES: Record<string, string> = {
  nbsp: " ",
  quot: '"',
  apos: "'",
  lt: "<",
  gt: ">",
  amp: "&",
  ldquo: "“",
  rdquo: "”",
  lsquo: "‘",
  rsquo: "’",
  ndash: "–",
  mdash: "—",
  hellip: "…",
  copy: "©",
};

function decodeHtmlEntities(raw: string): string {
  return raw
    .replace(/&nbsp;/gi, " ")
    .replace(/&#(x[\da-f]+|\d+);/gi, (_, code: string) => {
      const n = /^x/i.test(code) ? parseInt(code.slice(1), 16) : Number(code);
      return n >= 32 && n <= 0x10ffff && !(n >= 0xd800 && n <= 0xdfff) ? String.fromCodePoint(n) : "";
    })
    .replace(/&([a-z]+);/gi, (match, name: string) => NAMED_ENTITIES[name.toLowerCase()] ?? match);
}

function decodeUntilStable(raw: string): string {
  let current = raw;
  for (let i = 0; i < 3; i += 1) {
    const next = decodeHtmlEntities(current);
    if (next === current) return current;
    current = next;
  }
  return current;
}

export function extractQuranFootnotes(raw: string): QuranFootnote[] {
  const decoded = decodeUntilStable(raw);
  const notes: QuranFootnote[] = [];
  const pattern = /<sup\b([^>]*)>([\s\S]*?)<\/sup\s*>/gi;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(decoded))) {
    const attrs = match[1] ?? "";
    const marker = (match[2] ?? "").replace(/<[^>]+>/g, "").trim();
    const idMatch = attrs.match(/\b(?:data-footnote-id|foot_note|footnote)\s*=\s*["']?([^\s"'>]+)/i);
    if (!idMatch && !marker) continue;
    notes.push({ id: idMatch?.[1] ?? marker, marker: marker || idMatch?.[1] || "" });
  }
  return notes;
}

export function normalizeQuranTranslation(raw: string | null | undefined): { text: string; footnotes: QuranFootnote[] } | null {
  if (typeof raw !== "string" || !raw.trim()) return null;
  const footnotes = extractQuranFootnotes(raw);
  const text = plainQuranText(raw);
  if (!text) return null;
  return { text, footnotes };
}

export function plainQuranText(raw: string): string | null {
  if (/\[mock/i.test(raw)) return null;
  const decoded = decodeUntilStable(raw);
  if (/<\s*(script|iframe)\b/i.test(decoded)) return null;
  const cleaned = decoded
    .replace(/<style\b[^>]*>[\s\S]*?<\/style\s*>/gi, "")
    .replace(/<sup\b[^>]*>[\s\S]*?<\/sup\s*>/gi, "")
    .replace(/<foot_note\b[^>]*>[\s\S]*?<\/foot_note\s*>/gi, "")
    .replace(/<\/?foot_note\b[^>]*>/gi, "");
  if (/<(?:style|foot_note)\b/i.test(cleaned)) return null;
  // Native Text only. Keep paragraph boundaries without loading external markup.
  const text = cleaned
    .replace(/<\s*(?:br\b|\/(?:p|div|h[1-6]|li)\b)[^>]*>/gi, "\n")
    .replace(/<\/?[A-Za-z][^>]*>/g, "")
    .replace(/\u00a0/g, " ")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
  return text || null;
}
