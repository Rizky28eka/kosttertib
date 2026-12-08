import { TRPCError } from "@trpc/server";
import { eq } from "drizzle-orm";
import type { Db } from "../db/client";
import { tenants } from "../db/schema";

export async function tenantIdOf(db: Db, userId: string): Promise<string | null> {
  const [t] = await db
    .select({ id: tenants.id })
    .from(tenants)
    .where(eq(tenants.userId, userId))
    .limit(1);
  return t?.id ?? null;
}

export function notFound(what: string): never {
  throw new TRPCError({ code: "NOT_FOUND", message: `${what} tidak ditemukan` });
}

export function conflict(message: string): never {
  throw new TRPCError({ code: "CONFLICT", message });
}

export function badRequest(message: string): never {
  throw new TRPCError({ code: "BAD_REQUEST", message });
}

export function isForeignKeyViolation(e: unknown): boolean {
  const err = e as { code?: string; cause?: { code?: string } };
  return (err.code ?? err.cause?.code) === "23503";
}

/** Mengubah galat pelanggaran unik/cek basis data menjadi pesan yang ramah. */
export function mapDbError(e: unknown, messages: Record<string, string>): never {
  const err = e as {
    code?: string;
    constraint?: string;
    cause?: { code?: string; constraint?: string };
  };
  const code = err.code ?? err.cause?.code;
  const constraint = err.constraint ?? err.cause?.constraint;
  if (constraint && messages[constraint]) conflict(messages[constraint]!);
  if (code === "23505") conflict("Data sudah ada");
  if (code === "23514") badRequest("Data melanggar aturan basis data");
  throw e;
}
