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

export const palettes: Record<"light" | "dark", Palette> = {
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
    // Identitas KostTertib (docs/autentikasi-mobile.md). Teks putih di atas #0CA678 hanya 3,12:1,
    // jadi isi tombol memakai teks gelap (5,74:1); teks aksen di latar terang memakai #087F5B (4,77:1).
    accent: "#0CA678",
    onAccent: "#0B1A16",
    accentText: "#087F5B",
    authBg: "#F4FBF8",
    authMuted: "#5B6F67",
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
    accent: "#0CA678",
    onAccent: "#0B1A16",
    accentText: "#0CA678",
    authBg: "#0B1A16",
    authMuted: "#A3B8B0",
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
