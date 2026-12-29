import { explicitVerseKeys, normalizeQuranRefs } from "../quran/extract-quran-refs";
import { z } from "zod";
import { maxVerseForChapter } from "../quran/chapter-verse-counts";

/** Qur’an citations returned alongside structured note JSON — omit entirely when none appear */
export const quranRefAiSchema = z.object({
  chapter: z.number().int().min(1).max(114),
  verse: z.number().int().min(1).max(286),
}).refine(({ chapter, verse }) => verse <= (maxVerseForChapter(chapter) ?? 0), {
  path: ["verse"],
  message: "Verse does not exist in the selected surah",
});

export const aiNoteSchema = z
  .object({
    title: z.string().min(1),
    short_summary: z.string(),
    main_reminder: z.string(),
    key_reminders: z.array(z.string()),
    action_steps: z.array(z.string()),
    reflection_questions: z.array(z.string()),
    dua_prompts: z.array(z.string()),
    share_card_text: z.string(),
    safety_note: z.string(),
    quran_refs: z.array(quranRefAiSchema).max(48).optional(),
  })
  .strict();

export type AiNotePayload = z.infer<typeof aiNoteSchema>;


/** Discard unsupported optional pointers while keeping all other schema checks strict. */
export function parseGeneratedNote(value: unknown, input: string): AiNotePayload {
  if (!value || typeof value !== "object" || Array.isArray(value) || !("quran_refs" in value)) {
    return aiNoteSchema.parse(value);
  }
  const allowed = explicitVerseKeys(input);
  const refs = Array.isArray(value.quran_refs) ? value.quran_refs : [];
  const valid = refs.flatMap((candidate: unknown) => {
    const result = quranRefAiSchema.safeParse(candidate);
    if (!result.success) return [];
    const { chapter, verse } = result.data;
    return allowed.has(`${chapter}:${verse}`) ? [result.data] : [];
  });
  return aiNoteSchema.parse({ ...value, quran_refs: normalizeQuranRefs(valid).slice(0, 48) });
}
