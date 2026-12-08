import { and, eq, isNull } from "drizzle-orm";
import type { Db } from "../db/client";
import { contractRenewals, contracts } from "../db/schema";
import { audit } from "../audit";
import { addMonthsToEnd, daysBetween } from "./contract-document";

/**
 * Memperpanjang kontrak berperpanjangan otomatis yang sudah masuk masa pemberitahuan dan tidak
 * diajukan berhenti. Harga tetap. Aman diulang dan aman dijalankan dua worker sekaligus.
 */
export async function renewContracts(db: Db, today: string, orgId?: string) {
  const conds = [
    eq(contracts.status, "active"),
    eq(contracts.autoRenew, true),
    isNull(contracts.stopRequestedAt),
  ];
  if (orgId) conds.push(eq(contracts.orgId, orgId));
  const rows = await db
    .select()
    .from(contracts)
    .where(and(...conds));

  let renewed = 0;
  for (const c of rows) {
    if (c.termMonths < 1 || daysBetween(today, c.endDate) > c.renewalNoticeDays) continue;
    const newEndDate = addMonthsToEnd(c.endDate, c.termMonths);
    await db.transaction(async (tx) => {
      const claimed = await tx
        .insert(contractRenewals)
        .values({ contractId: c.id, previousEndDate: c.endDate, newEndDate })
        .onConflictDoNothing()
        .returning({ id: contractRenewals.id });
      if (claimed.length === 0) return;
      await tx.update(contracts).set({ endDate: newEndDate }).where(eq(contracts.id, c.id));
      await audit(tx, {
        orgId: c.orgId,
        actorId: null,
        action: "contract.renew",
        entity: "contract",
        entityId: c.id,
        before: { endDate: c.endDate },
        after: { endDate: newEndDate },
      });
      renewed++;
    });
  }
  return { renewed };
}
