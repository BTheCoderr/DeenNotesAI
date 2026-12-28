import Constants, { ExecutionEnvironment } from "expo-constants";
import { Platform } from "react-native";

import { liveActivityEligibility, reconcileLiveActivity, type LiveActivityKind } from "./eligibility";

export type LiveActivityStartInput = {
  kind: LiveActivityKind;
  title: string;
  localTime: string;
  targetMs: number;
  ramadanDay: number | null;
  enabled: boolean;
};

export type LiveActivityStatus = {
  supported: boolean;
  active: boolean;
  explanation: string;
};

function expoGo(): boolean {
  return Constants.executionEnvironment === ExecutionEnvironment.StoreClient;
}

export function liveActivitySupport(): LiveActivityStatus {
  if (Platform.OS !== "ios") {
    return { supported: false, active: false, explanation: "Lock Screen countdowns are available on iPhone." };
  }
  if (expoGo()) {
    return {
      supported: false,
      active: false,
      explanation: "Lock Screen countdowns need the DeenNotes iPhone app. Expo Go cannot show them.",
    };
  }
  return { supported: true, active: false, explanation: "A countdown can stay on the Lock Screen for up to eight hours." };
}

async function loadFactory() {
  if (!liveActivitySupport().supported) return null;
  const mod = await import("../../widgets/PrayerCountdownActivity");
  return mod.default;
}

export async function readLiveActivityActive(): Promise<boolean> {
  const factory = await loadFactory();
  if (!factory) return false;
  try {
    return factory.getInstances().length > 0;
  } catch {
    return false;
  }
}

export async function startPrayerLiveActivity(input: LiveActivityStartInput): Promise<{ ok: boolean; message: string }> {
  const support = liveActivitySupport();
  const active = await readLiveActivityActive();
  const eligibility = liveActivityEligibility({
    nowMs: Date.now(),
    targetMs: input.targetMs,
    enabled: input.enabled,
    supported: support.supported,
    alreadyActive: active,
  });
  if (!eligibility.ok) {
    const messages = {
      expired: "That time has already passed.",
      too_far: "A Lock Screen countdown can start only within eight hours.",
      missing: "Prayer times are not ready yet.",
      duplicate: "A countdown is already on the Lock Screen.",
      unsupported: support.explanation,
      disabled: "Turn on this countdown in Settings first.",
    } as const;
    return { ok: false, message: messages[eligibility.reason] };
  }
  const factory = await loadFactory();
  if (!factory) return { ok: false, message: support.explanation };
  try {
    factory.start(
      {
        kind: input.kind,
        title: input.title,
        localTime: input.localTime,
        startMs: Date.now(),
        endMs: input.targetMs,
        ramadanDay: input.ramadanDay,
      },
      "deennotes://prayer",
      new Date(input.targetMs),
    );
    return { ok: true, message: "Countdown started on the Lock Screen." };
  } catch {
    return { ok: false, message: "The Lock Screen countdown could not start on this device." };
  }
}

export async function stopPrayerLiveActivity(): Promise<void> {
  const factory = await loadFactory();
  if (!factory) return;
  for (const instance of factory.getInstances()) {
    await instance.end("immediate");
  }
}

export async function reconcilePrayerLiveActivity(input: { targetMs: number | null; locationChanged: boolean }): Promise<void> {
  const factory = await loadFactory();
  if (!factory) return;
  const action = reconcileLiveActivity({ nowMs: Date.now(), targetMs: input.targetMs, locationChanged: input.locationChanged });
  if (action === "keep") return;
  for (const instance of factory.getInstances()) {
    await instance.end("immediate");
  }
}
