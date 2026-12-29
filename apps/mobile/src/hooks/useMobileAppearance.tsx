import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

import type { Appearance } from "../theme/ThemeProvider";

const KEY = "deennotes.mobile.prefs.appearance.v1";

type Ctx = {
  appearance: Appearance;
  setAppearance: (next: Appearance) => void;
};

const AppearanceContext = createContext<Ctx | null>(null);

export function MobileAppearanceProvider({ children }: { children: ReactNode }) {
  const [appearance, setAppearanceState] = useState<Appearance>("light");

  useEffect(() => {
    let alive = true;
    void AsyncStorage.getItem(KEY).then((raw) => {
      if (!alive || !raw) return;
      if (raw === "dark" || raw === "auto" || raw === "light") setAppearanceState(raw);
    });
    return () => {
      alive = false;
    };
  }, []);

  const setAppearance = useCallback((next: Appearance) => {
    setAppearanceState(next);
    void AsyncStorage.setItem(KEY, next);
  }, []);

  return (
    <AppearanceContext.Provider value={{ appearance, setAppearance }}>
      {children}
    </AppearanceContext.Provider>
  );
}

export function useMobileAppearance(): Appearance {
  const ctx = useContext(AppearanceContext);
  if (!ctx) throw new Error("useMobileAppearance requires MobileAppearanceProvider");
  return ctx.appearance;
}

export function useMobileAppearanceControl(): Ctx {
  const ctx = useContext(AppearanceContext);
  if (!ctx) throw new Error("useMobileAppearanceControl requires MobileAppearanceProvider");
  return ctx;
}

export async function writeMobileAppearance(next: Appearance): Promise<void> {
  await AsyncStorage.setItem(KEY, next);
}