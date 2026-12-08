import { and, eq, inArray, lt } from "drizzle-orm";
import type { Db } from "../db/client";
import { roomBookings } from "../db/schema";
import { audit } from "../audit";

export const OPEN_STATUSES = ["pending_dp", "confirmed"] as const;

/** Menandai pemesanan yang DP-nya lewat tenggat; aman dijalankan berulang. */
export async function expireBookings(db: Db, now = new Date(), orgId?: string) {
  const conds = [eq(roomBookings.status, "pending_dp"), lt(roomBookings.expiresAt, now)];
  if (orgId) conds.push(eq(roomBookings.orgId, orgId));
  const rows = await db
    .update(roomBookings)
    .set({ status: "expired" })
    .where(and(...conds))
    .returning();
  for (const r of rows)
    await audit(db, {
      orgId: r.orgId,
      actorId: r.applicantId,
      action: "booking.expire",
      entity: "booking",
      entityId: r.id,
      after: { status: "expired" },
    });
  return rows.length;
}

/** Pemesanan yang masih menahan kamar (DP diterima, atau belum lewat tenggat). */
export async function openBookingFor(db: Db, roomId: string, now = new Date()) {
  const rows = await db
    .select()
    .from(roomBookings)
    .where(and(eq(roomBookings.roomId, roomId), inArray(roomBookings.status, [...OPEN_STATUSES])));
  const [live] = rows.filter((b) => b.status === "confirmed" || b.expiresAt > now);
  return live ?? null;
}
