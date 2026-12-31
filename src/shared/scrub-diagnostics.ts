/**
 * Error reports help fix crashes. They never need to know what someone read, where they pray or which page they were on.
 * Addresses inside the app and on the network can hold an ayah, a journey, a note's id or a position, so none of them leave.
 */
type Crumb = { type?: string; category?: string; message?: string; level?: unknown; timestamp?: number; data?: Record<string, unknown> };

/** Null drops it. What is left says that something happened, not what it was about. */
export function scrubBreadcrumb<T extends Crumb>(crumb: T): T | null {
  const category = crumb.category ?? "";
  if (category === "console" || category.startsWith("ui.") || category === "touch") return null;
  const kept: Record<string, unknown> = {};
  for (const key of ["method", "status_code", "state"]) {
    const value = crumb.data?.[key];
    if (typeof value === "number" || (typeof value === "string" && value.length <= 24 && !/[/:?]/.test(value))) kept[key] = value;
  }
  const next = { ...crumb };
  delete next.data;
  delete next.message;
  return Object.keys(kept).length ? { ...next, data: kept } : next;
}

const ADDRESS = /(?:[a-z][a-z0-9+.-]*:\/\/|\/)[^\s"')]+/gi;
/** Takes addresses and coordinates out of a sentence. */
export const scrubText = (text: string) => text.replace(ADDRESS, "[address]").replace(/-?\d{1,3}\.\d{3,}/g, "[number]").slice(0, 200);
