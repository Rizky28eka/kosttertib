export type ThemeMode = "system" | "light" | "dark";

export const palettes = {
  light: {
    bg: "#f7f6f2",
    card: "#ffffff",
    text: "#1d1d1b",
    muted: "#6b6a63",
    line: "#e2dfd5",
    brand: "#14532d",
    brandText: "#ffffff",
    danger: "#9b1c1c",
    warn: "#92400e",
  },
  dark: {
    bg: "#151512",
    card: "#1f1f1b",
    text: "#f1efe8",
    muted: "#a3a197",
    line: "#34332d",
    brand: "#4ade80",
    brandText: "#052e16",
    danger: "#f87171",
    warn: "#fbbf24",
  },
};
export type Palette = typeof palettes.light;

export function resolveTheme(
  mode: ThemeMode,
  system: "light" | "dark" | null | undefined,
): "light" | "dark" {
  if (mode === "system") return system === "dark" ? "dark" : "light";
  return mode;
}

export function isThemeMode(v: unknown): v is ThemeMode {
  return v === "system" || v === "light" || v === "dark";
}
