import { useEffect } from "react";
import { AppState } from "react-native";

import { useMobileSession } from "../hooks/useMobileSession";
import { loadRestMode } from "../lib/rest-mode-store";
import { recordSessionOpen } from "../lib/retention/session-storage";

/** Counts quiet app opens and opens this person's own rest mode setting. */
export function SessionBootstrap() {
  const auth = useMobileSession();
  const owner = auth.session?.user.id ?? null;
  const ready = auth.ready;

  useEffect(() => {
    if (!ready) return;
    void recordSessionOpen(owner);
    void loadRestMode(owner);
    const sub = AppState.addEventListener("change", (state) => {
      if (state !== "active") return;
      void recordSessionOpen(owner);
      void loadRestMode(owner);
    });
    return () => sub.remove();
  }, [owner, ready]);

  return null;
}
