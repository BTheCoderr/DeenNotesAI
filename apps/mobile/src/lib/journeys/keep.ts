import { addFolder, editItem, type LibraryMeta } from "../library/meta";
import { editLibrary } from "../library/meta-storage";
import { appendLocalReflection, readReflectionLibrary } from "../reflection-library";
import { partName, type Journey } from "./registry";
import { keepDay, type KeptDay } from "./state";
import { editJourneys, readJourneys } from "./storage";

/** The same every time, so pressing Save twice or trying again can never make two notes. */
export const journeyNoteId = (slug: string, joinedAt: number, day: number) => `local_journey_${slug}_${joinedAt.toString(36)}_${day}`;
export const journeyDraft = (slug: string, joinedAt: number, day: number) => `journey-${slug}-${joinedAt.toString(36)}-${day}`;

type Result = { finished: boolean; collectionMade: boolean; /** False when the note is safe but could not be filed. */ filed: boolean };

/**
 * Keeps one day. The reflection and takeaway are one ordinary note in the reflections someone already has, the journey
 * remembers which note it was, and the library files it. Earlier notes on the same ayah are not touched.
 */
export async function keepJourneyDay(input: { owner: string | null; journey: Journey; run: number; day: number; reflection: string; takeaway: string; now?: number }): Promise<Result> {
  const { owner, journey, run, day, reflection, takeaway, now = Date.now() } = input;
  const plan = journey.days[day - 1];
  const words = reflection.trim();
  const mine = (await readJourneys(owner)).mine[journey.slug];
  if (!plan || !words || mine?.current.run !== run) throw new Error("Not a day of this journey");
  const id = journeyNoteId(journey.slug, mine.current.joinedAt, day);
  const before: KeptDay | undefined = mine.current.days[day];
  const old = (await readReflectionLibrary(owner)).find((row) => row.id === id);
  await appendLocalReflection(
    { id, title: `${partName(journey, day)}, ${plan.theme}`, main_reminder: words, short_summary: takeaway.trim() || null, note_type: plan.verse ? "quran_reflection" : "plain", created_at: old?.created_at ?? new Date(now).toISOString() },
    owner,
  );
  const saved = await editJourneys(owner, (state) => (state.mine[journey.slug]?.current.run === run ? keepDay(state, journey, day, id, now) : state));
  const finished = Boolean(saved.after.mine[journey.slug]?.current.completedAt && !saved.before.mine[journey.slug]?.current.completedAt);
  // Editing a day later must not move it back out of wherever it was filed.
  if (before && old) return { finished, collectionMade: false, filed: true };
  try {
    return { finished, collectionMade: await file(owner, journey, id, plan, now), filed: true };
  } catch {
    return { finished, collectionMade: false, filed: false };
  }
}

async function file(owner: string | null, journey: Journey, id: string, plan: Journey["days"][number], now: number): Promise<boolean> {
  const known = (await readJourneys(owner)).mine[journey.slug]?.folderId;
  let folderId = known;
  let made = false;
  await editLibrary(owner, (meta: LibraryMeta) => {
    let next = meta;
    if (!known) {
      const fresh = addFolder(meta, journey.title, `f_journey_${journey.slug}`, now, journey.slug);
      made = Boolean(fresh);
      next = fresh ?? meta;
      // Someone may already have a folder with this name. Use theirs.
      folderId = fresh ? `f_journey_${journey.slug}` : meta.folders.find((row) => row.name === journey.title)?.id;
    }
    // A folder the person removed stays removed, and the note waits in the Inbox.
    const folder = next.folders.some((row) => row.id === folderId) ? folderId : undefined;
    const tags = next.items[id]?.tags ?? [];
    return editItem(next, id, { ...(folder ? { folder } : {}), tags: [...tags, journey.tag ?? plan.theme], ...(plan.verse ? { verses: [plan.verse, ...(next.items[id]?.verses ?? [])] } : {}) });
  });
  if (!known && folderId) {
    const keepId = folderId;
    await editJourneys(owner, (state) => {
      const mine = state.mine[journey.slug];
      return mine ? { ...state, mine: { ...state.mine, [journey.slug]: { ...mine, folderId: keepId } } } : state;
    });
  }
  return made;
}
