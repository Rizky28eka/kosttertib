import { randomUUID } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { TRPCError } from "@trpc/server";
import { and, eq, sql } from "drizzle-orm";
import type { Db } from "../db/client";
import { contracts, files, handovers, tenants, tickets } from "../db/schema";
import { env } from "../env";
import type { AuthUser } from "./auth";

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

function sniff(bytes: Uint8Array): string | null {
  const b = bytes;
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return "image/png";
  if (b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57)
    return "image/webp";
  if (b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44 && b[3] === 0x46) return "application/pdf";
  return null;
}

/** Menyimpan unggahan setelah memeriksa ukuran dan isi berkas (bukan hanya ekstensi). */
export async function saveUpload(db: Db, user: AuthUser, bytes: Uint8Array) {
  if (bytes.length === 0) throw new TRPCError({ code: "BAD_REQUEST", message: "Berkas kosong" });
  if (bytes.length > MAX_UPLOAD_BYTES)
    throw new TRPCError({ code: "PAYLOAD_TOO_LARGE", message: "Berkas maksimal 5 MB" });
  const mime = sniff(bytes);
  if (!mime)
    throw new TRPCError({ code: "BAD_REQUEST", message: "Hanya JPEG, PNG, WebP, atau PDF" });
  const dir = join(env().UPLOAD_DIR, user.orgId);
  await mkdir(dir, { recursive: true });
  const name = randomUUID();
  const path = join(dir, name);
  await writeFile(path, bytes);
  const [row] = await db
    .insert(files)
    .values({ orgId: user.orgId, uploaderId: user.id, mime, size: bytes.length, path })
    .returning({ id: files.id });
  return { id: row!.id, mime, size: bytes.length };
}

const STAFF = new Set(["owner", "manager"]);

/** Teknisi hanya melihat foto tiket yang ditugaskan kepadanya. */
async function onAssignedTicket(db: Db, user: AuthUser, fileId: string) {
  const [row] = await db
    .select({ id: tickets.id })
    .from(tickets)
    .where(and(eq(tickets.photoFileId, fileId), eq(tickets.assignedTo, user.id)))
    .limit(1);
  return Boolean(row);
}

/** Foto pada serah terima kontrak sendiri boleh dilihat penghuninya. */
async function inOwnHandover(db: Db, user: AuthUser, fileId: string) {
  const [row] = await db
    .select({ id: handovers.id })
    .from(handovers)
    .innerJoin(contracts, eq(contracts.id, handovers.contractId))
    .innerJoin(tenants, eq(tenants.id, contracts.tenantId))
    .where(
      and(
        eq(tenants.userId, user.id),
        sql`${handovers.items} @> ${JSON.stringify([{ photoIds: [fileId] }])}::jsonb`,
      ),
    )
    .limit(1);
  return Boolean(row);
}

/**
 * Staf dalam organisasi yang sama boleh membaca; lainnya hanya berkas miliknya sendiri
 * atau foto serah terima kontraknya.
 */
export async function readUpload(db: Db, user: AuthUser, fileId: string) {
  const [f] = await db.select().from(files).where(eq(files.id, fileId)).limit(1);
  const allowed =
    f &&
    f.orgId === user.orgId &&
    (STAFF.has(user.role) ||
      f.uploaderId === user.id ||
      (user.role === "technician" && (await onAssignedTicket(db, user, fileId))) ||
      (await inOwnHandover(db, user, fileId)));
  if (!f || !allowed) {
    throw new TRPCError({ code: "NOT_FOUND", message: "Berkas tidak ditemukan" });
  }
  return { mime: f.mime, bytes: await readFile(f.path) };
}

/** Berkas yang dilampirkan ke payment/ticket harus milik pengunggah dan organisasinya. */
export async function assertOwnFile(db: Db, user: AuthUser, fileId: string) {
  const [f] = await db.select().from(files).where(eq(files.id, fileId)).limit(1);
  if (!f || f.orgId !== user.orgId || f.uploaderId !== user.id) {
    throw new TRPCError({ code: "BAD_REQUEST", message: "Berkas tidak valid" });
  }
}
