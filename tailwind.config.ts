import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/features/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/lib/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      keyframes: {
        quranSheetUp: {
          from: {
            opacity: "0.92",
            transform: "translateY(18px)",
          },
          to: { opacity: "1", transform: "translateY(0)" },
        },
        quranSoftIn: {
          from: { opacity: "0", transform: "translateY(6px)" },
          to: { opacity: "1", transform: "translateY(0)" },
        },
        dsShimmer: {
          "0%": { backgroundPosition: "200% 0" },
          "100%": { backgroundPosition: "-200% 0" },
        },
        quranGlow: {
          "0%, 100%": { opacity: "0.45", transform: "scale(1)" },
          "50%": { opacity: "0.72", transform: "scale(1.04)" },
        },
      },
      animation: {
        "quran-sheet-up": "quranSheetUp 0.42s cubic-bezier(0.22, 1, 0.36, 1) both",
        "quran-soft-in": "quranSoftIn 0.45s ease-out both",
        "ds-shimmer": "dsShimmer 1.85s ease-in-out infinite",
        "quran-glow": "quranGlow 8s ease-in-out infinite",
      },
      /**
       * Same values as the iPhone app: apps/mobile/src/theme/tokens.ts (`light`).
       * Change them there first, then here.
       */
      colors: {
        background: "#FBF7EC",
        /** Search fields, segmented tracks, recessed panels */
        recessed: "#F2EAD6",
        surface: "#FFFCF4",
        ink: "#14261F",
        muted: "#5B6259",
        line: "#E3D9C1",
        /** Decoration only; it is too light for text */
        gold: "#C9A45C",
        goldText: "#77591A",
        onAccent: "#F8F2E4",
        stoneMuted: "#5B6259",
        mint: "#E3EDDF",
        stoneWarm: "#FBF7EC",
        danger: "#9B2F22",
        accent: {
          DEFAULT: "#0B4634",
          soft: "#E3EDDF",
          hover: "#125642",
        },
        /** Older pages use these Tailwind names; they resolve to the app palette. */
        emerald: {
          50: "#F0F4EA",
          100: "#E3EDDF",
          200: "#C9D6C7",
          300: "#8CC7AE",
          400: "#70A08C",
          500: "#406D5C",
          600: "#0B4634",
          700: "#125642",
          800: "#0B4634",
          900: "#125642",
          950: "#0B4634",
        },
        amber: {
          50: "#FAF3E0",
          100: "#F2EAD6",
          200: "#E3D9C1",
          300: "#D6B570",
          400: "#C9A45C",
          500: "#C9A45C",
          600: "#77591A",
          700: "#77591A",
          800: "#77591A",
          900: "#77591A",
          950: "#5E4512",
        },
      },
      fontFamily: {
        /** The app uses the phone's own font; Inter covers other devices. */
        sans: [
          "-apple-system",
          "BlinkMacSystemFont",
          "var(--font-inter)",
          "system-ui",
          "sans-serif",
        ],
        display: ["var(--font-newsreader)", "Georgia", "serif"],
        arabic: ["var(--font-amiri-quran)", "serif"],
      },
      transitionDuration: {
        "ds-fast": "140ms",
        ds: "240ms",
        "ds-slow": "380ms",
      },
      transitionTimingFunction: {
        "ds-out": "cubic-bezier(0.22, 1, 0.36, 1)",
      },
      backgroundImage: {
        "hero-mesh":
          "radial-gradient(ellipse 110% 80% at 20% -10%, rgba(11,70,52,0.08), transparent 45%), radial-gradient(ellipse 90% 60% at 100% 0%, rgba(227,237,223,0.55), transparent 50%)",
        "card-veil":
          "linear-gradient(135deg, rgba(255,252,244,0.98) 0%, rgba(227,237,223,0.35) 100%)",
      },
      /** The app separates with hairlines. Only things that float keep a shadow. */
      boxShadow: {
        sm: "none",
        card: "none",
        "elev-1": "none",
        "elev-2": "none",
        "elev-3": "0 16px 40px rgba(20,38,31,0.10)",
        "elev-fab": "0 4px 14px rgba(20,38,31,0.18)",
      },
    },
  },
  plugins: [],
};

export default config;
