import AsyncStorage from "@react-native-async-storage/async-storage";
import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import { useColorScheme } from "react-native";
import { isThemeMode, palettes, resolveTheme, type Palette, type ThemeMode } from "./theme";

const KEY = "kosttertib.theme";
type Ctx = {
  mode: ThemeMode;
  setMode: (m: ThemeMode) => void;
  colors: Palette;
  scheme: "light" | "dark";
};
const ThemeCtx = createContext<Ctx | null>(null);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const system = useColorScheme();
  const [mode, setModeState] = useState<ThemeMode>("system");

  useEffect(() => {
    AsyncStorage.getItem(KEY).then((v) => {
      if (isThemeMode(v)) setModeState(v);
    });
  }, []);

  const value = useMemo<Ctx>(() => {
    const scheme = resolveTheme(mode, system);
    return {
      mode,
      scheme,
      colors: palettes[scheme],
      setMode: (m) => {
        setModeState(m);
        AsyncStorage.setItem(KEY, m).catch(() => undefined);
      },
    };
  }, [mode, system]);

  return <ThemeCtx.Provider value={value}>{children}</ThemeCtx.Provider>;
}

export function useTheme(): Ctx {
  const c = useContext(ThemeCtx);
  if (!c) throw new Error("useTheme di luar ThemeProvider");
  return c;
}
