import { reserveGeneration } from "@/lib/ai/generation-budget";
import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { generateNoteFromRaw } from "@/lib/ai";
import { APP_DISCLAIMER, NOTE_TYPE_LABELS } from "@/lib/constants";
import type { NoteTypeEnum } from "@/lib/database.types";
import { corsHeadersForMobileApi, getSupabaseAndUserForApi } from "@/lib/supabase/mobile-bearer-client";

const SESSION_ERROR = "Your session expired. Please sign in again.";

const noteTypes = [
  "khutbah",
  "lecture",
  "quran_reflection",
  "halaqa",
  "personal_reminder",
] as const satisfies readonly NoteTypeEnum[];

const bodySchema = z.object({
  noteType: z.enum(noteTypes),
  rawInput: z
    .string()
    .trim()
    .max(24000, "Please shorten your notes to 24,000 characters.")
    .min(1, "Paste your notes so DeenNotes can reflect them back."),
});

function logApiAuthDebug(
  route: string,
  request: NextRequest,
  hasUser: boolean,
  hasAuthCookies: boolean,
  bearer: boolean,
) {
  if (process.env.NODE_ENV !== "development") return;
  console.log("[deennotes api auth]", {
    route,
    pathname: request.nextUrl.pathname,
    hasUser,
    hasAuthCookies,
    bearer,
  });
}

export async function OPTIONS(request: NextRequest) {
  return new NextResponse(null, {
    status: 204,
    headers: corsHeadersForMobileApi(request),
  });
}

export async function POST(request: NextRequest) {
  const cors = corsHeadersForMobileApi(request);
  const bearer =
    Boolean(request.headers.get("authorization")?.replace(/^Bearer\s+/i, "").trim()) ||
    false;

  let user;
  let hasAuthCookies = false;

  try {
    const ctx = await getSupabaseAndUserForApi(request);
    user = ctx.user;
    hasAuthCookies = ctx.hasAuthCookies;
  } catch {
    return NextResponse.json(
      { error: SESSION_ERROR },
      { status: 401, headers: cors },
    );
  }

  logApiAuthDebug("POST /api/generate-note", request, Boolean(user), hasAuthCookies, bearer);

  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400, headers: cors });
  }

  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) {
    const msg =
      parsed.error.flatten().fieldErrors.noteType?.[0] ??
      parsed.error.flatten().fieldErrors.rawInput?.[0] ??
      "Invalid request";
    return NextResponse.json({ code: "AI_INPUT", error: msg }, { status: 400, headers: cors });
  }

  const { noteType, rawInput } = parsed.data;
  const noteTypeLabel = NOTE_TYPE_LABELS[noteType];

  let reservation;
  try {
    reservation = await reserveGeneration(user.id);
  } catch (err) {
    const sandbox =
      err instanceof Error && err.message === "Subscription sandbox";
    return NextResponse.json(
      {
        code: sandbox ? "AI_SUBSCRIPTION_VERIFY" : "AI_UNAVAILABLE",
        error: sandbox
          ? "We could not verify a sandbox purchase against production billing. Your words are still here. Use a production build with REVENUECAT_ALLOW_SANDBOX for isolated review, or test AI on a local/dev deploy."
          : "AI access could not be verified. Your draft is still here. Please try later.",
      },
      { status: 503, headers: cors },
    );
  }
  if (!reservation) return NextResponse.json(
    { code: "AI_UNAVAILABLE", error: "AI access could not be verified. Your draft is still here. Please try later." },
    { status: 503, headers: cors });
  if (!reservation.finish) {
    const quota = reservation.denied === "quota";
    const busy = reservation.denied === "busy";
    return NextResponse.json({
      code: quota ? "AI_QUOTA" : busy ? "AI_BUSY" : "AI_BUDGET",
      error: quota ? "Your five free AI reflections are used. Open DeenNotes Plus to continue or restore purchases."
        : busy ? "Another reflection is in progress. Check your library before retrying."
        : "AI has reached its daily capacity. Please try after midnight UTC.",
    }, { status: quota ? 403 : 429, headers: cors });
  }
  let ai;
  try {
    ai = await generateNoteFromRaw({ noteTypeLabel, rawInput });
  } catch {
    await reservation.finish(null).catch(() => {});
    console.error("Reflection generation failed");
    return NextResponse.json(
      { error: "We couldn't generate your note. Try again in a moment." },
      { status: 502, headers: cors },
    );
  }

  const disclaimer = [APP_DISCLAIMER, ai.safety_note].filter(Boolean).join("\n\n");

  try {
    const freeUsed = await reservation.finish({
      note_type: noteType,
      title: ai.title,
      raw_input: rawInput,
      summary: ai.short_summary,
      short_summary: ai.short_summary,
      main_reminder: ai.main_reminder,
      key_reminders: ai.key_reminders,
      action_steps: ai.action_steps,
      reflection_questions: ai.reflection_questions,
      dua_prompts: ai.dua_prompts,
      share_card_text: ai.share_card_text,
      disclaimer,
      quran_refs:
        ai.quran_refs && ai.quran_refs.length ? ai.quran_refs : null,
    });
    return NextResponse.json({ noteId: reservation.ticket, freeUsed }, { headers: cors });
  } catch {
    await reservation.finish(null).catch(() => {});
    return NextResponse.json(
      { code: "SAVE_UNCONFIRMED", error: "Could not confirm the save. Check your library before trying again." },
      { status: 503, headers: cors });
  }
}
