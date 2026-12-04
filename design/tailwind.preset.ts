// Rope Drop design tokens (version 4) as a Tailwind preset. Values match design/tokens.css.
import type { Config } from "tailwindcss";

const preset: Partial<Config> = {
  theme: {
    colors: {
      transparent: "transparent", current: "currentColor", white: "#FFFFFF",
      "paper": "#FFFDF8",
      "card": "#FFFFFF",
      "line": "#EEE7DA",
      "rail": "#DCCFB5",
      "ink": "#1F2433",
      "mute": "#626776",
      "cherry": "#C0303F",
      "gold": "#B98A2B",
      "gold-light": "#F1D58C",
      "ll": "#F6E7C1",
      "mk": "#2D4FA3",
      "epcot": "#5B3A92",
      "studios": "#A8382A",
      "ak": "#2F6B3C",
      "springs": "#0E6B70",
      "rest": "#7A5A0E",
    },
    fontFamily: {
      display: ["var(--font-dm-serif)", "Georgia", "serif"],
      sans: ["var(--font-figtree)", "system-ui", "sans-serif"],
    },
    fontSize: {
      caption: ["11px", { lineHeight: "14px", fontWeight: "600" }],
      detail: ["13px", { lineHeight: "18px" }],
      small: ["14px", { lineHeight: "20px" }],
      body: ["16px", { lineHeight: "24px" }],
      "day-name": ["18px", { lineHeight: "24px" }],
      figure: ["20px", { lineHeight: "24px" }],
      airport: ["30px", { lineHeight: "34px" }],
      credits: ["40px", { lineHeight: "40px" }],
      "next-days": ["40px", { lineHeight: "38px" }],
      title: ["42px", { lineHeight: "42px" }],
      countdown: ["128px", { lineHeight: "108px", letterSpacing: "-0.02em" }],
    },
    borderRadius: { none: "0px", thumb: "12px", card: "20px", full: "9999px" },
  },
};

export default preset;
