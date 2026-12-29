import type { ToastData } from "../design-system/Chrome";

let current: ToastData | null = null;
let counter = 0;
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((listener) => listener());
}

/** A short confirmation at the bottom of the screen, with Undo when the action can be taken back. */
export function showToast(message: string, undo?: () => void) {
  current = { id: ++counter, message, undo };
  emit();
}

export function clearToast() {
  if (!current) return;
  current = null;
  emit();
}

export function subscribeToast(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function currentToast() {
  return current;
}
