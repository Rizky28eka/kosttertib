import { and, eq } from "drizzle-orm";
import type { Db } from "../db/client";
import { agreements } from "../db/schema";

export async function pendingAgreementFor(db: Pick<Db, "select">, roomId: string) {
  const [a] = await db
    .select({ id: agreements.id })
    .from(agreements)
    .where(and(eq(agreements.roomId, roomId), eq(agreements.status, "pending")))
    .limit(1);
  return a ?? null;
}
