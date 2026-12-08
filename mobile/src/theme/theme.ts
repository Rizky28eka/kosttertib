export type Palette = {
  bg: string;
  card: string;
  text: string;
  muted: string;
  line: string;
  brand: string;
  brandText: string;
  danger: string;
  warn: string;
  accent: string;
  onAccent: string;
  accentText: string;
  authBg: string;
  authMuted: string;
};
export type ThemeMode = "system" | "light" | "dark";

// Sama dengan web: hijau hutan, krem, dan oranye. Teks di atas oranye selalu gelap.
export const palettes: Record<"light" | "dark", Palette> = {
  light: {
    bg: "#f5f2e8",
    card: "#fffdf7",
    text: "#17201a",
    muted: "#505c52",
    line: "#e1e0d0",
    brand: "#14251b",
    brandText: "#fdfaf0",
    danger: "#9b1c1c",
    warn: "#92400e",
    accent: "#f08a3c",
    onAccent: "#1c150e",
    accentText: "#a24c0c",
    authBg: "#f5f2e8",
    authMuted: "#505c52",
  },
  dark: {
    bg: "#101a14",
    card: "#1a281f",
    text: "#f5f2e8",
    muted: "#bcc6bb",
    line: "#2f4235",
    brand: "#e7ecdc",
    brandText: "#14251b",
    danger: "#f8908a",
    warn: "#fbbf24",
    accent: "#f08a3c",
    onAccent: "#1c150e",
    accentText: "#ffb277",
    authBg: "#101a14",
    authMuted: "#bcc6bb",
  },
};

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
