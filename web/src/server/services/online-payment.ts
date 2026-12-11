import { createHmac, randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import type { Db } from "../db/client";
import { invoices, paymentIntents } from "../db/schema";
import { env } from "../env";
import {
  getGateway,
  handleMidtransNotification,
  signNotification,
  type VaBank,
} from "../integrations/midtrans";
import { audit } from "../audit";
import { confirmedSum } from "./invoicing";
import { conflict, notFound } from "../trpc/helpers";

/** QRIS cepat basi; VA dibayar lewat transfer bank sehingga diberi sehari. */
const TTL_MS = { qris: 15 * 60_000, va: 24 * 60 * 60_000 } as const;

export type OnlineMode = "off" | "simulation" | "midtrans";

export function onlineMode(): OnlineMode {
  const e = env();
  if (e.MIDTRANS_ENABLED && e.MIDTRANS_SERVER_KEY) return "midtrans";
  return e.PAYMENT_SIMULATION ? "simulation" : "off";
}

/** Kunci tanda tangan simulasi; terpisah dari webhook publik sehingga tidak bisa dipalsukan. */
const simulationKey = () =>
  createHmac("sha256", env().AUTH_SECRET).update("payment-simulation").digest("hex");

export type IntentMethod = { method: "qris" } | { method: "va"; bank: VaBank };

/** Membuat transaksi QRIS atau VA untuk sisa tagihan, atau mengembalikan yang masih berlaku. */
export async function createIntent(
  db: Db,
  input: { invoiceId: string; orgId: string; actorId: string } & IntentMethod,
) {
  const mode = onlineMode();
  if (mode === "off") conflict("Pembayaran online belum diaktifkan");
  // ponytail: tagihan tetap terkunci selama memanggil penyedia; cukup untuk volume satu kos.
  return db.transaction(async (tx) => {
    const [inv] = await tx
      .select()
      .from(invoices)
      .where(and(eq(invoices.id, input.invoiceId), eq(invoices.orgId, input.orgId)))
      .for("update");
    if (!inv) notFound("Tagihan");
    if (inv.status !== "unpaid") conflict("Tagihan ini tidak menunggu pembayaran");
    const amount = inv.total - (await confirmedSum(tx, inv.id));
    const [open] = await tx
      .select()
      .from(paymentIntents)
      .where(and(eq(paymentIntents.invoiceId, inv.id), eq(paymentIntents.status, "pending")));
    if (open) {
      const same =
        open.provider === mode &&
        open.method === input.method &&
        (input.method === "qris" || open.bank === input.bank);
      if (same && open.amount === amount && open.expiresAt > new Date()) return open;
      await tx
        .update(paymentIntents)
        .set({ status: "expired" })
        .where(eq(paymentIntents.id, open.id));
    }
    const id = randomUUID();
    const ttl = TTL_MS[input.method];
    const charge =
      input.method === "qris"
        ? mode === "simulation"
          ? { qrString: `SIMULASI-QRIS-${id}`, transactionId: `sim-${id}` }
          : await getGateway().createQris({ orderId: id, amount })
        : {
            bank: input.bank,
            ...(mode === "simulation"
              ? { vaNumber: `SIMULASI-VA-${id.slice(0, 8)}`, transactionId: `sim-${id}` }
              : await getGateway().createVirtualAccount({
                  orderId: id,
                  amount,
                  bank: input.bank,
                  expiryMinutes: ttl / 60_000,
                })),
          };
    const [intent] = await tx
      .insert(paymentIntents)
      .values({
        id,
        orgId: input.orgId,
        invoiceId: inv.id,
        provider: mode,
        amount,
        status: "pending",
        method: input.method,
        expiresAt: new Date(Date.now() + ttl),
        createdBy: input.actorId,
        ...charge,
      })
      .returning();
    await audit(tx, {
      orgId: input.orgId,
      actorId: input.actorId,
      action: input.method === "qris" ? "payment.qris_created" : "payment.va_created",
      entity: "payment_intent",
      entityId: id,
      after: intent,
    });
    return intent!;
  });
}

/** Meniru penyedia: mengirim notifikasi bertanda tangan ke penangan webhook yang sama. */
export async function simulateSettlement(db: Db, intent: typeof paymentIntents.$inferSelect) {
  if (onlineMode() !== "simulation" || intent.provider !== "simulation")
    conflict("Simulasi pembayaran tidak aktif");
  if (intent.status === "paid") return intent;
  if (intent.status !== "pending" || intent.expiresAt <= new Date())
    conflict("Kode QRIS sudah kedaluwarsa, buat yang baru");
  const key = simulationKey();
  const out = await handleMidtransNotification(
    db,
    signNotification(
      {
        order_id: intent.id,
        status_code: "200",
        gross_amount: `${intent.amount}.00`,
        transaction_status: "settlement",
        transaction_id: intent.transactionId,
      },
      key,
    ),
    { enabled: true, serverKey: key },
  );
  if (!out.ok) conflict(out.error);
  const [after] = await db.select().from(paymentIntents).where(eq(paymentIntents.id, intent.id));
  return after!;
}
