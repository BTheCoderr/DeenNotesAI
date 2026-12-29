import AsyncStorage from "@react-native-async-storage/async-storage";

import type { ReadingSize } from "../theme/ThemeProvider";
import { readingScale } from "../theme/tokens";

const KEY = "deennotes.mobile.prefs.readingSize.v1";

export const READING_SIZE_OPTIONS: { id: ReadingSize; label: string }[] = [
  { id: "small", label: "Small" },
  { id: "normal", label: "Normal" },
  { id: "large", label: "Large" },
  { id: "largest", label: "Largest" },
];

export function isReadingSize(value: string | null | undefined): value is ReadingSize {
  return Boolean(value && value in readingScale);
}

export async function readReadingSize(): Promise<ReadingSize> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    return isReadingSize(raw) ? raw : "normal";
  } catch {
    return "normal";
  }
}

export async function writeReadingSize(next: ReadingSize): Promise<void> {
  await AsyncStorage.setItem(KEY, next);
}
