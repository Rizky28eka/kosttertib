import { describe, expect, it } from "vitest";
import { isThemeMode, palettes, resolveTheme } from "./theme";

describe("tema (T3.1)", () => {
  it("mengikuti perangkat, atau dipaksa terang/gelap", () => {
    expect(resolveTheme("system", "dark")).toBe("dark");
    expect(resolveTheme("system", null)).toBe("light");
    expect(resolveTheme("light", "dark")).toBe("light");
    expect(resolveTheme("dark", "light")).toBe("dark");
  });
  it("hanya nilai tema yang sah dipulihkan dari penyimpanan", () => {
    expect(isThemeMode("dark")).toBe(true);
    expect(isThemeMode("ungu")).toBe(false);
    expect(isThemeMode(null)).toBe(false);
  });
  it("kedua palet punya kunci yang sama", () => {
    expect(Object.keys(palettes.dark)).toEqual(Object.keys(palettes.light));
  });
});
