import AsyncStorage from "@react-native-async-storage/async-storage";

import { scopedStorageKey } from "./owner-scope";

export const REST_KEY = "deennotes.mobile.rest.v1";
export type RestState = { paused: boolean; ready: boolean; busy: boolean; error: boolean };

const CLOSED: RestState = { paused: false, ready: false, busy: false, error: false };
let state = CLOSED;
let owner: string | null | undefined;
const listeners = new Set<() => void>();

export const restState = () => state;
function update(patch: Partial<RestState>) {
  state = { ...state, ...patch };
  listeners.forEach((listener) => listener());
}

/** Someone who turned it on before signing in keeps it. It then leaves the shared place, so the next account never sees it. */
async function read(who: string | null): Promise<boolean> {
  const mine = scopedStorageKey(REST_KEY, who);
  const own = await AsyncStorage.getItem(mine);
  if (own !== null) return own === "1";
  for (const key of who ? [scopedStorageKey(REST_KEY, null), REST_KEY] : [REST_KEY]) {
    const earlier = await AsyncStorage.getItem(key);
    if (earlier === null) continue;
    await AsyncStorage.setItem(mine, earlier);
    await AsyncStorage.removeItem(key);
    return earlier === "1";
  }
  return false;
}

/** Rest mode can say something private about a person, so each account has its own. */
export async function loadRestMode(who: string | null): Promise<void> {
  if (owner === who && (state.ready || state.busy)) return;
  owner = who;
  update({ ...CLOSED, busy: true });
  try {
    const paused = await read(who);
    if (owner === who) update({ paused, ready: true, busy: false });
  } catch {
    if (owner === who) update({ busy: false, error: true });
  }
}

export async function setRestPaused(next: boolean): Promise<void> {
  if (state.busy || owner === undefined) return;
  const who = owner;
  update({ busy: true, error: false });
  try {
    await AsyncStorage.setItem(scopedStorageKey(REST_KEY, who), next ? "1" : "0");
    if (owner === who) update({ paused: next, ready: true, busy: false });
  } catch {
    if (owner === who) update({ busy: false, error: true });
  }
}

export function subscribeRest(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}
