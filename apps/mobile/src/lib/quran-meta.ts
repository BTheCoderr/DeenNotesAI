import type { QuranPublicApiMeta } from "../api/types";

export function offlineReflectionSubtitle(meta: QuranPublicApiMeta | null): string | null {
  if (!meta?.offlineReflectionDataset) return null;
  return "Some lines are shown for practice until a fuller Quran text is available.";
}
