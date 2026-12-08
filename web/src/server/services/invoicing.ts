import { and, desc, eq, gte, inArray, lt, lte, sql } from "drizzle-orm";
import type { Db } from "../db/client";
import { contracts, invoices, meterReadings, organizations, payments } from "../db/schema";
import { notify, residentOf } from "./notifications";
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

export async function confirmedSum(db: Pick<Db, "select">, invoiceId: string): Promise<number> {
  const [r] = await db
    .select({ s: sql<number>`coalesce(sum(${payments.amount}), 0)::int` })
    .from(payments)
    .where(and(eq(payments.invoiceId, invoiceId), eq(payments.status, "confirmed")));
  return r?.s ?? 0;
}

/** Menandai tagihan lunas bila pembayaran terkonfirmasi sudah menutup total. */
export async function settle(tx: Pick<Db, "select" | "update">, invoiceId: string) {
  const [inv] = await tx.select().from(invoices).where(eq(invoices.id, invoiceId)).limit(1);
  if (!inv) return;
  if (inv.status === "unpaid" && (await confirmedSum(tx, invoiceId)) >= inv.total) {
    await tx
      .update(invoices)
      .set({ status: "paid", paidAt: new Date() })
      .where(and(eq(invoices.id, invoiceId), inArray(invoices.status, ["unpaid"])));
  }
}

/**
 * Biaya variabel dari meter: (angka periode ini - angka terakhir sebelumnya) x tarif.
 * Bila tarif 0, pembacaan belum ada, atau belum ada angka pembanding, dipakai nominal tetap kontrak.
 */
async function meterCharge(
  db: Pick<Db, "select">,
  roomId: string,
  kind: "electricity" | "water",
  period: string,
  rate: number,
  flat: number,
) {
  if (rate <= 0) return flat;
  const [cur] = await db
    .select({ reading: meterReadings.reading })
    .from(meterReadings)
    .where(
      and(
        eq(meterReadings.roomId, roomId),
        eq(meterReadings.kind, kind),
        eq(meterReadings.period, period),
      ),
    );
  const [prev] = await db
    .select({ reading: meterReadings.reading })
    .from(meterReadings)
    .where(
      and(
        eq(meterReadings.roomId, roomId),
        eq(meterReadings.kind, kind),
        lt(meterReadings.period, period),
      ),
    )
    .orderBy(desc(meterReadings.period))
    .limit(1);
  if (!cur || !prev) return flat;
  return (cur.reading - prev.reading) * rate;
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
  const rows = await db
    .select({ c: contracts, org: organizations })
    .from(contracts)
    .innerJoin(organizations, eq(organizations.id, contracts.orgId))
    .where(and(...conds));

  const values = [];
  for (const { c, org } of rows) {
    const electricity = await meterCharge(
      db,
      c.roomId,
      "electricity",
      period,
      org.electricityRate,
      c.electricity,
    );
    const water = await meterCharge(db, c.roomId, "water", period, org.waterRate, c.water);
    const due = new Date(`${first}T00:00:00Z`);
    due.setUTCDate(c.dueDay);
    values.push({
      orgId: c.orgId,
      contractId: c.id,
      period,
      dueDate: due.toISOString().slice(0, 10),
      rent: c.rent,
      electricity,
      water,
      internet: c.internet,
      total: c.rent + electricity + water + c.internet,
    });
  }
  const inserted = values.length
    ? await db
        .insert(invoices)
        .values(values)
        .onConflictDoNothing({ target: [invoices.contractId, invoices.period] })
        .returning({ id: invoices.id, orgId: invoices.orgId, contractId: invoices.contractId })
    : [];

  for (const r of inserted)
    await notify(db, {
      orgId: r.orgId,
      userIds: [await residentOf(db, r.contractId)],
      type: "invoice",
      title: "Tagihan baru",
      body: `Tagihan periode ${period} sudah terbit.`,
      link: "/payments",
      key: `invoice:${r.id}`,
    });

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

function daysBetween(fromIso: string, toIso: string) {
  return Math.floor(
    (Date.parse(`${toIso}T00:00:00Z`) - Date.parse(`${fromIso}T00:00:00Z`)) / 86_400_000,
  );
}

/**
 * Menghitung denda keterlambatan untuk tagihan belum lunas yang lewat jatuh tempo.
 * Deterministik terhadap tanggal, jadi aman dijalankan berulang. Denda yang sudah
 * dibebaskan lewat keringanan tidak dikenakan lagi (discount tetap dipertahankan).
 */
export async function applyLateFees(db: Db, today: string, opts: { orgId?: string } = {}) {
  const orgs = await db
    .select()
    .from(organizations)
    .where(opts.orgId ? eq(organizations.id, opts.orgId) : gte(organizations.lateFeePerDay, 1));
  let updated = 0;
  for (const org of orgs) {
    if (org.lateFeePerDay <= 0) continue;
    const open = await db
      .select()
      .from(invoices)
      .where(
        and(eq(invoices.orgId, org.id), eq(invoices.status, "unpaid"), lt(invoices.dueDate, today)),
      );
    for (const inv of open) {
      const days = daysBetween(inv.dueDate, today);
      let fee = days * org.lateFeePerDay;
      if (org.lateFeeCap > 0) fee = Math.min(fee, org.lateFeeCap);
      if (fee === inv.lateFee) continue;
      const base = inv.rent + inv.electricity + inv.water + inv.internet;
      const total = Math.max(0, base + fee - inv.discount);
      await db
        .update(invoices)
        .set({ lateFee: fee, total })
        .where(and(eq(invoices.id, inv.id), eq(invoices.status, "unpaid")));
      updated++;
    }
  }
  return { updated };
}
