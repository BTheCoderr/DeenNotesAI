"use client";

import { useSyncExternalStore } from "react";

const MINUTE = 60_000;
function subscribe(tick: () => void) {
  const timer = setInterval(tick, MINUTE);
  return () => clearInterval(timer);
}

/** The visitor's clock, to the minute. Null while the page is still the one the server made. */
export function useNow(): number | null {
  return useSyncExternalStore(subscribe, () => Math.floor(Date.now() / MINUTE) * MINUTE, () => null);
}
