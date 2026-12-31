import { searchText } from "@shared/ayah-note";

type Item = {
  heading: string;
  body: string;
  at: number;
  /** Everything else worth finding: the full text, marker labels, folder and surah names. Never shown. */
  search?: string;
  verses?: readonly string[];
  tags?: readonly string[];
  pinned?: boolean;
};
export type Order = "recent" | "oldest" | "title";

/** Starts from the shared search folding, so anything that matched before still does, then goes a little further. */
export function normalize(value: string) {
  return searchText(value).normalize("NFKD").toLowerCase().replace(/\p{M}/gu, "")
    .replace(/ٱ/g, "ا")
    .replace(/[’'‘ʿʾ]/g, "").replace(/[-‐‑–]/g, " ")
    .replace(/[٠-٩۰-۹]/g, digit => String(digit.charCodeAt(0) % 16));
}

/** "Family ties", "#family-ties" and "familyties" are the same topic. */
export function tagKey(tag: string) {
  return normalize(tag).replace(/[#\s_]/g, "");
}

function haystack(row: Item) {
  const text = normalize([row.heading, row.body, row.search ?? "", ...(row.tags ?? [])].join(" "));
  return {
    text,
    verses: new Set([...(row.verses ?? []), ...(text.match(/\d+:\d+/g) ?? [])]),
    tags: new Set([...(row.tags ?? []), ...(text.match(/#[\p{L}\p{N}_]+/gu) ?? [])].map(tagKey)),
  };
}

export function organize<T extends Item>(rows: readonly T[], query: string, order: Order): T[] {
  const terms = normalize(query).trim().split(/\s+/).filter(Boolean);
  const result = rows.filter(row => {
    if (!terms.length) return true;
    const value = haystack(row);
    // A topic of more than one word, such as "#family ties".
    if (query.trim().startsWith("#") && value.tags.has(tagKey(query))) return true;
    return terms.every(term => {
      if (/^\d+:\d+$/.test(term)) return value.verses.has(term);
      if (/^#./.test(term)) return value.tags.has(tagKey(term));
      return value.text.includes(term);
    });
  });
  return result.sort((a, b) => Number(b.pinned ?? false) - Number(a.pinned ?? false) || (order === "title" ? a.heading.localeCompare(b.heading)
    : order === "oldest" ? a.at - b.at : b.at - a.at));
}
