import { and, eq, lt } from "drizzle-orm";
import type { Db } from "../db/client";
import { contracts, invoices, notificationLog, tenants } from "../db/schema";
import type { WhatsAppPort } from "../integrations/whatsapp";
import { formatRupiah } from "@kosttertib/shared";

/**
 * Pengingat tagihan lewat WhatsApp. Satu pesan per tagihan per hari (kunci unik di basis data),
 * kegagalan dicatat dan boleh dicoba lagi pada pemanggilan berikutnya, tidak menggagalkan job.
 * Teks disusun dari templat tetap tanpa AI.
 */
export async function sendOverdueReminders(
  db: Db,
  wa: WhatsAppPort,
  today: string,
  opts: { orgId?: string } = {},
) {
  const conds = [eq(invoices.status, "unpaid"), lt(invoices.dueDate, today)];
  if (opts.orgId) conds.push(eq(invoices.orgId, opts.orgId));
  const rows = await db
    .select({ inv: invoices, name: tenants.name, phone: tenants.phone })
    .from(invoices)
    .innerJoin(contracts, eq(contracts.id, invoices.contractId))
    .innerJoin(tenants, eq(tenants.id, contracts.tenantId))
    .where(and(...conds));

  const r = { sent: 0, failed: 0, skipped: 0, disabled: 0 };
  for (const { inv, name, phone } of rows) {
    if (!phone) {
      r.skipped++;
      continue;
    }
    const key = `reminder:${inv.id}:${today}`;
    const claimed = await db
      .insert(notificationLog)
      .values({ orgId: inv.orgId, channel: "whatsapp", dedupeKey: key, status: "pending" })
      .onConflictDoNothing()
      .returning({ id: notificationLog.id });
    let logId = claimed[0]?.id;
    if (!logId) {
      const retry = await db
        .update(notificationLog)
        .set({ status: "pending", error: null })
        .where(
          and(
            eq(notificationLog.dedupeKey, key),
            eq(notificationLog.channel, "whatsapp"),
            eq(notificationLog.status, "failed"),
          ),
        )
        .returning({ id: notificationLog.id });
      logId = retry[0]?.id;
    }
    if (!logId) {
      r.skipped++;
      continue;
    }
    try {
      const text = `Halo ${name}, tagihan kos periode ${inv.period} sebesar ${formatRupiah(inv.total)} sudah lewat jatuh tempo (${inv.dueDate}). Mohon segera dibayar. Terima kasih.`;
      const res = await wa.send({ to: phone, text, idempotencyKey: key });
      if (res.status === "disabled") {
        // Saklar mati: jangan menandai terkirim.
        await db
          .delete(notificationLog)
          .where(eq(notificationLog.id, logId))
          .catch(() => undefined);
        r.disabled++;
      } else {
        await db
          .update(notificationLog)
          .set({ status: "sent" })
          .where(eq(notificationLog.id, logId));
        r.sent++;
      }
    } catch (e) {
      await db
        .update(notificationLog)
        .set({ status: "failed", error: String((e as Error).message).slice(0, 200) })
        .where(eq(notificationLog.id, logId));
      r.failed++;
    }
  }
  return r;
}
