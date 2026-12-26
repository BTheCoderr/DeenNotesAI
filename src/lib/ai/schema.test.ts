import { describe, expect, it } from "vitest";

import { parseModelJson } from "./parse-json";
import { aiNoteSchema, parseGeneratedNote, quranRefAiSchema } from "./schema";

const validPayload = {
  title: "Patience after a long week",
  short_summary:
    "Notes tied patience to tawakkul and small pauses before reacting under stress.",
  main_reminder: "Choose one calm pause before answering when tight this week.",
  key_reminders: ["Patience is active, not passive."],
  action_steps: ["Journal one moment of sabr."],
  reflection_questions: ["Where did I rush my response?"],
  dua_prompts: ["Ask Allah for steadfastness in your own words."],
  share_card_text:
    "Before you answer, breathe once—small pauses guard the heart.",
  safety_note:
    "DeenNotes is not for fatwas; ask a qualified scholar for rulings.",
};

describe("aiNoteSchema", () => {
  it("accepts a complete strict payload", () => {
    const parsed = aiNoteSchema.parse(validPayload);
    expect(parsed.title).toBe(validPayload.title);
    expect(parsed.short_summary).toContain("tawakkul");
  });

  it("rejects unknown keys", () => {
    expect(() =>
      aiNoteSchema.parse({ ...validPayload, summary: "legacy" }),
    ).toThrow();
  });

  it("accepts optional quran_refs", () => {
    const parsed = aiNoteSchema.parse({
      ...validPayload,
      quran_refs: [{ chapter: 2, verse: 255 }],
    });
    expect(parsed.quran_refs?.[0]).toEqual({ chapter: 2, verse: 255 });
  });
});

describe("Quran citation bounds", () => {
  it("rejects nonexistent and malformed ayah references", () => {
    for (const ref of [{ chapter: 108, verse: 99 }, { chapter: 1, verse: 8 }, { chapter: 114, verse: 7 }, { chapter: 0, verse: 1 }, { chapter: 2, verse: 0 }, { chapter: 2, verse: 1.5 }]) {
      expect(quranRefAiSchema.safeParse(ref).success).toBe(false);
    }
    expect(aiNoteSchema.safeParse({ ...validPayload, quran_refs: [{ chapter: 108, verse: 99 }] }).success).toBe(false);
  });
  it("accepts valid chapter-specific boundaries", () => {
    for (const ref of [{ chapter: 108, verse: 3 }, { chapter: 1, verse: 7 }, { chapter: 2, verse: 286 }, { chapter: 114, verse: 6 }]) {
      expect(quranRefAiSchema.safeParse(ref).success).toBe(true);
    }
  });
});

describe("parseModelJson", () => {
  it("strips markdown json fences", () => {
    const raw = "```json\n{\"a\":1}\n```";
    expect(parseModelJson(raw)).toEqual({ a: 1 });
  });
});


describe("parseGeneratedNote", () => {
  it("keeps an explicitly cited ayah while dropping invalid, invented and clock references", () => {
    const ref = { chapter: 2, verse: 255 };
    const note = parseGeneratedNote({ ...validPayload, quran_refs: [
      null, ref, ref, { chapter: 108, verse: 99 }, { chapter: 12, verse: 30 },
      { chapter: 94, verse: 5 }, { chapter: 2, verse: 255.1 },
    ] }, "Qur’an 2:255 at 12:30 pm. Surah 108:99");
    expect(note.quran_refs).toEqual([ref]);
    expect(note.title).toBe(validPayload.title);
  });
  it("recognizes the mobile reader seed and preserves strict note validation", () => {
    const ref = { chapter: 94, verse: 6 };
    expect(parseGeneratedNote({ ...validPayload, quran_refs: [ref] }, "Reflection — Surah 94, Ayah 6").quran_refs).toEqual([ref]);
    expect(parseGeneratedNote({ ...validPayload, quran_refs: "bad" }, "").quran_refs).toEqual([]);
    expect(() => parseGeneratedNote({ ...validPayload, title: "", quran_refs: [null] }, "")).toThrow();
  });
});
