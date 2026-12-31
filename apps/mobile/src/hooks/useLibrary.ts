import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";

import { useChapters } from "../api/hooks/useChapters";
import { useDeenNotesList } from "../api/hooks/useDeenNotes";
import { editItem, emptyMeta, type LibraryMeta } from "../lib/library/meta";
import { editLibrary, readLibraryMeta, subscribeLibrary } from "../lib/library/meta-storage";
import { arrange, cloudEntry, phoneEntries } from "../lib/library/sources";
import type { NoteEntry } from "../lib/notes/entries";
import { findJourney } from "../lib/journeys/registry";
import { notesOnJourneys } from "../lib/journeys/state";
import { useJourneys } from "./useJourneys";

const NOTHING: readonly NoteEntry[] = [];

/** How this person arranged their library. Null while it is being read, and never another account's. */
export function useLibraryMeta(owner: string | null, enabled = true): LibraryMeta | null {
  const [held, setHeld] = useState<{ owner: string | null; meta: LibraryMeta } | null>(null);
  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    const read = () =>
      void readLibraryMeta(owner).then((meta) => {
        if (alive) setHeld({ owner, meta });
      });
    read();
    const stop = subscribeLibrary(read);
    return () => {
      alive = false;
      stop();
    };
  }, [enabled, owner]);
  return held && held.owner === owner ? held.meta : null;
}

/** Everything someone kept, from every store, with folders, topics and linked ayahs. */
export function useLibrary() {
  const { auth, owner, state } = useJourneys();
  const journeys = useMemo(() => new Map([...(state ? notesOnJourneys(state) : [])].map(([id, row]) => [id, { ...row, title: findJourney(row.slug)?.title ?? "Journey" }])), [state]);
  const signedIn = Boolean(auth.ready && auth.accessToken);
  const cloud = useDeenNotesList(signedIn);
  const { data: chapters } = useChapters();
  const meta = useLibraryMeta(owner, auth.ready);
  const [phone, setPhone] = useState<{ owner: string | null; entries: NoteEntry[]; missing: boolean } | null>(null);

  const reload = useCallback(async () => {
    if (!auth.ready) return;
    const next = await phoneEntries(owner);
    setPhone({ owner, ...next });
  }, [auth.ready, owner]);

  useFocusEffect(
    useCallback(() => {
      void reload();
    }, [reload]),
  );

  // A slow read for the last account must not show under this one.
  const mine = phone && auth.ready && phone.owner === owner ? phone : null;
  const names = useMemo(() => new Map((chapters?.chapters ?? []).map((row) => [row.id, row.nameArabic])), [chapters]);
  const entries = useMemo(
    () => arrange((signedIn ? cloud.data ?? [] : []).map(cloudEntry), mine?.entries ?? NOTHING, meta ?? emptyMeta(), names, journeys),
    [cloud.data, journeys, meta, mine, names, signedIn],
  );
  return { auth, owner, signedIn, cloud, entries, meta, ready: Boolean(mine && meta), missing: mine?.missing ?? false, reload };
}

export const saveItem = (owner: string | null, id: string, patch: Parameters<typeof editItem>[2]) => editLibrary(owner, (meta) => editItem(meta, id, patch));
