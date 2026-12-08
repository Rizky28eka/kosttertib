import { describe, expect, it } from "vitest";
import { contrastRatio } from "./contrast";
import { palettes } from "./theme";

describe("kontras identitas KostTertib (T3.1b)", () => {
  it("teks putih di atas aksen oranye kurang dari 4,5:1, maka isi tombol memakai teks gelap", () => {
    expect(contrastRatio("#ffffff", palettes.light.accent)).toBeLessThan(4.5);
    for (const p of [palettes.light, palettes.dark]) {
      expect(contrastRatio(p.onAccent, p.accent)).toBeGreaterThanOrEqual(4.5);
    }
  });
  it.each(["light", "dark"] as const)("teks pada latar masuk (%s) minimal 4,5:1", (m) => {
    const p = palettes[m];
    for (const fg of [p.text, p.authMuted, p.accentText, p.danger, p.warn]) {
      expect(contrastRatio(fg, p.authBg)).toBeGreaterThanOrEqual(4.5);
    }
    expect(contrastRatio(p.text, p.card)).toBeGreaterThanOrEqual(4.5);
  });
});
