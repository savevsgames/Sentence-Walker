import type { Goal } from "../types/session";

export const GOALS: Goal[] = [
  {
    id: "sunrise",
    label: "a beautiful sunrise",
    resonantCategories: [
      "reflective surfaces",
      "living things awakening",
      "elevated vantage points",
      "morning rituals",
      "dew and moisture",
    ],
    thematicKeywords: [
      "warmth",
      "gold",
      "amber",
      "rose",
      "opening",
      "breath",
      "stillness",
      "horizon",
      "first",
      "gentle",
    ],
  },
  {
    id: "city-neon",
    label: "a city in neon",
    resonantCategories: [
      "glass and chrome",
      "moving vehicles",
      "illuminated signs",
      "rain-slicked surfaces",
      "silhouettes",
    ],
    thematicKeywords: [
      "pulse",
      "electric",
      "hum",
      "reflection",
      "sharp",
      "vivid",
      "blur",
      "crowd",
      "vertical",
      "glow",
    ],
  },
  {
    id: "quiet-forest",
    label: "a quiet forest",
    resonantCategories: [
      "ancient trees",
      "small creatures",
      "filtered light",
      "moss and ferns",
      "streams",
    ],
    thematicKeywords: [
      "hush",
      "green",
      "dappled",
      "soft",
      "deep",
      "root",
      "canopy",
      "whisper",
      "cool",
      "path",
    ],
  },
  {
    id: "storm-sea",
    label: "a storm at sea",
    resonantCategories: [
      "vessels and wreckage",
      "sea creatures",
      "navigation instruments",
      "rope and sail",
      "coastal landmarks",
    ],
    thematicKeywords: [
      "salt",
      "surge",
      "dark",
      "crash",
      "vast",
      "iron",
      "howl",
      "depth",
      "foam",
      "thunder",
    ],
  },
  {
    id: "desert-mirage",
    label: "a desert mirage",
    resonantCategories: [
      "ancient ruins",
      "hardy plants",
      "bones and fossils",
      "shimmering air",
      "night sky",
    ],
    thematicKeywords: [
      "heat",
      "shimmer",
      "sand",
      "distant",
      "dry",
      "silence",
      "ochre",
      "endless",
      "thirst",
      "star",
    ],
  },
];

// Visual theme configuration for each goal
export type VisualTheme = {
  baseHue: number;
  progressHueShift: number;
  fogColor: string;
  particleColors: string[];
  glowColor: string;
  ambientColor: string;
};

export const VISUAL_THEMES: Record<string, VisualTheme> = {
  sunrise: {
    baseHue: 240, // starts blue/night
    progressHueShift: -200, // shifts toward warm oranges
    fogColor: "rgba(100, 100, 140, 0.3)",
    particleColors: ["#ffd700", "#ff6b6b", "#ffffff"],
    glowColor: "#ffaa00",
    ambientColor: "#1a1a2e",
  },
  "city-neon": {
    baseHue: 280, // purple base
    progressHueShift: -60, // shifts toward magentas and pinks
    fogColor: "rgba(60, 20, 80, 0.4)",
    particleColors: ["#ff00ff", "#00ffff", "#ff6600"],
    glowColor: "#ff00aa",
    ambientColor: "#0d0d1a",
  },
  "quiet-forest": {
    baseHue: 120, // green base
    progressHueShift: 30, // subtle shift toward yellow-greens
    fogColor: "rgba(40, 80, 40, 0.35)",
    particleColors: ["#90ee90", "#ffffff", "#ffd700"],
    glowColor: "#7cfc00",
    ambientColor: "#0a1a0a",
  },
  "storm-sea": {
    baseHue: 200, // blue-gray base
    progressHueShift: -40, // shifts toward darker blues
    fogColor: "rgba(60, 80, 100, 0.5)",
    particleColors: ["#87ceeb", "#ffffff", "#4a6fa5"],
    glowColor: "#4169e1",
    ambientColor: "#0a0f1a",
  },
  "desert-mirage": {
    baseHue: 30, // orange/tan base
    progressHueShift: 20, // shifts toward golds
    fogColor: "rgba(180, 140, 80, 0.25)",
    particleColors: ["#ffd700", "#ff8c00", "#ffffff"],
    glowColor: "#ff6347",
    ambientColor: "#1a140a",
  },
};

export function getVisualTheme(goalId: string): VisualTheme {
  return (
    VISUAL_THEMES[goalId] || {
      baseHue: 200,
      progressHueShift: 0,
      fogColor: "rgba(100, 100, 100, 0.3)",
      particleColors: ["#ffffff"],
      glowColor: "#ffffff",
      ambientColor: "#1a1a1a",
    }
  );
}
