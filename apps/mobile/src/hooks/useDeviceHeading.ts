import * as Location from "expo-location";
import { Magnetometer } from "expo-sensors";
import { useEffect, useState } from "react";
import { Platform } from "react-native";

export type DeviceHeadingState = {
  heading: number | null;
  available: boolean;
  /** true north from the device when available */
  usesTrueNorth: boolean;
  error: string | null;
  disclosure: string | null;
};

function magnetometerToHeading(x: number, y: number): number {
  let angle =
    Platform.OS === "ios"
      ? Math.atan2(-x, y) * (180 / Math.PI)
      : Math.atan2(y, x) * (180 / Math.PI);
  return (angle + 360) % 360;
}

/**
 * Foreground compass heading in degrees clockwise from **true north** when the OS provides it.
 * Falls back to magnetic north with an explicit disclosure string.
 */
export function useDeviceHeading(active = true): DeviceHeadingState {
  const [heading, setHeading] = useState<number | null>(null);
  const [available, setAvailable] = useState(true);
  const [usesTrueNorth, setUsesTrueNorth] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [disclosure, setDisclosure] = useState<string | null>(null);

  useEffect(() => {
    if (!active) return;

    let magSub: { remove: () => void } | null = null;
    let headingSub: Location.LocationSubscription | null = null;
    let cancelled = false;

    void (async () => {
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (cancelled) return;
        if (status === "granted") {
          const watch = await Location.watchHeadingAsync((h) => {
            const trueH = h.trueHeading;
            if (typeof trueH === "number" && trueH >= 0) {
              setUsesTrueNorth(true);
              setDisclosure(null);
              setHeading((trueH + 360) % 360);
              return;
            }
            const mag = h.magHeading;
            if (typeof mag === "number" && Number.isFinite(mag)) {
              setUsesTrueNorth(false);
              setDisclosure(
                "True north is unavailable. This dial uses magnetic north and may differ slightly from Maps.",
              );
              setHeading((mag + 360) % 360);
            }
          });
          if (!cancelled) {
            headingSub = watch;
            setAvailable(true);
            return;
          }
          watch.remove();
        }
      } catch {
        /* fall through to magnetometer */
      }

      try {
        const isAvailable = await Magnetometer.isAvailableAsync();
        if (cancelled) return;
        if (!isAvailable) {
          setAvailable(false);
          setError("There is no compass on this device. The dial shows north at the top.");
          return;
        }
        Magnetometer.setUpdateInterval(100);
        magSub = Magnetometer.addListener(({ x, y }) => {
          setUsesTrueNorth(false);
          setDisclosure(
            "Location permission is off. This dial uses magnetic north and may differ slightly from true north.",
          );
          setHeading(magnetometerToHeading(x, y));
        });
      } catch {
        if (!cancelled) {
          setAvailable(false);
          setError("Could not read compass sensors.");
        }
      }
    })();

    return () => {
      cancelled = true;
      magSub?.remove();
      headingSub?.remove();
    };
  }, [active]);

  return { heading, available, usesTrueNorth, error, disclosure };
}