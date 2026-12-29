import { Text as RNText, type TextProps, type TextStyle } from "react-native";
import { useTheme } from "../theme/ThemeProvider";
import { font } from "../theme/tokens";

/** Every text style in the design. Line heights are absolute, as React Native requires. */
const styles = {
  wordmark: { fontFamily: font.displayMedium, fontSize: 45, lineHeight: 50, letterSpacing: -0.9 },
  title: { fontFamily: font.displayMedium, fontSize: 36, lineHeight: 40, letterSpacing: -0.43 },
  heading: { fontFamily: font.serifMedium, fontSize: 23, lineHeight: 28 },
  subheading: { fontFamily: font.serifMedium, fontSize: 20, lineHeight: 24 },
  bar: { fontFamily: font.serifMedium, fontSize: 19, lineHeight: 23 },
  prayerName: { fontFamily: font.serif, fontSize: 27, lineHeight: 33 },
  prayerTime: { fontFamily: font.display, fontSize: 42, lineHeight: 46, fontVariant: ["tabular-nums"] },
  archName: { fontFamily: font.displayMedium, fontSize: 34, lineHeight: 38 },
  archTime: { fontFamily: font.display, fontSize: 54, lineHeight: 58, fontVariant: ["tabular-nums"] },
  timer: { fontFamily: font.display, fontSize: 88, lineHeight: 92, letterSpacing: -2.6, fontVariant: ["tabular-nums"] },
  listTime: { fontFamily: font.serif, fontSize: 20, lineHeight: 24, fontVariant: ["tabular-nums"] },
  markerTime: { fontFamily: font.serif, fontSize: 18, lineHeight: 24, fontVariant: ["tabular-nums"] },
  lead: { fontFamily: font.serif, fontSize: 20, lineHeight: 29 },
  note: { fontFamily: font.serif, fontSize: 19, lineHeight: 27 },
  quoteOwn: { fontFamily: font.serifItalic, fontSize: 20, lineHeight: 29 },
  body: { fontSize: 16, lineHeight: 23 },
  rowTitle: { fontSize: 17, lineHeight: 24, fontWeight: "500" },
  rowSub: { fontSize: 14, lineHeight: 19 },
  secondary: { fontSize: 15, lineHeight: 22 },
  small: { fontSize: 13.5, lineHeight: 20 },
  action: { fontSize: 13, lineHeight: 17 },
  tab: { fontSize: 12, lineHeight: 15 },
} satisfies Record<string, TextStyle>;
export type TextVariant = keyof typeof styles;
export type Tone = "ink" | "muted" | "emerald" | "goldText" | "red" | "onFill";

type Props = TextProps & { variant?: TextVariant; tone?: Tone; center?: boolean };
const largeType: TextVariant[] = ["wordmark", "title", "prayerTime", "archName", "archTime", "timer"];

export function Text({ variant = "body", tone, center, style, ...rest }: Props) {
  const { c, compact } = useTheme();
  const base = styles[variant] as TextStyle;
  const fallbackTone: Tone = variant === "title" || variant === "archName" ? "emerald" : ["rowSub", "secondary", "small"].includes(variant) ? "muted" : "ink";
  const compactStyle: TextStyle | null = !compact ? null : variant === "title" ? { fontSize: 32, lineHeight: 36 } : variant === "timer" ? { fontSize: 76, lineHeight: 80 } : null;
  return (
    <RNText maxFontSizeMultiplier={largeType.includes(variant) ? 1.3 : 2}
      {...(variant === "title" ? { accessibilityRole: "header" as const } : null)}
      {...rest} style={[base, compactStyle, { color: c[tone ?? fallbackTone] }, center && { textAlign: "center" }, style]} />
  );
}

/** Verified Arabic text only. Pass the source text through unchanged. */
export function ArabicText({ size = 31, leading = 2.25, scaled = true, tone = "ink", center, style, ...rest }: TextProps & { size?: number; leading?: number; scaled?: boolean; tone?: Tone; center?: boolean }) {
  const { c, k } = useTheme();
  const fontSize = size * (scaled ? k : 1);
  return (
    <RNText accessibilityLanguage="ar" maxFontSizeMultiplier={1.6} {...rest}
      style={[{ fontFamily: font.arabic, fontSize, lineHeight: Math.round(fontSize * leading), writingDirection: "rtl", textAlign: center ? "center" : "right", color: c[tone] }, style]} />
  );
}

/** Translation in the serif, scaled with the reading size. */
export function TranslationText({ size = 19, center, style, ...rest }: TextProps & { size?: number; center?: boolean }) {
  const { c, k } = useTheme();
  const fontSize = size * k;
  return <RNText maxFontSizeMultiplier={1.6} {...rest} style={[{ fontFamily: font.serif, fontSize, lineHeight: Math.round(fontSize * 1.45), color: c.ink }, center && { textAlign: "center" }, style]} />;
}
