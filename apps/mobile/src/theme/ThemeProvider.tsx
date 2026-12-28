import { createContext, useContext, useMemo, type ReactNode } from "react";
import { useColorScheme, useWindowDimensions } from "react-native";
import { useReducedMotion } from "react-native-reanimated";
import { compactWidth, dark, facing, light, readingScale, recording, space, type Palette } from "./tokens";

export type Appearance = "light" | "dark" | "auto";
export type ReadingSize = keyof typeof readingScale;
export type Scene = "facing" | "recording";

type ThemeValue = {
  c: Palette;
  isDark: boolean;
  /** Reading text multiplier. */ k: number;
  gutter: number;
  compact: boolean;
  /** True when animation must be skipped. */ still: boolean;
};

const ThemeContext = createContext<ThemeValue | null>(null);
const scenes: Record<Scene, Palette> = { facing, recording };

type ProviderProps = {
  /** Saved choice. Keep "light" as the default until every screen has been moved to useTheme(). */
  appearance?: Appearance;
  readingSize?: ReadingSize;
  /** The app's own Reduce motion switch. The iPhone setting is always respected as well. */
  reduceMotion?: boolean;
  children: ReactNode;
};

export function ThemeProvider({ appearance = "light", readingSize = "normal", reduceMotion = false, children }: ProviderProps) {
  const system = useColorScheme();
  const { width } = useWindowDimensions();
  const systemStill = useReducedMotion();
  const isDark = appearance === "auto" ? system === "dark" : appearance === "dark";
  const compact = width <= compactWidth;
  const value = useMemo<ThemeValue>(() => ({
    c: isDark ? dark : light,
    isDark,
    k: readingScale[readingSize],
    gutter: compact ? space.gutterCompact : space.gutter,
    compact,
    still: systemStill || reduceMotion,
  }), [compact, isDark, readingSize, reduceMotion, systemStill]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

/** Recolours everything inside it, for the Qibla-aligned and recording screens. */
export function SceneTheme({ scene, children }: { scene: Scene | null; children: ReactNode }) {
  const parent = useTheme();
  const value = useMemo(() => (scene ? { ...parent, c: scenes[scene], isDark: true } : parent), [parent, scene]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeValue {
  const value = useContext(ThemeContext);
  if (!value) throw new Error("useTheme must be used inside ThemeProvider");
  return value;
}
