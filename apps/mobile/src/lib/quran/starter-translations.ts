import type { ReflectionLanguageCode } from "../../contracts/quran-preferences";

/** Quran.com translation resource ids, checked against its public list on 2026-12-28. */
export const STARTER_TRANSLATIONS: readonly { id: number; language: string; name: string; code?: ReflectionLanguageCode }[] = [
  { id: 20, language: "English", name: "Saheeh International", code: "en" },
  { id: 31, language: "French", name: "Muhammad Hamidullah", code: "fr" },
  { id: 97, language: "Urdu", name: "Abul A’la Maududi", code: "ur" },
  { id: 33, language: "Indonesian", name: "Indonesian Islamic Affairs Ministry", code: "id" },
  { id: 77, language: "Turkish", name: "Diyanet", code: "tr" },
  { id: 83, language: "Spanish", name: "Isa García" },
];
