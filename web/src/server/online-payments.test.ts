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
