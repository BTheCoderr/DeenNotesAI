import AsyncStorage from "@react-native-async-storage/async-storage";

import { findJourney, journeyHref } from "./registry";

/** Remembers an event link that was opened before setup was finished. Only our own event pages are ever kept. */
const KEY = "deennotes.mobile.pending-event.v1";
const KEEP_FOR = 7 * 86_400_000;

export async function keepPendingEvent(pathname: string, now = Date.now()): Promise<void> {
  const slug = /^\/events\/([^/?#]+)\/?$/.exec(pathname)?.[1];
  const journey = slug ? findJourney(slug) : null;
  if (journey) await AsyncStorage.setItem(KEY, JSON.stringify({ slug: journey.slug, at: now })).catch(() => {});
}

/** Gives it back once, then forgets it. */
export async function takePendingEvent(now = Date.now()): Promise<ReturnType<typeof journeyHref> | null> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (!raw) return null;
    await AsyncStorage.removeItem(KEY);
    const row = JSON.parse(raw) as { slug?: unknown; at?: unknown };
    const journey = findJourney(row.slug);
    return journey && typeof row.at === "number" && now - row.at < KEEP_FOR ? journeyHref(journey.slug) : null;
  } catch {
    return null;
  }
}
