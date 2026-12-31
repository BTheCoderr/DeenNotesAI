import type { shareableAyah } from "@shared/ayah-share";

export type ShareAyah = NonNullable<ReturnType<typeof shareableAyah>>;

/** A plain statement from the app with where it comes from, such as the days left until Ramadan. */
export type ShareFact = { title: string; note: string };

/** Longer words than this make a picture nobody can read. As text, all of them can be shared. */
export const CARD_WORDS_LIMIT = 400;

/** What leaves the phone as text. Someone's own words are left out unless they asked for them, and are marked as theirs. */
export function shareText({ ayah, fact, words, wordsLabel, include }: { ayah?: ShareAyah; fact?: ShareFact; words?: string; wordsLabel: string; include: boolean }): string {
  const own = include ? words?.trim() : "";
  return [ayah?.message, fact && `${fact.title}\n${fact.note}`, own && (ayah || fact ? `${wordsLabel}:\n${own}` : own)].filter(Boolean).join("\n\n");
}

/** Words short enough for the card, cut between words. Someone can change them there. The note itself is never touched. */
export function wordsForCard(text: string, limit = CARD_WORDS_LIMIT): string {
  if (text.length <= limit) return text;
  const cut = text.slice(0, limit - 1);
  const space = cut.search(/\s\S*$/);
  return `${(space > limit / 2 ? cut.slice(0, space) : cut).trimEnd()}…`;
}

/** Long ayahs get smaller letters, so the picture stays readable. Nothing is ever cut from an ayah. */
export function arabicSize(arabic: string): number {
  const n = arabic.length;
  return n < 220 ? 29 : n < 450 ? 25 : n < 900 ? 21 : 18;
}

export function translationSize(translation: string): number {
  const n = translation.length;
  return n < 260 ? 19 : n < 600 ? 17 : 15;
}
