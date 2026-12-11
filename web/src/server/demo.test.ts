import { afterAll, afterEach, describe, expect, it, vi } from "vitest";
import { mkdirSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { eq, sql } from "drizzle-orm";
import { callerFor, db } from "../test/helpers";
import { parseEnv, resetEnv } from "./env";
import { authenticate } from "./services/auth";
import { DEMO_LOGINS, demoLogin, resetDemo } from "./services/demo";
import { organizations, users } from "./db/schema";

const BASE = { DATABASE_URL: "postgres://x/y_test", AUTH_SECRET: "a".repeat(40) };

afterEach(() => {
  vi.unstubAllEnvs();
  resetEnv();
});

// Basis data uji dipakai bersama semua berkas tes. Akun demo yang tertinggal membuat tes seed
// melewati pengisian data, jadi berkas ini mengosongkannya lagi setelah selesai.
afterAll(async () => {
  await db.transaction(async (tx) => {
    const { rows } = await tx.execute<{ tablename: string }>(
      sql`select tablename from pg_tables where schemaname = 'public'`,
    );
    await tx.execute(sql`ALTER TABLE audit_logs DISABLE TRIGGER audit_logs_no_truncate`);
    const list = rows.map((r) => `"public"."${r.tablename}"`).join(", ");
    await tx.execute(sql.raw(`TRUNCATE ${list} RESTART IDENTITY CASCADE`));
    await tx.execute(sql`ALTER TABLE audit_logs ENABLE TRIGGER audit_logs_no_truncate`);
  });
});

const demoOn = () => {
  vi.stubEnv("DEMO_MODE", "true");
  resetEnv();
};

describe("mode demo (T2d.14)", () => {
  it("masuk demo dan reset menolak bekerja bila DEMO_MODE mati", async () => {
    await expect(demoLogin(db, "owner")).rejects.toThrow(/tidak aktif/);
    await expect(resetDemo(db, "x".repeat(20))).rejects.toThrow(/tidak aktif/);
  });

  it("masuk demo hanya sebagai akun demo, dan peran lain tidak dikenal", async () => {
    demoOn();
    await resetDemo(db, "kata-sandi-acak-123");
    for (const role of Object.keys(DEMO_LOGINS) as (keyof typeof DEMO_LOGINS)[]) {
      const tokens = await demoLogin(db, role);
      const user = (await authenticate(db, tokens.accessToken))!;
      expect(user.email).toBe(DEMO_LOGINS[role]);
      expect(user.role).toBe(role);
    }
    await expect(demoLogin(db, "prospect" as "owner")).rejects.toThrow(/tidak dikenal/);
    // Akun demo dinonaktifkan: tidak bisa masuk.
    await db.update(users).set({ active: false }).where(eq(users.email, DEMO_LOGINS.owner));
    await expect(demoLogin(db, "owner")).rejects.toThrow(/belum ada/);
  }, 60_000);

  it("reset menghapus data pengguna dan unggahan lalu memulihkan data demo, tanpa cadangan", async () => {
    demoOn();
    await resetDemo(db, "kata-sandi-acak-123");
    const owner = callerFor((await authenticate(db, (await demoLogin(db, "owner")).accessToken))!);
    const roomsBefore = (await owner.rooms.list()).length;
    const propId = (await owner.properties.list())[0]!.id;
    await owner.rooms.create({
      propertyId: propId,
      number: "999",
      type: "Uji",
      priceMonthly: 1,
      facilities: [],
    });
    expect((await owner.rooms.list()).length).toBe(roomsBefore + 1);

    const dir = process.env.UPLOAD_DIR!;
    const orgDir = join(dir, "11111111-1111-4111-8111-111111111111");
    mkdirSync(orgDir, { recursive: true });
    writeFileSync(join(orgDir, "bukti.png"), "x");
    const keep = join(dir, "bukan-uuid");
    mkdirSync(keep, { recursive: true });

    const orgsBefore = (await db.select().from(organizations)).map((o) => o.id);
    await resetDemo(db, "kata-sandi-acak-456");

    expect(existsSync(orgDir)).toBe(false);
    expect(existsSync(keep)).toBe(true); // hanya folder uuid yang dihapus
    const orgs = await db.select().from(organizations);
    expect(orgs).toHaveLength(1); // seluruh basis data dikosongkan, termasuk organisasi uji lain
    expect(orgsBefore).not.toContain(orgs[0]!.id);
    const fresh = callerFor((await authenticate(db, (await demoLogin(db, "owner")).accessToken))!);
    expect((await fresh.rooms.list()).map((r) => r.number)).not.toContain("999");
    expect((await fresh.rooms.list()).length).toBe(roomsBefore);
    // Pelindung append-only log audit menyala lagi setelah reset.
    await expect(db.execute(sql`TRUNCATE audit_logs CASCADE`)).rejects.toMatchObject({
      cause: { message: expect.stringMatching(/append-only/) },
    });
    // Sesi lama ikut hilang karena tabel pengguna dikosongkan.
    expect(await authenticate(db, "token-lama-tidak-ada")).toBeNull();
  }, 120_000);

  it("tanggal data demo mengikuti hari ini dan tagihan bulan berjalan belum dibayar", async () => {
    demoOn();
    await resetDemo(db, "kata-sandi-acak-123", new Date("2027-03-15T05:00:00Z"));
    const t = callerFor((await authenticate(db, (await demoLogin(db, "tenant")).accessToken))!);
    const periods = (await t.invoices.list()).map((i) => [i.invoice.period, i.invoice.status]);
    expect(periods.sort()).toEqual([
      ["2027-01", "paid"],
      ["2027-02", "paid"],
      ["2027-03", "unpaid"],
    ]);
  }, 60_000);

  it("DEMO_MODE menolak start bersama integrasi nyata", () => {
    expect(() => parseEnv({ ...BASE, DEMO_MODE: "true" })).not.toThrow();
    expect(() =>
      parseEnv({ ...BASE, DEMO_MODE: "true", MIDTRANS_ENABLED: "true", MIDTRANS_SERVER_KEY: "k" }),
    ).toThrow(/Instalasi demo/);
    expect(() => parseEnv({ ...BASE, DEMO_MODE: "true", WHATSAPP_ENABLED: "true" })).toThrow(
      /Instalasi demo/,
    );
    expect(parseEnv(BASE).DEMO_MODE).toBe(false);
  });
});
