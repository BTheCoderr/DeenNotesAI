import { DEENNOTES_SAFETY_DISCLAIMER } from "@/shared/safety-copy";

export const APP_DISCLAIMER = DEENNOTES_SAFETY_DISCLAIMER;

export const NOTE_TYPE_LABELS: Record<
  | "khutbah"
  | "lecture"
  | "quran_reflection"
  | "halaqa"
  | "personal_reminder",
  string
> = {
  khutbah: "Khutbah",
  lecture: "Islamic lecture",
  quran_reflection: "Qur’an reflection",
  halaqa: "Halaqa",
  personal_reminder: "Reminder & dua",
};

export function labelForNoteType(type: string): string {
  if (type in NOTE_TYPE_LABELS) {
    return NOTE_TYPE_LABELS[type as keyof typeof NOTE_TYPE_LABELS];
  }
  return type;
}
