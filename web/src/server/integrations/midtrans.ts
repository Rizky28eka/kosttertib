import { createHash, timingSafeEqual } from "node:crypto";
import { eq } from "drizzle-orm";
import type { Db } from "../db/client";
import { invoices, paymentIntents, payments, webhookEvents } from "../db/schema";
import { managersOf, notify, residentOf } from "../services/notifications";
import { audit } from "../audit";
import { confirmedSum, settle } from "../services/invoicing";
import { env } from "../env";
import { fetchWithRetry, type FetchFn, type RetryOptions } from "./http";

export type MidtransNotification = {
  order_id: string;
  status_code: string;
  gross_amount: string;
  signature_key: string;
  transaction_status: string;
  transaction_id?: string;
  fraud_status?: string;
};

/** signature_key = SHA512(order_id + status_code + gross_amount + server_key). */
export function verifySignature(n: MidtransNotification, serverKey: string): boolean {
  const expected = createHash("sha512")
    .update(n.order_id + n.status_code + n.gross_amount + serverKey)
    .digest("hex");
  const a = Buffer.from(expected);
  const b = Buffer.from(String(n.signature_key ?? ""));
  return a.length === b.length && timingSafeEqual(a, b);
}

export function signNotification(
  n: Omit<MidtransNotification, "signature_key">,
  serverKey: string,
): MidtransNotification {
  const signature_key = createHash("sha512")
    .update(n.order_id + n.status_code + n.gross_amount + serverKey)
    .digest("hex");
  return { ...n, signature_key };
}

export type WebhookOutcome =
  | { ok: true; result: "paid" | "ignored" | "duplicate" | "disabled" }
  | { ok: false; status: 400 | 401 | 404 | 409; error: string };

/**
 * Memproses notifikasi Midtrans. Urutan aman: saklar, tanda tangan, kunci idempoten, lalu efek.
 * order_id = id transaksi (atau id tagihan). Nominal harus sama persis dengan sisa tagihan.
 */
export async function handleMidtransNotification(
  db: Db,
  n: MidtransNotification,
  cfg: { enabled: boolean; serverKey?: string },
): Promise<WebhookOutcome> {
  if (!cfg.enabled || !cfg.serverKey) return { ok: true, result: "disabled" };
  if (!n || typeof n.order_id !== "string" || !verifySignature(n, cfg.serverKey)) {
    return { ok: false, status: 401, error: "Tanda tangan tidak valid" };
  }
  const settled =
    n.transaction_status === "settlement" ||
    (n.transaction_status === "capture" && n.fraud_status !== "challenge");
  if (!settled) return { ok: true, result: "ignored" };

  const eventKey = `${n.order_id}:${n.transaction_id ?? n.transaction_status}`;
  return db.transaction(async (tx) => {
    const ins = await tx
      .insert(webhookEvents)
      .values({ provider: "midtrans", eventKey })
      .onConflictDoNothing()
      .returning({ id: webhookEvents.id });
    if (ins.length === 0) return { ok: true, result: "duplicate" } as const;

    const [intent] = await tx
      .select()
      .from(paymentIntents)
      .where(eq(paymentIntents.id, n.order_id));
    const [inv] = await tx
      .select()
      .from(invoices)
      .where(eq(invoices.id, intent?.invoiceId ?? n.order_id))
      .for("update");
    if (!inv) return { ok: false, status: 404, error: "Tagihan tidak ditemukan" } as const;
    const amount = Math.round(Number(n.gross_amount));
    const remaining = inv.total - (await confirmedSum(tx, inv.id));
    if (inv.status !== "unpaid" || amount !== remaining) {
      // Tidak diproses otomatis: butuh tinjauan manusia. Kunci idempoten tetap dicatat.
      return { ok: false, status: 409, error: "Nominal atau status tagihan tidak cocok" } as const;
    }
    const [p] = await tx
      .insert(payments)
      .values({
        orgId: inv.orgId,
        invoiceId: inv.id,
        amount,
        method: "online",
        status: "confirmed",
        autoMatched: true,
        note: `Midtrans ${n.transaction_id ?? ""}`.trim(),
        reviewedAt: new Date(),
      })
      .returning();
    await settle(tx, inv.id);
    if (intent)
      await tx
        .update(paymentIntents)
        .set({ status: "paid", paidAt: new Date() })
        .where(eq(paymentIntents.id, intent.id));
    await audit(tx, {
      orgId: inv.orgId,
      actorId: null,
      action: "payment.online_confirmed",
      entity: "payment",
      entityId: p!.id,
      after: p,
    });
    await notify(tx, {
      orgId: inv.orgId,
      userIds: [await residentOf(tx, inv.contractId), ...(await managersOf(tx, inv.orgId))],
      type: "payment",
      title: "Pembayaran online diterima",
      body: `Tagihan periode ${inv.period}.`,
      link: "/payments",
      key: `payment:${p!.id}:confirmed`,
    });
    return { ok: true, result: "paid" } as const;
  });
}

export type ChargeResult = { qrString: string; transactionId: string };

export const VA_BANKS = ["bca", "bni", "bri", "permata", "cimb"] as const;
export type VaBank = (typeof VA_BANKS)[number];
export type VaChargeResult = { vaNumber: string; transactionId: string };

export interface PaymentGatewayPort {
  createQris(input: { orderId: string; amount: number }): Promise<ChargeResult>;
  createVirtualAccount(input: {
    orderId: string;
    amount: number;
    bank: VaBank;
    expiryMinutes?: number;
  }): Promise<VaChargeResult>;
}

export const disabledGateway: PaymentGatewayPort = {
  createQris: async () => {
    throw new Error("Pembayaran online dimatikan");
  },
  createVirtualAccount: async () => {
    throw new Error("Pembayaran online dimatikan");
  },
};

export function createFakeGateway() {
  const calls: { orderId: string; amount: number }[] = [];
  const port: PaymentGatewayPort & { calls: typeof calls } = {
    calls,
    async createQris(i) {
      calls.push(i);
      return { qrString: `FAKE-QR-${i.orderId}`, transactionId: `fake-${calls.length}` };
    },
    async createVirtualAccount(i) {
      calls.push(i);
      return { vaNumber: `FAKE-VA-${i.bank}-${i.orderId}`, transactionId: `fake-${calls.length}` };
    },
  };
  return port;
}

/** Adaptor Midtrans Core API (sandbox). Belum pernah dicoba ke layanan nyata. */
export function createMidtransGateway(
  cfg: { serverKey: string; baseUrl: string; fetchFn?: FetchFn } & RetryOptions,
): PaymentGatewayPort {
  async function charge(body: object) {
    const res = await fetchWithRetry(
      cfg.fetchFn ?? fetch,
      `${cfg.baseUrl}/v2/charge`,
      {
        method: "POST",
        headers: {
          authorization: `Basic ${Buffer.from(`${cfg.serverKey}:`).toString("base64")}`,
          "content-type": "application/json",
          accept: "application/json",
        },
        body: JSON.stringify(body),
      },
      cfg,
    );
    if (!res.ok) throw new Error(`Midtrans menolak (HTTP ${res.status})`);
    return (await res.json()) as {
      transaction_id: string;
      qr_string?: string;
      actions?: { name: string; url: string }[];
      va_numbers?: { bank: string; va_number: string }[];
      permata_va_number?: string;
    };
  }
  return {
    async createQris({ orderId, amount }) {
      const b = await charge({
        payment_type: "qris",
        transaction_details: { order_id: orderId, gross_amount: amount },
      });
      return {
        qrString: b.qr_string ?? b.actions?.[0]?.url ?? "",
        transactionId: b.transaction_id,
      };
    },
    async createVirtualAccount({ orderId, amount, bank, expiryMinutes }) {
      const b = await charge({
        payment_type: "bank_transfer",
        transaction_details: { order_id: orderId, gross_amount: amount },
        bank_transfer: { bank },
        ...(expiryMinutes
          ? { custom_expiry: { expiry_duration: expiryMinutes, unit: "minute" } }
          : {}),
      });
      // Permata menjawab di bidang tersendiri; bank lain lewat daftar va_numbers.
      const vaNumber = b.permata_va_number ?? b.va_numbers?.[0]?.va_number;
      if (!vaNumber) throw new Error("Midtrans tidak mengembalikan nomor VA");
      return { vaNumber, transactionId: b.transaction_id };
    },
  };
}

export function getGateway(): PaymentGatewayPort {
  const e = env();
  if (!e.MIDTRANS_ENABLED || !e.MIDTRANS_SERVER_KEY) return disabledGateway;
  return createMidtransGateway({ serverKey: e.MIDTRANS_SERVER_KEY, baseUrl: e.MIDTRANS_BASE_URL });
}
