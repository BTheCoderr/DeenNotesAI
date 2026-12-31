import { Button } from "../../design-system/Button";
import { Sheet } from "../../design-system/Sheet";
import { Text } from "../../design-system/Text";
import type { PremiumGateReason } from "../../contracts/premium";

const COPY: Record<string, { title: string; body: string; free: string }> = {
  offline_quran_audio: { title: "Save this recitation", body: "Plus keeps recitation on this phone for when you are offline. Listening online stays free.", free: "Keep listening online" },
  khutbah_recording: { title: "Record a khutbah", body: "Plus records on this phone, with markers and notes. Writing notes stays free.", free: "Write a note instead" },
  compose_ai_quota: { title: "Your five free AI reflections are used", body: "Plus adds more, within a daily limit everyone shares. Your own notes are always free.", free: "Keep writing on my own" },
  advanced_prayer_reminders: { title: "Extra reminders", body: "Plus adds Jumu’ah, suhoor and iftar, and a reminder 30 minutes before. The five daily reminders are free.", free: "Keep the five daily ones" },
  discovery: { title: "What Plus adds", body: "Khutbah recordings, saved recitation, and more AI help. Reading, prayer times and your notes stay free.", free: "Not now" },
  ramadan_planning: { title: "Planning with Plus", body: "The calendar and prayer times stay free.", free: "Not now" },
};

export function ContextualPremiumSheet({
  open,
  reason,
  onClose,
  onUpgrade,
}: {
  open: boolean;
  reason: PremiumGateReason | null;
  onClose: () => void;
  onUpgrade: () => void;
}) {
  const copy = (reason && COPY[reason]) || {
    title: "DeenNotes Plus",
    body: "This is part of Plus. Everything you saved stays yours.",
    free: "Not now",
  };
  return (
    <Sheet open={open} title={copy.title} onClose={onClose}>
      <Text variant="secondary">
        {copy.body}
      </Text>
      <Button label="See what Plus adds" onPress={onUpgrade} style={{ marginTop: 16 }} />
      <Button kind="text" label={copy.free} onPress={onClose} style={{ marginTop: 4 }} />
    </Sheet>
  );
}
