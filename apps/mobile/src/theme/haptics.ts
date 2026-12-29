import * as Haptics from "expo-haptics";
import { Platform } from "react-native";

/**
 * selection: tabs, sheets, switches, choosing a row.
 * mark:      bookmark, khutbah marker, start recording, finishing a planned task.
 * success:   note saved, recording saved, purchase confirmed, Qibla aligned (once, on entry).
 */
export function haptic(kind: "selection" | "mark" | "success"): void {
  if (Platform.OS === "web") return;
  const run =
    kind === "selection" ? Haptics.selectionAsync()
    : kind === "mark" ? Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)
    : Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  run.catch(() => {}); // Feedback is optional. A phone without it must not fail.
}
