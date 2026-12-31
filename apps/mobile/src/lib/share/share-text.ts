import type { shareableAyah } from "@shared/ayah-share";

export type ShareAyah = NonNullable<ReturnType<typeof shareableAyah>>;

/** What leaves the phone as text. Someone's own words are left out unless they asked for them, and are marked as theirs. */
export function shareText({ ayah, words, wordsLabel, include }: { ayah?: ShareAyah; words?: string; wordsLabel: string; include: boolean }): string {
  const own = include ? words?.trim() : "";
  return [ayah?.message, own && (ayah ? `${wordsLabel}:\n${own}` : own)].filter(Boolean).join("\n\n");
}
