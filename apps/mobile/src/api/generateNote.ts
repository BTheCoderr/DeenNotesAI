import { apiUrl } from "../lib/apiBase";

export type GenerateNoteBody = {
  noteType:
    | "khutbah"
    | "lecture"
    | "quran_reflection"
    | "halaqa"
    | "personal_reminder";
  rawInput: string;
};

export class GenerationError extends Error {
  constructor(public code: string, message: string) { super(message); }
}

export type GenerateNoteResponse = { noteId: string; freeUsed?: number } | { error: string; code?: string };

export async function postGenerateNote(
  accessToken: string,
  body: GenerateNoteBody,
): Promise<{ noteId: string; freeUsed: number | null }> {
  const res = await fetch(apiUrl("/api/generate-note"), {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify(body),
  });

  const data = (await res.json()) as GenerateNoteResponse;

  if (!res.ok || !data || typeof data !== "object" || !("noteId" in data) || typeof data.noteId !== "string" || !data.noteId.trim()) {
    const msg =
      data && typeof data === "object" && "error" in data && typeof data.error === "string"
        ? data.error
        : "Could not generate your reflection.";
    if (data && typeof data === "object" && "code" in data &&
        typeof data.code === "string" && ["AI_QUOTA","AI_BUDGET","AI_BUSY","AI_UNAVAILABLE","AI_SUBSCRIPTION_VERIFY","SAVE_UNCONFIRMED","AI_INPUT"].includes(data.code)) {
      throw new GenerationError(data.code, msg);
    }
    throw new Error(msg);
  }

  return { noteId: data.noteId, freeUsed: Number.isInteger(data.freeUsed) ? (data.freeUsed as number) : null };
}
