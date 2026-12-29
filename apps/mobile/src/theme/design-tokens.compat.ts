import { Platform, type ViewStyle } from "react-native";
import { duration, light, radius, size } from "./tokens";

/**
 * PROPOSED replacement for apps/mobile/src/theme/design-tokens.ts, for the first step of the work.
 * It keeps every export name and shape the app uses today, so all existing screens pick up the new
 * light palette without edits. It is light only: dark mode needs useTheme() screen by screen.
 */
export const colors = {
  stone: light.bg,
  emerald: light.emerald,
  stoneMuted: light.muted,
  mint: light.mint,
  /** Was #B8860B (2.96:1 on ivory). The app uses this for text, so it maps to the text-safe gold. */
  bronze: light.goldText,
  ink: light.ink,
  muted: light.muted,
  border: light.line,
  cardBg: light.sheet,
} as const;
export const ribbon = { background: light.mint, border: light.line, text: light.emerald } as const;

export const radii = { sm: radius.row, md: radius.banner, lg: radius.plan, pill: radius.pill } as const;
export const spacing = { xs: 6, sm: 12, md: 16, lg: 20, xl: 24, xxl: 32 } as const;
export const fontSizes = { xs: 12, sm: 14, md: 15, lg: 17, xl: 23, xxl: 32 } as const;
export const minTouchTarget = size.touch;
export const iconSizes = { sm: 18, md: 22, lg: 28 } as const;
/** The new design separates with hairlines, not elevation. */
export const shadowCard: ViewStyle = Platform.select<ViewStyle>({ default: {} }) ?? {};
export const motion = {
  durationFast: duration.tab,
  durationNormal: duration.bar,
  spring: { damping: 18, stiffness: 220, mass: 0.8 } as const,
} as const;
