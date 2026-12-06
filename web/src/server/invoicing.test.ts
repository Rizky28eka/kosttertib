import { describe, expect, it } from "vitest";
import { and, eq } from "drizzle-orm";
import { callerFor, countAudit, db, makeWorld } from "../test/helpers";
import { contracts, invoices } from "./db/schema";
import { currentPeriod, generateMonthlyInvoices, periodBounds } from "./services/invoicing";
import { runMonthlyInvoiceJob } from "./jobs";

async function invoicesOf(orgId: string, period: string) {
  return db
    .select()
    .from(invoices)
    .where(and(eq(invoices.orgId, orgId), eq(invoices.period, period)));
}

describe("tagihan bulanan otomatis (T2.3)", () => {
  it("membuat satu tagihan per kamar berkontrak aktif dengan komponen dan jatuh tempo yang benar", async () => {
    const w = await makeWorld();
    const r = await generateMonthlyInvoices(db, "2026-03", { orgId: w.orgId });
    expect(r.created).toBe(2);
    const rows = await invoicesOf(w.orgId, "2026-03");
    const a = rows.find((i) => i.contractId === w.contract.id)!;
    expect(a).toMatchObject({
      rent: 1_000_000,
      electricity: 100_000,
      water: 50_000,
      internet: 75_000,
      total: 1_225_000,
      dueDate: "2026-03-05",
      status: "unpaid",
    });
    expect(rows.find((i) => i.contractId === w.contract2.id)!.dueDate).toBe("2026-03-10");
  });

  it("dijalankan dua kali berturut-turut: tetap tepat satu tagihan per kamar per bulan", async () => {
    const w = await makeWorld();
    const first = await generateMonthlyInvoices(db, "2026-04", { orgId: w.orgId });
    const second = await generateMonthlyInvoices(db, "2026-04", { orgId: w.orgId });
    expect(first.created).toBe(2);
    expect(second.created).toBe(0);
    expect(await invoicesOf(w.orgId, "2026-04")).toHaveLength(2);
  });

  it("dijalankan bersamaan (balapan dua job): tetap tepat sekali", async () => {
    const w = await makeWorld();
    const results = await Promise.all(
      Array.from({ length: 6 }, () => generateMonthlyInvoices(db, "2026-05", { orgId: w.orgId })),
    );
    expect(results.reduce((n, r) => n + r.created, 0)).toBe(2);
    expect(await invoicesOf(w.orgId, "2026-05")).toHaveLength(2);
  });

  it("melewati kontrak yang sudah berakhir atau belum mulai pada bulan itu", async () => {
    const w = await makeWorld();
    await db
      .update(contracts)
      .set({ startDate: "2026-06-15", endDate: "2026-12-31" })
      .where(eq(contracts.id, w.contract.id));
    await db.update(contracts).set({ status: "ended" }).where(eq(contracts.id, w.contract2.id));
    expect((await generateMonthlyInvoices(db, "2026-05", { orgId: w.orgId })).created).toBe(0);
    expect((await generateMonthlyInvoices(db, "2026-06", { orgId: w.orgId })).created).toBe(1);
  });

  it("tidak melintasi organisasi saat dibatasi orgId; tanpa orgId memproses semua organisasi sekali", async () => {
    const a = await makeWorld();
    const b = await makeWorld();
    await generateMonthlyInvoices(db, "2026-07", { orgId: a.orgId });
    expect(await invoicesOf(b.orgId, "2026-07")).toHaveLength(0);
    await generateMonthlyInvoices(db, "2026-07");
    await generateMonthlyInvoices(db, "2026-07");
    expect(await invoicesOf(b.orgId, "2026-07")).toHaveLength(2);
    expect(await invoicesOf(a.orgId, "2026-07")).toHaveLength(2);
  });

  it("tercatat di log audit; pemicu manual lewat API hanya oleh pengelola/pemilik dan idempoten", async () => {
    const w = await makeWorld();
    const mgr = callerFor(w.manager);
    expect((await mgr.invoices.generate({ period: "2026-08" })).created).toBe(2);
    expect((await mgr.invoices.generate({ period: "2026-08" })).created).toBe(0);
    expect(await countAudit(w.orgId, "invoice.generate")).toBe(1);
    await expect(
      callerFor(w.tenantUser).invoices.generate({ period: "2026-08" }),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(mgr.invoices.generate({ period: "2026-8" })).rejects.toMatchObject({
      code: "BAD_REQUEST",
    });
  });

  it("penghuni hanya melihat tagihannya sendiri", async () => {
    const w = await makeWorld();
    await generateMonthlyInvoices(db, "2026-09", { orgId: w.orgId });
    const mine = await callerFor(w.tenantUser).invoices.list();
    expect(mine).toHaveLength(1);
    expect(mine[0]!.invoice.contractId).toBe(w.contract.id);
    expect(await callerFor(w.manager).invoices.list()).toHaveLength(2);
  });

  it("pembantu periode", () => {
    expect(periodBounds("2026-02")).toMatchObject({ first: "2026-02-01", last: "2026-02-28" });
    expect(periodBounds("2028-02").last).toBe("2028-02-29");
    expect(currentPeriod(new Date("2026-07-31T20:00:00Z"))).toBe("2026-08"); // WIB sudah 1 Agustus
  });

  it("isi job pg-boss yang sama dijalankan dua kali: tetap sekali per kamar per bulan", async () => {
    const w = await makeWorld();
    await runMonthlyInvoiceJob(db, { period: "2026-11" });
    await runMonthlyInvoiceJob(db, { period: "2026-11" });
    expect(await invoicesOf(w.orgId, "2026-11")).toHaveLength(2);
  });
});
