import { describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { callerFor, db, makeWorld } from "../test/helpers";
import { generateMonthlyInvoices } from "./services/invoicing";
import { sendOverdueReminders } from "./services/reminders";
import { createFakeWhatsApp, createWhatsAppCloud, disabledWhatsApp } from "./integrations/whatsapp";
import {
  createFakeGateway,
  createMidtransGateway,
  disabledGateway,
  handleMidtransNotification,
  signNotification,
} from "./integrations/midtrans";
import { fetchWithRetry } from "./integrations/http";
import { runDailyJob } from "./jobs";
import { invoices, payments, tenants } from "./db/schema";
import { parseEnv } from "./env";

const KEY = "kunci-uji-bukan-rahasia";

async function overdue() {
  const w = await makeWorld();
  await db.update(tenants).set({ phone: "628111000111" }).where(eq(tenants.id, w.tenant.id));
  await generateMonthlyInvoices(db, "2026-03", { orgId: w.orgId });
  const inv = (await callerFor(w.tenantUser).invoices.list())[0]!.invoice;
  return { w, inv };
}
const notif = (orderId: string, amount: number, extra: Record<string, string> = {}) =>
  signNotification(
    {
      order_id: orderId,
      status_code: "200",
      gross_amount: `${amount}.00`,
      transaction_status: "settlement",
      transaction_id: "trx-1",
      ...extra,
    },
    KEY,
  );

describe("saklar konfigurasi integrasi (T4.1, T4.2)", () => {
  it("mati secara bawaan", () => {
    const e = parseEnv({ DATABASE_URL: "postgres://x/y", AUTH_SECRET: "a".repeat(32) });
    expect(e.WHATSAPP_ENABLED).toBe(false);
    expect(e.MIDTRANS_ENABLED).toBe(false);
  });
  it("adaptor mati tidak merusak aplikasi inti", async () => {
    expect(await disabledWhatsApp.send({ to: "1", text: "x", idempotencyKey: "k" })).toEqual({
      status: "disabled",
    });
    await expect(disabledGateway.createQris({ orderId: "a", amount: 1 })).rejects.toThrow(
      /dimatikan/,
    );
    const { w } = await overdue();
    const r = await sendOverdueReminders(db, disabledWhatsApp, "2026-04-01", { orgId: w.orgId });
    expect(r).toMatchObject({ sent: 0, disabled: 1 });
    expect(await callerFor(w.tenantUser).invoices.list()).toHaveLength(1);
  });
});

describe("pengingat WhatsApp dengan adaptor tiruan (T4.1)", () => {
  it("mengirim sekali per tagihan per hari, walau dijalankan berulang", async () => {
    const { w } = await overdue();
    const wa = createFakeWhatsApp();
    expect(await sendOverdueReminders(db, wa, "2026-04-01", { orgId: w.orgId })).toMatchObject({
      sent: 1,
    });
    expect(await sendOverdueReminders(db, wa, "2026-04-01", { orgId: w.orgId })).toMatchObject({
      sent: 0,
      failed: 0,
    });
    expect(wa.sent).toHaveLength(1);
    expect(wa.sent[0]!.to).toBe("628111000111");
    expect(wa.sent[0]!.text).toContain("1.225.000");
    expect(await sendOverdueReminders(db, wa, "2026-04-02", { orgId: w.orgId })).toMatchObject({
      sent: 1,
    });
  });
  it("kegagalan dicatat, tidak menjatuhkan job, dan dicoba ulang kemudian", async () => {
    const { w } = await overdue();
    const wa = createFakeWhatsApp({ fail: true });
    expect(await sendOverdueReminders(db, wa, "2026-04-01", { orgId: w.orgId })).toMatchObject({
      failed: 1,
      sent: 0,
    });
    wa.fail = false;
    expect(await sendOverdueReminders(db, wa, "2026-04-01", { orgId: w.orgId })).toMatchObject({
      sent: 1,
    });
  });
  it("tagihan lunas atau tanpa nomor telepon tidak dikirimi", async () => {
    const { w, inv } = await overdue();
    await db.update(invoices).set({ status: "paid" }).where(eq(invoices.id, inv.id));
    const wa = createFakeWhatsApp();
    const r = await sendOverdueReminders(db, wa, "2026-04-01", { orgId: w.orgId });
    expect(r.sent).toBe(0);
    expect(wa.sent).toHaveLength(0);
  });
  it("job harian menghitung denda dan memakai adaptor yang diberikan", async () => {
    const { w } = await overdue();
    await callerFor(w.owner).settings.update({ lateFeePerDay: 1000 });
    const wa = createFakeWhatsApp();
    const r = await runDailyJob(db, new Date("2026-03-10T03:00:00Z"), wa);
    expect(r.today).toBe("2026-03-10");
    const inv = (await callerFor(w.tenantUser).invoices.list())[0]!.invoice;
    expect(inv.lateFee).toBe(5000);
  });
  it("adaptor nyata: header, badan permintaan, dan galat HTTP (fetch tiruan)", async () => {
    const calls: { url: string; init: RequestInit }[] = [];
    const ok = createWhatsAppCloud({
      token: "t",
      phoneId: "123",
      retries: 0,
      fetchFn: (async (url: string, init: RequestInit) => {
        calls.push({ url, init });
        return new Response(JSON.stringify({ messages: [{ id: "wamid.1" }] }), { status: 200 });
      }) as typeof fetch,
    });
    expect(await ok.send({ to: "62811", text: "hai", idempotencyKey: "k" })).toEqual({
      status: "sent",
      id: "wamid.1",
    });
    expect(calls[0]!.url).toContain("/123/messages");
    expect((calls[0]!.init.headers as Record<string, string>).authorization).toBe("Bearer t");
    const bad = createWhatsAppCloud({
      token: "t",
      phoneId: "1",
      retries: 0,
      fetchFn: (async () => new Response("{}", { status: 400 })) as typeof fetch,
    });
    await expect(bad.send({ to: "1", text: "x", idempotencyKey: "k" })).rejects.toThrow(/400/);
  });
});

describe("percobaan ulang dan batas waktu (T4.x)", () => {
  it("mengulang pada 5xx lalu berhasil; menyerah setelah batas; tidak mengulang 4xx", async () => {
    let n = 0;
    const flaky = (async () =>
      ++n < 3
        ? new Response("", { status: 503 })
        : new Response("ok", { status: 200 })) as typeof fetch;
    expect((await fetchWithRetry(flaky, "http://x", {}, { retries: 3, backoffMs: 1 })).status).toBe(
      200,
    );
    expect(n).toBe(3);
    let m = 0;
    await expect(
      fetchWithRetry(
        (async () => (m++, new Response("", { status: 500 }))) as typeof fetch,
        "http://x",
        {},
        { retries: 2, backoffMs: 1 },
      ),
    ).rejects.toThrow();
    expect(m).toBe(3);
    let k = 0;
    expect(
      (
        await fetchWithRetry(
          (async () => (k++, new Response("", { status: 404 }))) as typeof fetch,
          "http://x",
          {},
          { retries: 2, backoffMs: 1 },
        )
      ).status,
    ).toBe(404);
    expect(k).toBe(1);
  });
  it("batas waktu membatalkan permintaan yang menggantung", async () => {
    const hang = ((_u: string, init: RequestInit) =>
      new Promise((_r, rej) =>
        init.signal!.addEventListener("abort", () => rej(new Error("aborted"))),
      )) as unknown as typeof fetch;
    await expect(
      fetchWithRetry(hang, "http://x", {}, { timeoutMs: 20, retries: 0 }),
    ).rejects.toThrow(/aborted/);
  });
});

describe("webhook Midtrans (T4.2)", () => {
  it("settlement sah melunasi tagihan sekali; pengiriman ulang tidak menggandakan", async () => {
    const { w, inv } = await overdue();
    const cfg = { enabled: true, serverKey: KEY };
    const n = notif(inv.id, inv.total);
    expect(await handleMidtransNotification(db, n, cfg)).toEqual({ ok: true, result: "paid" });
    expect(await handleMidtransNotification(db, n, cfg)).toEqual({ ok: true, result: "duplicate" });
    expect(await handleMidtransNotification(db, n, cfg)).toEqual({ ok: true, result: "duplicate" });
    const rows = await db.select().from(payments).where(eq(payments.invoiceId, inv.id));
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ method: "online", status: "confirmed", submittedBy: null });
    expect((await callerFor(w.tenantUser).invoices.list())[0]!.invoice.status).toBe("paid");
  });
  it("webhook paralel dengan kejadian sama: tetap satu pembayaran", async () => {
    const { inv } = await overdue();
    const cfg = { enabled: true, serverKey: KEY };
    await Promise.all(
      Array.from({ length: 5 }, () =>
        handleMidtransNotification(db, notif(inv.id, inv.total), cfg),
      ),
    );
    expect(await db.select().from(payments).where(eq(payments.invoiceId, inv.id))).toHaveLength(1);
  });
  it("menolak tanda tangan salah dan ketika saklar mati; nominal salah tidak melunasi", async () => {
    const { inv } = await overdue();
    const forged = { ...notif(inv.id, inv.total), signature_key: "palsu" };
    expect(
      await handleMidtransNotification(db, forged, { enabled: true, serverKey: KEY }),
    ).toMatchObject({ ok: false, status: 401 });
    expect(
      await handleMidtransNotification(
        db,
        signNotification(
          {
            order_id: inv.id,
            status_code: "200",
            gross_amount: "1.00",
            transaction_status: "settlement",
          },
          "kunci-lain",
        ),
        { enabled: true, serverKey: KEY },
      ),
    ).toMatchObject({ status: 401 });
    expect(
      await handleMidtransNotification(db, notif(inv.id, inv.total), {
        enabled: false,
        serverKey: KEY,
      }),
    ).toEqual({ ok: true, result: "disabled" });
    expect(
      await handleMidtransNotification(db, notif(inv.id, 1000, { transaction_id: "trx-2" }), {
        enabled: true,
        serverKey: KEY,
      }),
    ).toMatchObject({ ok: false, status: 409 });
    expect(await db.select().from(payments).where(eq(payments.invoiceId, inv.id))).toHaveLength(0);
    expect((await db.select().from(invoices).where(eq(invoices.id, inv.id)))[0]!.status).toBe(
      "unpaid",
    );
  });
  it("status selain settlement diabaikan; tagihan tak dikenal 404", async () => {
    const { inv } = await overdue();
    const cfg = { enabled: true, serverKey: KEY };
    expect(
      await handleMidtransNotification(
        db,
        notif(inv.id, inv.total, { transaction_status: "pending" }),
        cfg,
      ),
    ).toEqual({ ok: true, result: "ignored" });
    expect(
      await handleMidtransNotification(db, notif("00000000-0000-0000-0000-000000000000", 1), cfg),
    ).toMatchObject({ status: 404 });
  });
  it("adaptor gateway: tiruan dan nyata (fetch tiruan, otorisasi Basic)", async () => {
    const fake = createFakeGateway();
    expect((await fake.createQris({ orderId: "o", amount: 5 })).qrString).toBe("FAKE-QR-o");
    let auth = "";
    const real = createMidtransGateway({
      serverKey: "SB-key",
      baseUrl: "http://sandbox",
      retries: 0,
      fetchFn: (async (_u: string, init: RequestInit) => {
        auth = (init.headers as Record<string, string>).authorization!;
        return new Response(JSON.stringify({ qr_string: "000201", transaction_id: "t1" }), {
          status: 200,
        });
      }) as typeof fetch,
    });
    expect(await real.createQris({ orderId: "o", amount: 5 })).toEqual({
      qrString: "000201",
      transactionId: "t1",
    });
    expect(auth).toBe(`Basic ${Buffer.from("SB-key:").toString("base64")}`);
  });
  it("adaptor virtual account: muatan bank_transfer, nomor VA bank biasa dan Permata", async () => {
    const fake = createFakeGateway();
    expect(await fake.createVirtualAccount({ orderId: "o", amount: 5, bank: "bca" })).toEqual({
      vaNumber: "FAKE-VA-bca-o",
      transactionId: "fake-1",
    });
    let sent: Record<string, unknown> = {};
    const gw = (body: unknown) =>
      createMidtransGateway({
        serverKey: "SB-key",
        baseUrl: "http://sandbox",
        retries: 0,
        fetchFn: (async (url: string, init: RequestInit) => {
          expect(url).toBe("http://sandbox/v2/charge");
          sent = JSON.parse(init.body as string);
          return new Response(JSON.stringify(body), { status: 200 });
        }) as typeof fetch,
      });
    expect(
      await gw({
        transaction_id: "t2",
        va_numbers: [{ bank: "bni", va_number: "9881234" }],
      }).createVirtualAccount({ orderId: "o", amount: 7000, bank: "bni" }),
    ).toEqual({ vaNumber: "9881234", transactionId: "t2" });
    expect(sent).toMatchObject({
      payment_type: "bank_transfer",
      transaction_details: { order_id: "o", gross_amount: 7000 },
      bank_transfer: { bank: "bni" },
    });
    expect(
      await gw({ transaction_id: "t3", permata_va_number: "7700123" }).createVirtualAccount({
        orderId: "o",
        amount: 7000,
        bank: "permata",
      }),
    ).toEqual({ vaNumber: "7700123", transactionId: "t3" });
    // Jawaban tanpa nomor VA adalah galat, bukan transaksi kosong.
    await expect(
      gw({ transaction_id: "t4" }).createVirtualAccount({ orderId: "o", amount: 1, bank: "bca" }),
    ).rejects.toThrow(/nomor VA/);
    await expect(
      disabledGateway.createVirtualAccount({ orderId: "o", amount: 1, bank: "bca" }),
    ).rejects.toThrow();
  });
});
