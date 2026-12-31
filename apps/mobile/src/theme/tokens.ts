/**
 * DeenNotes design tokens, "Mihrab Bookmark" system.
 * Values are identical to tokens/tokens.json and to the approved prototype (prototype/source/app.css).
 */
export type Palette = {
  /** Page background. */ bg: string;
  /** Recessed fields, segmented track, skeletons. */ bg2: string;
  /** Bottom sheets. */ sheet: string;
  /** Main text. */ ink: string;
  /** Secondary text. */ muted: string;
  /** Hairlines, off switches, grabber. */ line: string;
  /** Filled controls. */ fill: string;
  /** Emerald used for text and icons. */ emerald: string;
  /** Text and icons on `fill`. */ onFill: string;
  /** Decoration only: rules, arch, ribbon. Never text on a light ground. */ gold: string;
  /** Gold that is safe for text and for icons that carry meaning. */ goldText: string;
  /** Selected and quiet surfaces. */ mint: string;
  /** Destructive text and errors. */ red: string;
  /** Error banner ground (red at 11%). */ redSoft: string;
  /** Right page of the mark inside the app. */ markShade: string;
};

export const light: Palette = {
  bg: "#FBF7EC", bg2: "#F2EAD6", sheet: "#FFFCF4", ink: "#14261F", muted: "#5B6259", line: "#E3D9C1",
  fill: "#0B4634", emerald: "#0B4634", onFill: "#F8F2E4", gold: "#C9A45C", goldText: "#77591A",
  mint: "#E3EDDF", red: "#9B2F22", redSoft: "rgba(155,47,34,0.11)", markShade: "#406D5C",
};

export const dark: Palette = {
  bg: "#0D1814", bg2: "#13221C", sheet: "#15251E", ink: "#EFE8D6", muted: "#A9AE9F", line: "#263930",
  fill: "#1D6B51", emerald: "#8CC7AE", onFill: "#F8F2E4", gold: "#C9A45C", goldText: "#D6B570",
  mint: "#1A3329", red: "#F0998B", redSoft: "rgba(240,153,139,0.11)", markShade: "#70A08C",
};

/** Qibla screen while the phone faces the Qibla. Same in light and dark. */
export const facing: Palette = {
  ...light, bg: "#0B4634", bg2: "#125642", ink: "#F8F2E4", muted: "#C9D6C7", line: "#2B6350",
  fill: "#C9A45C", onFill: "#0B4634", emerald: "#F8F2E4", goldText: "#D6B570", markShade: "#DCCFAF", red: "#FFB4A8",
};

/** Khutbah recording screen. Same in light and dark. */
export const recording: Palette = {
  ...light, bg: "#082F23", bg2: "#0E3E2F", ink: "#F8F2E4", muted: "#B6C7B9", line: "#1D5040",
  emerald: "#F8F2E4", goldText: "#D6B570", mint: "#14503C", markShade: "#DCCFAF", red: "#F0998B",
};

/** Plus screen on emerald, for one side of the design test. Same in light and dark. */
export const plusMihrab: Palette = { ...facing, mint: "#14503C" };

/** Fixed colours that do not change with appearance. */
export const fixed = {
  launchBg: "#0B4634", launchInk: "#F8F2E4", launchShade: "#DCCFAF", launchGold: "#D6B570",
  cardBg: "#0B4634", cardInk: "#F8F2E4", cardMuted: "#D9CDB0",
  destructive: "#9B2F22", onDestructive: "#FFFFFF",
  toastBg: "#14261F", toastInk: "#F8F2E4", toastAction: "#E6C988",
  scrim: "rgba(6,18,13,0.46)", kaaba: "#14201B",
} as const;

export const space = { hair: 2, xs: 4, sm: 8, md: 12, lg: 16, xl: 20, gutter: 24, gutterCompact: 18, section: 30 } as const;
/** Widest a page's content gets. Beyond it, an iPad adds margin on both sides instead of stretching. */
export const columnWidth = 680;
/** Screens at or below this width use the compact gutter, title and timer. */
export const compactWidth = 380;

export const radius = {
  segmentInner: 11, row: 14, field: 14, segment: 14, banner: 16, input: 18, toast: 18,
  plan: 20, card: 26, sheet: 30, pill: 999,
} as const;

export const size = {
  touch: 44, row: 58, field: 48, button: 54, textButton: 46, tab: 50, tabNew: 54, prayerRow: 54,
  segment: 42, play: 48, playLarge: 68, stop: 78, switchW: 51, switchH: 31, grabberW: 38, grabberH: 5,
  ribbonTickW: 28, ribbonTickH: 36, inputMin: 130, swipeAction: 92, compassMax: 330, icon: 24,
} as const;

/** Names to pass to useFonts() and to fontFamily. */
export const font = {
  display: "NewsreaderDisplay-Regular", displayMedium: "NewsreaderDisplay-Medium",
  serif: "NewsreaderText-Regular", serifMedium: "NewsreaderText-Medium", serifItalic: "NewsreaderText-Italic",
  arabic: "AmiriQuran",
  /** undefined = the platform's own font: San Francisco on iPhone, Roboto on Android. */ sans: undefined,
} as const;

/** The Text size control in the reader. Multiplies ayah, translation and transliteration only. */
export const readingScale = { small: 0.88, normal: 1, large: 1.2, largest: 1.45 } as const;

export const ease = [0.32, 0.72, 0, 1] as const;
export const duration = {
  press: 150, tab: 180, barFade: 200, switch: 250, bar: 300, scrim: 300, toast: 300, selection: 300,
  sceneColour: 400, push: 420, sheet: 450, ribbon: 600, kept: 750, launchArch: 800, launchRibbon: 900,
  launchRibbonDelay: 250, skeletonHalf: 1200, skeletonMinimum: 320, toastStay: 2600, toastStayUndo: 6000,
} as const;
export const press = { button: 0.98, create: 0.94 } as const;

/** The design is almost flat. These are the only two shadows in the app. */
export const shadow = {
  pushedView: { shadowColor: "#000", shadowOffset: { width: -10, height: 0 }, shadowOpacity: 0.08, shadowRadius: 15, elevation: 0 },
  switchKnob: { shadowColor: "#000", shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.25, shadowRadius: 2, elevation: 2 },
} as const;
