import { apiUrl } from "../apiBase";
import { splitQuranApiJson } from "../../api/types";

export type MobileTranslation = {
  id?: number;
  name?: string;
  authorName?: string;
  languageName?: string;
};

export async function fetchMobileTranslations(): Promise<MobileTranslation[]> {
  const res = await fetch(apiUrl("/api/quran/translations"));
  const raw: unknown = await res.json();
  const { data } = splitQuranApiJson<{ translations?: MobileTranslation[] }>(raw);
  if (!res.ok || !Array.isArray(data.translations)) throw new Error("Could not load translations.");
  return data.translations;
}
