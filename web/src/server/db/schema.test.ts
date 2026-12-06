import { describe, expect, it } from "vitest";
import { sql } from "drizzle-orm";
import { Pool } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { resolve } from "node:path";
import { db, makeWorld, uid } from "../../test/helpers";
import { auditLogs, contracts, invoices, rooms, organizations } from "./schema";
import { dropAll } from "./reset";

async function rejects(p: Promise<unknown>, constraint: string) {
  try {
    await p;
  } catch (e) {
    const err = e as {
      cause?: { constraint?: string; code?: string };
      constraint?: string;
      message?: string;
    };
    const c = err.cause?.constraint ?? err.constraint ?? "";
    const m = `${err.message} ${err.cause ? JSON.stringify(err.cause) : ""}`;
    expect(c + m).toContain(constraint);
    return;
  }
  throw new Error(`Seharusnya ditolak oleh batasan ${constraint}`);
}

describe("batasan basis data (T1.1)", () => {
  it("nomor kamar unik per properti", async () => {
    const w = await makeWorld();
    await rejects(
      db
        .insert(rooms)
        .values({ orgId: w.orgId, propertyId: w.property.id, number: "101", priceMonthly: 1 }),
      "rooms_property_number_uq",
    );
  });
  it("harga kamar tidak boleh negatif", async () => {
    const w = await makeWorld();
    await rejects(
      db
        .insert(rooms)
        .values({ orgId: w.orgId, propertyId: w.property.id, number: "X1", priceMonthly: -5 }),
      "rooms_price_nonneg",
    );
  });
  it("satu kamar hanya satu kontrak aktif", async () => {
    const w = await makeWorld();
    await rejects(
      db.insert(contracts).values({
        orgId: w.orgId,
        roomId: w.room1.id,
        tenantId: w.tenant2.id,
        startDate: "2027-01-01",
        endDate: "2027-12-31",
        rent: 1,
      }),
      "contracts_one_active_room",
    );
  });
  it("tanggal akhir kontrak harus setelah tanggal mulai; hari jatuh tempo 1-28", async () => {
    const w = await makeWorld();
    await rejects(
      db.insert(contracts).values({
        orgId: w.orgId,
        roomId: w.room3.id,
        tenantId: w.tenant.id,
        status: "ended",
        startDate: "2027-02-01",
        endDate: "2027-01-01",
        rent: 1,
      }),
      "contracts_dates",
    );
    await rejects(
      db.insert(contracts).values({
        orgId: w.orgId,
        roomId: w.room3.id,
        tenantId: w.tenant.id,
        status: "ended",
        startDate: "2027-01-01",
        endDate: "2027-02-01",
        dueDay: 31,
        rent: 1,
      }),
      "contracts_due_day",
    );
  });
  it("tagihan unik per kontrak per periode, total harus sama dengan jumlah komponen", async () => {
    const w = await makeWorld();
    const base = {
      orgId: w.orgId,
      contractId: w.contract.id,
      dueDate: "2026-03-05",
      rent: 10,
      total: 10,
    };
    await db.insert(invoices).values({ ...base, period: "2026-03" });
    await rejects(
      db.insert(invoices).values({ ...base, period: "2026-03" }),
      "invoices_contract_period_uq",
    );
    await rejects(
      db.insert(invoices).values({ ...base, period: "2026-04", total: 99 }),
      "invoices_total",
    );
    await rejects(
      db.insert(invoices).values({ ...base, period: "2026-13" }),
      "invoices_period_fmt",
    );
  });
  it("kunci asing menolak organisasi yang tidak ada", async () => {
    await rejects(
      db.insert(rooms).values({
        orgId: "00000000-0000-0000-0000-000000000000",
        propertyId: "00000000-0000-0000-0000-000000000000",
        number: "1",
        priceMonthly: 1,
      }),
      "23503",
    );
  });
});

describe("log audit append-only (T1.4)", () => {
  it("UPDATE, DELETE, dan TRUNCATE ditolak basis data", async () => {
    const [org] = await db
      .insert(organizations)
      .values({ name: "Audit", slug: `a-${uid()}` })
      .returning();
    const [row] = await db
      .insert(auditLogs)
      .values({ orgId: org!.id, action: "x", entity: "e", entityId: "1" })
      .returning();
    await rejects(
      db
        .update(auditLogs)
        .set({ action: "diubah" })
        .where(sql`id = ${row!.id}`),
      "42501",
    );
    await rejects(db.delete(auditLogs).where(sql`id = ${row!.id}`), "42501");
    await rejects(db.execute(sql`truncate audit_logs`), "42501");
  });
});

describe("migrasi naik dan turun (T1.1)", () => {
  it("naik, turun penuh, lalu naik lagi pada basis data kosong", async () => {
    const base = new URL(process.env.DATABASE_URL!);
    const withDb = (name: string) => {
      const u = new URL(base);
      u.pathname = `/${name}`;
      return u.toString();
    };
    const url = withDb("kosttertib_migrate_check");
    const admin = new Pool({ connectionString: withDb("postgres") });
    await admin.query("drop database if exists kosttertib_migrate_check");
    await admin.query("create database kosttertib_migrate_check");
    const pool = new Pool({ connectionString: url });
    const tables = async () =>
      (
        await pool.query(
          "select count(*)::int n from information_schema.tables where table_schema='public'",
        )
      ).rows[0].n as number;
    try {
      const folder = resolve(process.cwd(), "drizzle");
      await migrate(drizzle(pool), { migrationsFolder: folder });
      expect(await tables()).toBeGreaterThanOrEqual(15);
      await dropAll(pool);
      expect(await tables()).toBe(0);
      await migrate(drizzle(pool), { migrationsFolder: folder });
      expect(await tables()).toBeGreaterThanOrEqual(15);
    } finally {
      await pool.end();
      await admin.query("drop database if exists kosttertib_migrate_check");
      await admin.end();
    }
  });
});
