import { useFocusEffect } from "expo-router";
import { useCallback, useRef, useState } from "react";

import { readRamadanCompanion, writeRamadanCompanion, type RamadanCompanionState } from "../lib/ramadan/companion-storage";
import { showToast } from "../lib/toast";

/**
 * The same private Ramadan plan the Ramadan page uses. Read again whenever the page comes back, and every change starts
 * from what is stored, so two open pages cannot undo each other.
 */
export function useCompanion(owner: string | null) {
  const [held, setHeld] = useState<{ owner: string | null; plan: RamadanCompanionState } | null>(null);
  const edits = useRef<Promise<unknown>>(Promise.resolve());
  useFocusEffect(
    useCallback(() => {
      let alive = true;
      void edits.current.then(() => readRamadanCompanion(owner)).then((plan) => alive && setHeld({ owner, plan }));
      return () => {
        alive = false;
      };
    }, [owner]),
  );
  const change = useCallback(
    (edit: (plan: RamadanCompanionState) => Partial<RamadanCompanionState>) => {
      const next = edits.current.then(async () => {
        const now = await readRamadanCompanion(owner);
        const plan = { ...now, ...edit(now) };
        await writeRamadanCompanion(owner, plan);
        setHeld({ owner, plan });
      });
      edits.current = next.catch(() => showToast("That did not save. Please try again."));
      return next.then(() => true, () => false);
    },
    [owner],
  );
  return { plan: held?.owner === owner ? held.plan : null, change };
}
