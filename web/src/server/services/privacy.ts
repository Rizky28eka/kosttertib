import { eraseUserNotifications } from "./notifications";
import { rm } from "node:fs/promises";
import { and, eq, inArray, ne } from "drizzle-orm";
import { TRPCError } from "@trpc/server";
import type { Db } from "../db/client";
import * as s from "../db/schema";
import { audit } from "../audit";
import { hashPassword, newToken, verifyPassword } from "../lib-crypto";
import type { AuthUser } from "./auth";

const ERASED = "Pengguna dihapus";

/** Verifikasi identitas ulang sebelum data keluar atau dihapus. */
async function reauth(db: Db, user: AuthUser, password: string) {
  const [row] = await db.select().from(s.users).where(eq(s.users.id, user.id));
  if (!row || !(await verifyPassword(password, row.passwordHash)))
    throw new TRPCError({ code: "BAD_REQUEST", message: "Kata sandi salah" });
  return row;
}

const record = (
  db: Db,
  user: AuthUser,
  type: "export" | "erasure",
  status: "completed" | "rejected",
  note = "",
) =>
  db.insert(s.privacyRequests).values({ orgId: user.orgId, userId: user.id, type, status, note });

const tenantOf = async (db: Db, userId: string) =>
  (await db.select().from(s.tenants).where(eq(s.tenants.userId, userId)))[0];

/** Salinan data pribadi milik pengguna sendiri, tanpa hash sandi atau data orang lain. */
export async function exportMyData(db: Db, user: AuthUser, password: string) {
  const row = await reauth(db, user, password);
  const tenant = await tenantOf(db, user.id);
  const contracts = tenant
    ? await db.select().from(s.contracts).where(eq(s.contracts.tenantId, tenant.id))
    : [];
  const contractIds = contracts.map((c) => c.id);
  const invoices = contractIds.length
    ? await db.select().from(s.invoices).where(inArray(s.invoices.contractId, contractIds))
    : [];
  const invoiceIds = invoices.map((i) => i.id);
  const data = {
    dibuat: new Date().toISOString(),
    profil: {
      nama: row.name,
      email: row.email,
      peran: row.role,
      dibuat: row.createdAt,
      telepon: tenant?.phone ?? null,
    },
    kontrak: contracts,
    tagihan: invoices,
    pembayaran: invoiceIds.length
      ? await db.select().from(s.payments).where(inArray(s.payments.invoiceId, invoiceIds))
      : [],
    tiket: await db.select().from(s.tickets).where(eq(s.tickets.createdBy, user.id)),
    serahTerima: contractIds.length
      ? await db.select().from(s.handovers).where(inArray(s.handovers.contractId, contractIds))
      : [],
    perjanjian: tenant
      ? await db.select().from(s.agreements).where(eq(s.agreements.tenantId, tenant.id))
      : [],
    pemesanan: await db
      .select()
      .from(s.roomBookings)
      .where(eq(s.roomBookings.applicantId, user.id)),
    daftarTunggu: await db
      .select()
      .from(s.waitlistEntries)
      .where(eq(s.waitlistEntries.applicantId, user.id)),
    berkasUnggahan: (await db.select().from(s.files).where(eq(s.files.uploaderId, user.id))).map(
      (f) => ({ id: f.id, jenis: f.mime, ukuran: f.size, unduh: `/api/files/${f.id}` }),
    ),
    masukSosial: (
      await db.select().from(s.socialIdentities).where(eq(s.socialIdentities.userId, user.id))
    ).map((x) => ({ penyedia: x.provider, email: x.email })),
    aktivitas: (await db.select().from(s.auditLogs).where(eq(s.auditLogs.actorId, user.id))).map(
      (a) => ({ waktu: a.at, aksi: a.action }),
    ),
  };
  await record(db, user, "export", "completed");
  return data;
}

/** Alasan hukum atau operasional yang menahan penghapusan, atau null. */
async function blocker(db: Db, user: AuthUser): Promise<string | null> {
  const tenant = await tenantOf(db, user.id);
  if (tenant) {
    const contracts = await db
      .select()
      .from(s.contracts)
      .where(eq(s.contracts.tenantId, tenant.id));
    if (contracts.some((c) => c.status === "active"))
      return "Masih ada kontrak sewa aktif. Akhiri kontrak terlebih dahulu.";
    const ids = contracts.map((c) => c.id);
    if (ids.length) {
      const unpaid = await db
        .select({ id: s.invoices.id })
        .from(s.invoices)
        .where(and(inArray(s.invoices.contractId, ids), eq(s.invoices.status, "unpaid")))
        .limit(1);
      if (unpaid.length) return "Masih ada tagihan belum lunas.";
    }
  }
  if (user.role === "owner") {
    const owners = await db
      .select({ id: s.users.id })
      .from(s.users)
      .where(
        and(
          eq(s.users.orgId, user.orgId),
          eq(s.users.role, "owner"),
          eq(s.users.active, true),
          ne(s.users.id, user.id),
        ),
      );
    const active = await db
      .select({ id: s.contracts.id })
      .from(s.contracts)
      .where(and(eq(s.contracts.orgId, user.orgId), eq(s.contracts.status, "active")))
      .limit(1);
    if (!owners.length && active.length)
      return "Anda satu-satunya pemilik dan masih ada kontrak aktif. Alihkan atau tutup kos dahulu.";
  }
  return null;
}

/**
 * Menganonimkan akun. Catatan keuangan, perjanjian yang sudah ditandatangani, bukti bayar, dan log
 * audit dipertahankan sebagai arsip; data pengenal di akun dan penghuni dihapus.
 */
export async function eraseAccount(db: Db, user: AuthUser, password: string) {
  const row = await reauth(db, user, password);
  const reason = await blocker(db, user);
  if (reason) {
    await record(db, user, "erasure", "rejected", reason);
    throw new TRPCError({ code: "CONFLICT", message: reason });
  }
  const passwordHash = await hashPassword(newToken());
  const removed = await db.transaction(async (tx) => {
    // Foto keluhan bukan catatan keuangan: dihapus bersama rujukannya.
    const photos = await tx
      .select({ id: s.files.id, path: s.files.path })
      .from(s.tickets)
      .innerJoin(s.files, eq(s.files.id, s.tickets.photoFileId))
      .where(and(eq(s.tickets.createdBy, user.id), eq(s.files.uploaderId, user.id)));
    if (photos.length) {
      const ids = photos.map((p) => p.id);
      await tx
        .update(s.tickets)
        .set({ photoFileId: null })
        .where(inArray(s.tickets.photoFileId, ids));
      await tx.delete(s.files).where(inArray(s.files.id, ids));
    }
    await tx
      .update(s.users)
      .set({
        name: ERASED,
        email: `${user.id}@dihapus.invalid`,
        passwordHash,
        active: false,
      })
      .where(eq(s.users.id, user.id));
    await tx
      .update(s.tenants)
      .set({ name: ERASED, phone: "" })
      .where(eq(s.tenants.userId, user.id));
    await eraseUserNotifications(tx, user.id);
    await tx.delete(s.sessions).where(eq(s.sessions.userId, user.id));
    await tx.delete(s.passwordResets).where(eq(s.passwordResets.userId, user.id));
    await tx.delete(s.socialIdentities).where(eq(s.socialIdentities.userId, user.id));
    await tx.delete(s.waitlistEntries).where(eq(s.waitlistEntries.applicantId, user.id));
    await tx.delete(s.loginAttempts).where(eq(s.loginAttempts.email, row.email));
    await audit(tx, {
      orgId: user.orgId,
      actorId: user.id,
      action: "privacy.erase",
      entity: "user",
      entityId: user.id,
    });
    await tx.insert(s.privacyRequests).values({
      orgId: user.orgId,
      userId: user.id,
      type: "erasure",
      status: "completed",
      note: "Arsip keuangan, perjanjian, dan log audit dipertahankan",
    });
    return photos.map((p) => p.path);
  });
  // Berkas dihapus setelah transaksi sah agar tidak ada rujukan ke berkas yang hilang.
  await Promise.all(removed.map((path) => rm(path, { force: true })));
}
