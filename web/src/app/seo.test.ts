import { describe, expect, it } from "vitest";
import robots from "./robots";
import sitemap from "./sitemap";
import manifest from "./manifest";
import { FAQ, SITE, structuredData, toJsonLd } from "@/lib/site";

describe("SEO (T2d.12)", () => {
  it("robots menutup API dan halaman di balik masuk, serta menunjuk sitemap", () => {
    const r = robots();
    const rules = Array.isArray(r.rules) ? r.rules[0]! : r.rules;
    expect(rules.allow).toBe("/");
    expect(rules.disallow).toEqual(expect.arrayContaining(["/api/", "/dashboard", "/audit"]));
    expect(r.sitemap).toBe(`${SITE.url}/sitemap.xml`);
  });

  it("sitemap hanya memuat halaman publik dengan alamat https penuh", () => {
    expect(sitemap().map((u) => u.url)).toEqual([`${SITE.url}/`, `${SITE.url}/register`]);
    expect(SITE.url).toMatch(/^https:\/\/[^/]+$/);
  });

  it("panjang judul dan deskripsi sesuai hasil pencarian", () => {
    expect(SITE.title.length).toBeLessThanOrEqual(60);
    expect(SITE.description.length).toBeGreaterThanOrEqual(110);
    expect(SITE.description.length).toBeLessThanOrEqual(160);
  });

  it("data terstruktur memuat tanya-jawab yang sama dengan halaman, tanpa angka karangan", () => {
    const data = structuredData();
    const faq = data["@graph"].find((n) => n["@type"] === "FAQPage") as {
      mainEntity: { name: string }[];
    };
    expect(faq.mainEntity.map((q) => q.name)).toEqual(FAQ.map((f) => f.q));
    expect(JSON.stringify(data)).not.toMatch(/aggregateRating|review|price/i);
  });

  it("JSON-LD tidak bisa menutup tag script", () => {
    expect(toJsonLd({ a: "</script><b>" })).not.toContain("<");
  });

  it("manifest memakai nama dan warna situs", () => {
    expect(manifest()).toMatchObject({ name: SITE.name, theme_color: SITE.themeColor });
  });
});
