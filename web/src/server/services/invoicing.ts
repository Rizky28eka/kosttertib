import { and, eq, gte, lte, sql } from "drizzle-orm";
import type { Db } from "../db/client";
import { contracts, invoices } from "../db/schema";
import { audit } from "../audit";

export function periodBounds(period: string) {
  const [y, m] = period.split("-").map(Number) as [number, number];
  const pad = (n: number) => String(n).padStart(2, "0");
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return { first: `${y}-${pad(m)}-01`, last: `${y}-${pad(m)}-${pad(last)}`, year: y, month: m };
}

export function currentPeriod(now = new Date(), timeZone = "Asia/Jakarta"): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
  }).formatToParts(now);
  const y = parts.find((p) => p.type === "year")!.value;
  const m = parts.find((p) => p.type === "month")!.value;
  return `${y}-${m}`;
}

/**
 * Membuat tagihan bulan `period` untuk semua kontrak aktif yang mencakup bulan itu.
 * Idempoten: batasan unik (contract_id, period) + ON CONFLICT DO NOTHING menjamin
 * tepat satu tagihan per kamar per bulan, walau dijalankan berulang atau bersamaan.
 */
export async function generateMonthlyInvoices(
  db: Db,
  period: string,
  opts: { orgId?: string; actorId?: string | null } = {},
) {
  const { first, last } = periodBounds(period);
  const conds = [
    eq(contracts.status, "active"),
    lte(contracts.startDate, last),
    gte(contracts.endDate, first),
  ];
  if (opts.orgId) conds.push(eq(contracts.orgId, opts.orgId));

  const inserted = await db
    .insert(invoices)
    .select(
      db
        .select({
          id: sql<string>`gen_random_uuid()`.as("id"),
          orgId: contracts.orgId,
          contractId: contracts.id,
          period: sql<string>`${period}::char(7)`.as("period"),
          dueDate:
            sql<string>`(${first}::date + (${contracts.dueDay} - 1) * interval '1 day')::date`.as(
              "due_date",
            ),
          rent: contracts.rent,
          electricity: contracts.electricity,
          water: contracts.water,
          internet: contracts.internet,
          total:
            sql<number>`${contracts.rent} + ${contracts.electricity} + ${contracts.water} + ${contracts.internet}`.as(
              "total",
            ),
          status: sql<"unpaid">`'unpaid'::invoice_status`.as("status"),
          paidAt: sql<Date | null>`null::timestamptz`.as("paid_at"),
          createdAt: sql<Date>`now()`.as("created_at"),
        })
        .from(contracts)
        .where(and(...conds)),
    )
    .onConflictDoNothing({ target: [invoices.contractId, invoices.period] })
    .returning({ id: invoices.id, orgId: invoices.orgId });

  const byOrg = new Map<string, number>();
  for (const r of inserted) byOrg.set(r.orgId, (byOrg.get(r.orgId) ?? 0) + 1);
  for (const [orgId, n] of byOrg) {
    await audit(db, {
      orgId,
      actorId: opts.actorId ?? null,
      action: "invoice.generate",
      entity: "invoice_batch",
      entityId: period,
      after: { period, created: n },
    });
  }
  return { period, created: inserted.length };
}
