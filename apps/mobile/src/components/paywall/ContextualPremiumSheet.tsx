import { Button } from "../../design-system/Button";
import { Mark } from "../../design-system/Mark";
import { Sheet } from "../../design-system/Sheet";
import { Text } from "../../design-system/Text";
import type { PremiumGateReason } from "../../contracts/premium";

const COPY: Record<string, { title: string; body: string; free: string }> = {
  offline_quran_audio: {
    title: "Offline Quran audio",
    body: "Plus can keep recitation on this device. Online listening stays free.",
    free: "Continue listening online",
  },
  khutbah_recording: {
    title: "Khutbah recording",
    body: "Plus can save khutbah recordings on this device. Written reflections stay available.",
    free: "Write a personal note",
  },
  compose_ai_quota: {
    title: "AI reflection credits",
    body: "The free saved AI reflections for this account are used. Plus still shares the daily limit for everyone.",
    free: "Keep writing this note",
  },
  advanced_prayer_reminders: {
    title: "Advanced reminders",
    body: "Plus adds optional lead times and special reminders. Basic prayer reminders stay free.",
    free: "Keep basic reminders",
  },
  ramadan_planning: {
    title: "Month planning",
    body: "Advanced planning stays with Plus. Calendar browsing and today’s prayer times stay free.",
    free: "Return to prayer times",
  },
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
    body: "This optional tool is part of Plus. Your saved notes stay available.",
    free: "Not now",
  };
  return (
    <Sheet open={open} title={copy.title} onClose={onClose}>
      <Mark height={36} />
      <Text variant="secondary" style={{ marginTop: 12 }}>
        {copy.body}
      </Text>
      <Button label="View Plus" onPress={onUpgrade} style={{ marginTop: 16 }} />
      <Button kind="quiet" label={copy.free} onPress={onClose} style={{ marginTop: 8 }} />
      <Button kind="text" label="Dismiss" onPress={onClose} />
    </Sheet>
  );
}
