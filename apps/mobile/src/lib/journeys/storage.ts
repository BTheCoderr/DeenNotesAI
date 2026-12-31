import AsyncStorage from "@react-native-async-storage/async-storage";

import { scopedStorageKey } from "../owner-scope";
import { emptyJourneys, parseJourneys, type JourneysState } from "./state";

export const JOURNEYS_KEY = "deennotes.mobile.journeys.v1";

const listeners = new Set<() => void>();
export function subscribeJourneys(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Told only that a save failed, for the optional quality counts. */
const failures = new Set<() => void>();
export function onJourneySaveFailed(listener: () => void) {
  failures.add(listener);
  return () => {
    failures.delete(listener);
  };
}

function parse(raw: string | null): JourneysState | null {
  if (!raw) return emptyJourneys();
  try {
    return parseJourneys(JSON.parse(raw));
  } catch {
    return null;
  }
}

/** Throws when the phone cannot read it, so nobody is shown an empty journey by mistake. */
export async function readJourneys(owner: string | null): Promise<JourneysState> {
  return parse(await AsyncStorage.getItem(scopedStorageKey(JOURNEYS_KEY, owner))) ?? emptyJourneys();
}

let edits: Promise<unknown> = Promise.resolve();
/** Changes run one after another. A damaged file is set aside, never written over. */
export function editJourneys(owner: string | null, change: (state: JourneysState) => JourneysState): Promise<{ before: JourneysState; after: JourneysState }> {
  const next = edits.then(async () => {
    const key = scopedStorageKey(JOURNEYS_KEY, owner);
    const raw = await AsyncStorage.getItem(key);
    const read = parse(raw);
    if (!read && raw) await AsyncStorage.setItem(`${key}:damaged`, raw);
    const before = read ?? emptyJourneys();
    const after = change(before);
    if (after !== before) await AsyncStorage.setItem(key, JSON.stringify(after));
    return { before, after };
  });
  edits = next.catch(() => failures.forEach((listener) => listener()));
  void next.then(() => listeners.forEach((listener) => listener())).catch(() => {});
  return next;
}
