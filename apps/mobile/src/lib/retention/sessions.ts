export type SessionMemory = {
  version: 1;
  meaningfulSessions: number;
  lastSessionAt: number | null;
  lastWelcomeDay: string | null;
};

export const EMPTY_SESSION_MEMORY: SessionMemory = {
  version: 1,
  meaningfulSessions: 0,
  lastSessionAt: null,
  lastWelcomeDay: null,
};

const SESSION_GAP_MS = 30 * 60 * 1000;

export function normalizeSessionMemory(input: unknown): SessionMemory {
  if (!input || typeof input !== "object") return { ...EMPTY_SESSION_MEMORY };
  const row = input as Record<string, unknown>;
  if (row.version !== 1) return { ...EMPTY_SESSION_MEMORY };
  return {
    version: 1,
    meaningfulSessions: typeof row.meaningfulSessions === "number" ? Math.max(0, Math.trunc(row.meaningfulSessions)) : 0,
    lastSessionAt: typeof row.lastSessionAt === "number" ? row.lastSessionAt : null,
    lastWelcomeDay: typeof row.lastWelcomeDay === "string" ? row.lastWelcomeDay : null,
  };
}

/** A new session is an app open after a quiet gap. It does not record worship activity. */
export function noteAppOpen(memory: SessionMemory, nowMs: number): SessionMemory {
  if (memory.lastSessionAt && nowMs - memory.lastSessionAt < SESSION_GAP_MS) {
    return { ...memory, lastSessionAt: nowMs };
  }
  return { ...memory, meaningfulSessions: memory.meaningfulSessions + 1, lastSessionAt: nowMs };
}

export function welcomeBackLine(input: { returning: boolean; restMode: boolean }): string {
  if (input.restMode) return "Welcome back. Rest mode is on, and there is nothing to catch up on.";
  if (input.returning) return "Welcome back. Continue only if it helps today.";
  return "Assalamu alaikum";
}
