import { useEffect } from "react";
import { AppState } from "react-native";

import { useMobileSession } from "../hooks/useMobileSession";
import { recordSessionOpen } from "../lib/retention/session-storage";

/** Counts quiet app opens and reconciles Lock Screen countdowns when the app returns. */
export function SessionBootstrap() {
  const owner = useMobileSession().session?.user.id ?? null;
  const ready = useMobileSession().ready;

  useEffect(() => {
    if (!ready) return;
    void recordSessionOpen(owner);
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") void recordSessionOpen(owner);
    });
    return () => sub.remove();
  }, [owner, ready]);

  return null;
}
