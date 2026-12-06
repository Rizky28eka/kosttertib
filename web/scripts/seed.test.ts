import { execFileSync } from "node:child_process";
import { describe, expect, it } from "vitest";
import { callerFor, db } from "../src/test/helpers";
import { authenticate } from "../src/server/services/auth";

const PEOPLE = ["pemilik", "pengelola", "teknisi", "penghuni1", "penghuni2", "calon"] as const;

describe("data demo fiktif (T0.5)", () => {
  it("seed membuat data; setiap peran bisa masuk dan melihat data yang sesuai", async () => {
    execFileSync("npx", ["tsx", "scripts/seed.ts"], {
      env: { ...process.env, SEED_PASSWORD: "demo-uji-123" },
      stdio: "pipe",
    });
    const as: Record<string, ReturnType<typeof callerFor>> = {};
    for (const p of PEOPLE) {
      const { tokens } = await callerFor(null).auth.login({
        email: `${p}@demo.kosttertib.test`,
        password: "demo-uji-123",
      });
      const user = (await authenticate(db, tokens.accessToken))!;
      as[p] = callerFor(user, tokens.accessToken);
    }
    expect((await as.pemilik!.rooms.list()).length).toBe(5);
    expect((await as.pemilik!.audit.list()).length).toBeGreaterThan(5);
    expect((await as.pengelola!.invoices.list()).length).toBe(9);
    // Penghuni 1 hanya tagihan miliknya (3 bulan); penghuni 2 juga hanya miliknya.
    expect((await as.penghuni1!.invoices.list()).length).toBe(3);
    expect((await as.penghuni2!.invoices.list()).length).toBe(3);
    expect((await as.penghuni1!.tickets.list()).map((t) => t.title)).toEqual([
      "Keran kamar mandi bocor",
    ]);
    expect((await as.teknisi!.tickets.list()).map((t) => t.title)).toEqual(["AC tidak dingin"]);
    expect((await as.calon!.rooms.list()).map((r) => r.number)).toEqual(["102"]);
    // Seed kedua kali tidak menggandakan data.
    execFileSync("npx", ["tsx", "scripts/seed.ts"], { stdio: "pipe" });
    expect((await as.pemilik!.rooms.list()).length).toBe(5);
  }, 120_000);
});
