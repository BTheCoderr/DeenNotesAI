/** A pretend date is only ever used in a development build. TestFlight and the App Store always use the real one. */
export function developmentClock(isDev: boolean, value: number | null): number | null {
  return isDev && value != null && Number.isFinite(value) ? value : null;
}

const isDev = typeof __DEV__ !== "undefined" && __DEV__;
let pretend: number | null = null;
const listeners = new Set<() => void>();

export const journeyNow = () => developmentClock(isDev, pretend) ?? Date.now();
export const pretendNow = () => developmentClock(isDev, pretend);
export function setPretendNow(value: number | null) {
  pretend = developmentClock(isDev, value);
  listeners.forEach((listener) => listener());
}
export function subscribeClock(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
