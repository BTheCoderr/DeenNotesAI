const listeners = new Set<() => void>();

export function notifyWidgetChange() {
  listeners.forEach(listener => listener());
}

export function subscribeWidgetChange(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
