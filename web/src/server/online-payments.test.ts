import { afterEach, describe, expect, it, vi } from "vitest";
import { eq } from "drizzle-orm";
import { callerFor, countAudit, db, makeWorld } from "../test/helpers";
import { paymentIntents } from "./db/schema";
import { resetEnv } from "./env";
import { generateMonthlyInvoices } from "./services/invoicing";

async function setup() {
  vi.stubEnv("PAYMENT_SIMULATION", "true");
  resetEnv();
  const w = await makeWorld();
  await generateMonthlyInvoices(db, "2026-10", { orgId: w.orgId });
  const t = callerFor(w.tenantUser);
  const inv = (await t.invoices.list())[0]!.invoice;
  return { w, t, inv };
}

afterEach(() => {
  vi.unstubAllEnvs();
  resetEnv();
});

describe("virtual account simulasi", () => {
  it("buat VA, bayar lewat webhook bertanda tangan yang sama, tagihan lunas sekali", async () => {
    const { w, t, inv } = await setup();
    const intent = await t.payments.createVa({ invoiceId: inv.id, bank: "bca" });
    expect(intent).toMatchObject({
      method: "va",
      bank: "bca",
      amount: inv.total,
      status: "pending",
      qrString: null,
    });
    expect(intent.vaNumber).toMatch(/^SIMULASI-VA-/);
    // Bank sama: transaksi yang sama dipakai ulang.
    expect((await t.payments.createVa({ invoiceId: inv.id, bank: "bca" })).id).toBe(intent.id);
    // VA berlaku lebih lama dari QRIS (24 jam).
    expect(intent.expiresAt.getTime() - Date.now()).toBeGreaterThan(23 * 3600_000);

    expect(await t.payments.simulateQris({ id: intent.id })).toMatchObject({ status: "paid" });
    expect((await t.invoices.list())[0]!.invoice.status).toBe("paid");
    const paid = await callerFor(w.manager).payments.list({ invoiceId: inv.id });
    expect(paid).toHaveLength(1);
    expect(await countAudit(w.orgId, "payment.va_created")).toBe(1);
  });

  it("ganti metode atau bank mengakhiri transaksi lama, hanya satu yang berjalan", async () => {
    const { t, inv } = await setup();
    const qris = await t.payments.createQris({ invoiceId: inv.id });
    const va = await t.payments.createVa({ invoiceId: inv.id, bank: "bni" });
    expect(va.id).not.toBe(qris.id);
    const other = await t.payments.createVa({ invoiceId: inv.id, bank: "bri" });
    expect(other.id).not.toBe(va.id);
    const rows = await db.select().from(paymentIntents).where(eq(paymentIntents.invoiceId, inv.id));
    expect(rows.filter((r) => r.status === "pending").map((r) => r.id)).toEqual([other.id]);
    // Transaksi yang sudah diakhiri tidak bisa dibayar.
    await expect(t.payments.simulateQris({ id: qris.id })).rejects.toMatchObject({
      code: "CONFLICT",
    });
  });

  it("bank di luar daftar ditolak, orang lain ditolak, saklar mati menolak", async () => {
    const { t, inv } = await setup();
    await expect(
      t.payments.createVa({ invoiceId: inv.id, bank: "bank-palsu" as "bca" }),
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    const foreign = await makeWorld();
    await expect(
      callerFor(foreign.tenantUser).payments.createVa({ invoiceId: inv.id, bank: "bca" }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    vi.stubEnv("PAYMENT_SIMULATION", "false");
    resetEnv();
    await expect(t.payments.createVa({ invoiceId: inv.id, bank: "bca" })).rejects.toMatchObject({
      code: "CONFLICT",
    });
  });
});

describe("QRIS simulasi", () => {
  it("buat transaksi, bayar, tagihan lunas dan tercatat; membayar ulang tidak menggandakan", async () => {
    const { w, t, inv } = await setup();
    const intent = await t.payments.createQris({ invoiceId: inv.id });
    expect(intent).toMatchObject({ amount: inv.total, status: "pending", provider: "simulation" });
    // Permintaan kedua memakai transaksi yang sama.
    expect((await t.payments.createQris({ invoiceId: inv.id })).id).toBe(intent.id);

    expect(await t.payments.simulateQris({ id: intent.id })).toMatchObject({ status: "paid" });
    expect(await t.payments.simulateQris({ id: intent.id })).toMatchObject({ status: "paid" });
    expect((await t.invoices.list())[0]!.invoice.status).toBe("paid");
    const paid = await callerFor(w.manager).payments.list({ invoiceId: inv.id });
    expect(paid.map((p) => [p.payment.amount, p.payment.method, p.payment.status])).toEqual([
      [inv.total, "online", "confirmed"],
    ]);
    expect(await countAudit(w.orgId, "payment.online_confirmed")).toBe(1);
    await expect(t.payments.createQris({ invoiceId: inv.id })).rejects.toMatchObject({
      code: "CONFLICT",
    });
  });

  it("transaksi kedaluwarsa tidak bisa dibayar dan diganti yang baru", async () => {
    const { t, inv } = await setup();
    const old = await t.payments.createQris({ invoiceId: inv.id });
    await db
      .update(paymentIntents)
      .set({ expiresAt: new Date(Date.now() - 1000) })
      .where(eq(paymentIntents.id, old.id));
    await expect(t.payments.simulateQris({ id: old.id })).rejects.toMatchObject({
      code: "CONFLICT",
    });
    expect((await t.payments.createQris({ invoiceId: inv.id })).id).not.toBe(old.id);
    expect((await t.invoices.list())[0]!.invoice.status).toBe("unpaid");
  });

  it("orang lain tidak bisa membuat atau membayar transaksi ini", async () => {
    const { t, inv } = await setup();
    const intent = await t.payments.createQris({ invoiceId: inv.id });
    const foreign = await makeWorld();
    for (const who of [foreign.tenantUser, foreign.manager]) {
      await expect(callerFor(who).payments.createQris({ invoiceId: inv.id })).rejects.toMatchObject(
        { code: "NOT_FOUND" },
      );
      await expect(callerFor(who).payments.simulateQris({ id: intent.id })).rejects.toMatchObject({
        code: "NOT_FOUND",
      });
    }
  });

  it("tanpa saklar simulasi, pembayaran online mati", async () => {
    const { t, inv } = await setup();
    const intent = await t.payments.createQris({ invoiceId: inv.id });
    vi.stubEnv("PAYMENT_SIMULATION", "false");
    resetEnv();
    expect(await t.payments.onlineMode()).toBe("off");
    await expect(t.payments.createQris({ invoiceId: inv.id })).rejects.toMatchObject({
      code: "CONFLICT",
    });
    await expect(t.payments.simulateQris({ id: intent.id })).rejects.toMatchObject({
      code: "CONFLICT",
    });
  });
});
