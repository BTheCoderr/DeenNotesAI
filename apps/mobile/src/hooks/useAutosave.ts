import { useCallback, useEffect, useRef, useState } from "react";

export type SaveState = "idle" | "saving" | "saved" | "failed";

/** Saves text shortly after typing stops, and at once when the screen closes. */
export function useAutosave(save: (text: string) => Promise<void>, delay = 500) {
  const [state, setState] = useState<SaveState>("idle");
  const pending = useRef<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const alive = useRef(true);
  const saveRef = useRef(save);
  useEffect(() => {
    saveRef.current = save;
  }, [save]);

  const flush = useCallback(async () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    const text = pending.current;
    if (text === null) return;
    pending.current = null;
    if (alive.current) setState("saving");
    try {
      await saveRef.current(text);
      if (alive.current && pending.current === null) setState("saved");
    } catch {
      // Keep the words so the next edit, a retry or leaving the screen tries again.
      pending.current ??= text;
      if (alive.current) setState("failed");
    }
  }, []);

  const change = useCallback(
    (text: string) => {
      pending.current = text;
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => void flush(), delay);
    },
    [delay, flush],
  );

  /** Drops anything unsaved, for when the note itself is being deleted. */
  const cancel = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    pending.current = null;
  }, []);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      void flush();
    };
  }, [flush]);

  return { state, change, flush, cancel };
}
