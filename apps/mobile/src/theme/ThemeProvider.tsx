import { createContext, useContext, useMemo, type ReactNode } from "react";
import { useColorScheme, useWindowDimensions } from "react-native";
import { useReducedMotion } from "react-native-reanimated";
import { columnFor } from "./column";
import { dark, facing, light, plusMihrab, readingScale, recording, type Palette } from "./tokens";

export type Appearance = "light" | "dark" | "auto";
export type ReadingSize = keyof typeof readingScale;
export type Scene = "facing" | "recording" | "plusMihrab" | "plusJournal";

type ThemeValue = {
  c: Palette;
  isDark: boolean;
  /** Reading text multiplier. */ k: number;
  /** Page margin. Grows on iPad so the content stays a centred column. */ gutter: number;
  /** Margin inside a row, sheet or card that already sits in the column. */ rowGutter: number;
  /** Room for more than one phone-width column, so an iPad. */ wide: boolean;
  compact: boolean;
  /** True when animation must be skipped. */ still: boolean;
  /** Inside a scene, the ordinary theme around it. Sheets use it, since they rise above the scene. */ page?: ThemeValue;
};

const ThemeContext = createContext<ThemeValue | null>(null);
const scenes: Record<Scene, Palette> = { facing, recording, plusMihrab, plusJournal: light };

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
  const value = useMemo<ThemeValue>(() => ({
    c: isDark ? dark : light,
    isDark,
    k: readingScale[readingSize],
    ...columnFor(width),
    still: systemStill || reduceMotion,
  }), [isDark, readingSize, reduceMotion, systemStill, width]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

/** Recolours everything inside it, for the Qibla-aligned and recording screens. */
export function SceneTheme({ scene, children }: { scene: Scene | null; children: ReactNode }) {
  const parent = useTheme();
  const value = useMemo(() => (scene ? { ...parent, c: scenes[scene], isDark: scene !== "plusJournal", page: parent.page ?? parent } : parent), [parent, scene]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

/** For a page that is narrower than the window, such as Settings in its iPad sheet. */
export function WidthTheme({ width, children }: { width: number | null; children: ReactNode }) {
  const parent = useTheme();
  const value = useMemo(() => (width ? { ...parent, ...columnFor(width) } : parent), [parent, width]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

/** Puts sheets back on the ordinary page colours when they open over a scene. */
export function PageTheme({ children }: { children: ReactNode }) {
  const here = useTheme();
  return <ThemeContext.Provider value={here.page ?? here}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeValue {
  const value = useContext(ThemeContext);
  if (!value) throw new Error("useTheme must be used inside ThemeProvider");
  return value;
}
