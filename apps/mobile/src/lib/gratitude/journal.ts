import { editItem } from "../library/meta";
import { editLibrary } from "../library/meta-storage";
import { appendLocalReflection, localNoteText, readReflectionLibrary } from "../reflection-library";

/**
 * The gratitude journal, open every day of the year. It has no dates, days or progress, and shares nothing with the
 * April journey except the topic its notes are filed under. The questions are about someone's own life. They never
 * explain an ayah, give a ruling or promise a reward.
 */
export type GratitudePrompt = { theme: string; question: string };

export const GRATITUDE_PROMPTS: readonly GratitudePrompt[] = [
  { theme: "today", question: "What was good about today?" },
  { theme: "a person", question: "Who made your day a little easier?" },
  { theme: "home", question: "What do you like about coming home?" },
  { theme: "something small", question: "Which small thing would you have missed if you were in a hurry?" },
  { theme: "family", question: "What did someone in your family give you that you still carry?" },
  { theme: "a conversation", question: "Which conversation are you glad you had?" },
  { theme: "food", question: "What did you enjoy eating this week?" },
  { theme: "a skill", question: "What can you do now that once felt hard?" },
  { theme: "quiet", question: "When did you last have a quiet moment, and where?" },
  { theme: "laughter", question: "What made you laugh lately?" },
  { theme: "help", question: "What help did you receive without asking?" },
  { theme: "outside", question: "What did you notice outside today?" },
  { theme: "a memory", question: "Which memory do you like to go back to?" },
  { theme: "learning", question: "What did you learn recently that you are glad to know?" },
  { theme: "your community", question: "Who looks after a place you use, and what do they do well?" },
  { theme: "a problem that passed", question: "What worried you once and no longer does?" },
  { theme: "your senses", question: "What did you see, hear or smell today that you liked?" },
  { theme: "a friend", question: "Which friend would you like to thank, and for what?" },
  { theme: "time", question: "When did you have enough time for something you care about?" },
  { theme: "a gift", question: "What is the best thing you were ever given that cost nothing?" },
  { theme: "an ordinary day", question: "What part of an ordinary day do you look forward to?" },
];

/** One question for each day, the same all day, then round again. */
export function promptIndex(now: number): number {
  const date = new Date(now);
  const day = Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000);
  return day % GRATITUDE_PROMPTS.length;
}
export const nextPrompt = (index: number) => (index + 1) % GRATITUDE_PROMPTS.length;

const PREFIX = "local_gratitude_";
export const GRATITUDE_DRAFT = "gratitude";
export const isGratitudeNote = (id: string) => id.startsWith(PREFIX);

export type GratitudeDraft = { prompt: number; words: string };
export function readGratitudeDraft(raw: string): GratitudeDraft | null {
  try {
    const row = JSON.parse(raw) as Partial<GratitudeDraft>;
    return typeof row.words === "string" && Number.isInteger(row.prompt) && GRATITUDE_PROMPTS[row.prompt!] ? { prompt: row.prompt!, words: row.words } : null;
  } catch {
    return null;
  }
}

/** Kept as an ordinary note, so it can be found, organized, shared and deleted like any other. */
export async function keepGratitude(owner: string | null, prompt: GratitudePrompt, words: string, now = Date.now()): Promise<string> {
  const text = words.trim();
  if (!text) throw new Error("Nothing to keep");
  const id = `${PREFIX}${now.toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  // Filing is a help. If it fails, the words are still kept.
  await editLibrary(owner, (meta) => editItem(meta, id, { tags: ["Gratitude"] })).catch(() => {});
  await appendLocalReflection({ id, title: `Gratitude, ${prompt.theme}`, short_summary: null, main_reminder: text, note_type: "plain", created_at: new Date(now).toISOString() }, owner);
  return id;
}

export async function listGratitude(owner: string | null): Promise<{ id: string; words: string; at: number }[]> {
  return (await readReflectionLibrary(owner)).filter((row) => isGratitudeNote(row.id)).map((row) => ({ id: row.id, words: localNoteText(row), at: Date.parse(row.created_at) }));
}
