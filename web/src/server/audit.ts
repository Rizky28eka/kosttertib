import type { Db } from "./db/client";
import { auditLogs } from "./db/schema";

type Executor = Pick<Db, "insert">;

export type AuditEntry = {
  orgId: string;
  actorId: string | null;
  action: string;
  entity: string;
  entityId: string;
  before?: unknown;
  after?: unknown;
};

/** Mencatat aksi sensitif. Tabel audit_logs append-only (dijaga pemicu basis data). */
export async function audit(db: Executor, e: AuditEntry) {
  await db.insert(auditLogs).values({
    orgId: e.orgId,
    actorId: e.actorId,
    action: e.action,
    entity: e.entity,
    entityId: e.entityId,
    before: e.before ?? null,
    after: e.after ?? null,
  });
}
