import { useSyncExternalStore } from "react";

import { restState, setRestPaused as save, subscribeRest } from "../lib/rest-mode-store";

export function useRestMode() {
  return useSyncExternalStore(subscribeRest, restState, restState);
}

export function setRestPaused(next: boolean) {
  void save(next);
}
