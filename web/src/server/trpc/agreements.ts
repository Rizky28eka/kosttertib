import { z } from "zod";
import { and, desc, eq } from "drizzle-orm";
import { rupiahSchema } from "@kosttertib/shared";
import { permit, router } from "./trpc";
import {
  agreements,
  contracts,
  organizations,
  properties,
  rooms,
  tenants,
  users,
} from "../db/schema";
import { notify } from "../services/notifications";
import { audit } from "../audit";
import { verifyPassword } from "../lib-crypto";
import { saveUpload } from "../services/files";
import { openBookingFor } from "../services/bookings";
import {
  documentHash,
  renderContract,
  renderPdf,
  TEMPLATE_VERSION,
  termInMonths,
} from "../services/contract-document";
import { badRequest, conflict, mapDbError, notFound, tenantIdOf } from "./helpers";

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal tidak valid");
const fold = (s: string) => s.trim().replace(/\s+/g, " ").toLocaleLowerCase("id");

export const agreementsRouter = router({
  list: permit("agreement.list").query(async ({ ctx }) => {
    const conds = [eq(agreements.orgId, ctx.user.orgId)];
    if (ctx.scope === "own") {
      const tid = await tenantIdOf(ctx.db, ctx.user.id);
      if (!tid) return [];
      conds.push(eq(agreements.tenantId, tid));
    }
    const rows = await ctx.db
      .select({ agreement: agreements, roomNumber: rooms.number, tenantName: tenants.name })
      .from(agreements)
      .innerJoin(rooms, eq(rooms.id, agreements.roomId))
      .innerJoin(tenants, eq(tenants.id, agreements.tenantId))
      .where(and(...conds))
      .orderBy(desc(agreements.createdAt));
    return rows.map(({ agreement, ...rest }) => ({ ...agreement, ...rest }));
  }),

  /** Membuat draf dengan isi beku; kamar ditahan sampai ditandatangani atau dibatalkan. */
  create: permit("agreement.manage")
    .input(
      z.object({
        roomId: z.string().uuid(),
        tenantId: z.string().uuid(),
        startDate: date,
        endDate: date,
        dueDay: z.number().int().min(1).max(28).default(5),
        rent: rupiahSchema.optional(),
        electricity: rupiahSchema.default(0),
        water: rupiahSchema.default(0),
        internet: rupiahSchema.default(0),
        deposit: rupiahSchema.default(0),
        autoRenew: z.boolean().default(false),
        renewalNoticeDays: z.number().int().min(7).max(90).default(30),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const orgId = ctx.user.orgId;
      if (input.endDate <= input.startDate) badRequest("Tanggal berakhir harus setelah mulai");
      const [row] = await ctx.db
        .select({ room: rooms, property: properties })
        .from(rooms)
        .innerJoin(properties, eq(properties.id, rooms.propertyId))
        .where(and(eq(rooms.id, input.roomId), eq(rooms.orgId, orgId)));
      if (!row) notFound("Kamar");
      const [tenant] = await ctx.db
        .select()
        .from(tenants)
        .where(and(eq(tenants.id, input.tenantId), eq(tenants.orgId, orgId)));
      if (!tenant) notFound("Penghuni");
      if (!tenant.userId) conflict("Penghuni belum punya akun untuk menandatangani");
      if (row.room.status !== "available" || (await openBookingFor(ctx.db, row.room.id)))
        conflict("Kamar tidak tersedia (terisi, diperbaiki, atau dipesan)");
      const [active] = await ctx.db
        .select({ id: contracts.id })
        .from(contracts)
        .where(and(eq(contracts.tenantId, tenant.id), eq(contracts.status, "active")));
      if (active) conflict("Penghuni ini sudah punya kontrak aktif");

      const [org] = await ctx.db.select().from(organizations).where(eq(organizations.id, orgId));
      const terms = {
        ...input,
        rent: input.rent ?? row.room.priceMonthly,
        termMonths: termInMonths(input.startDate, input.endDate),
      };
      const documentText = renderContract({
        ...terms,
        orgName: org!.name,
        propertyName: row.property.name,
        propertyAddress: row.property.address,
        roomNumber: row.room.number,
        tenantName: tenant.name,
        lateFeePerDay: org!.lateFeePerDay,
        lateFeeCap: org!.lateFeeCap,
      });
      try {
        const [a] = await ctx.db
          .insert(agreements)
          .values({
            ...terms,
            orgId,
            templateVersion: TEMPLATE_VERSION,
            documentText,
            documentHash: documentHash(documentText),
            createdBy: ctx.user.id,
          })
          .returning();
        await audit(ctx.db, {
          orgId,
          actorId: ctx.user.id,
          action: "agreement.create",
          entity: "agreement",
          entityId: a!.id,
          after: { documentHash: a!.documentHash, rent: a!.rent },
        });
        await notify(ctx.db, {
          orgId,
          userIds: [tenant.userId],
          type: "agreement",
          title: "Perjanjian menunggu tanda tangan",
          body: `Kamar ${row.room.number}.`,
          link: "/agreements",
          key: `agreement:${a!.id}`,
        });
        return a!;
      } catch (e) {
        mapDbError(e, {
          agreements_one_pending_room: "Kamar ini sudah punya draf yang menunggu tanda tangan",
          agreements_one_pending_tenant: "Penghuni ini sudah punya draf yang menunggu",
        });
      }
    }),

  cancel: permit("agreement.manage")
    .input(z.object({ id: z.string().uuid() }))
    .mutation(async ({ ctx, input }) => {
      const [after] = await ctx.db
        .update(agreements)
        .set({ status: "cancelled" })
        .where(
          and(
            eq(agreements.id, input.id),
            eq(agreements.orgId, ctx.user.orgId),
            eq(agreements.status, "pending"),
          ),
        )
        .returning();
      if (!after) notFound("Draf yang menunggu tanda tangan");
      await audit(ctx.db, {
        orgId: ctx.user.orgId,
        actorId: ctx.user.id,
        action: "agreement.cancel",
        entity: "agreement",
        entityId: input.id,
        after: { status: "cancelled" },
      });
      return { ok: true };
    }),

  /** Persetujuan penghuni: baru di sini kontrak dibuat dan kamar terisi. */
  sign: permit("agreement.sign")
    .input(
      z.object({
        id: z.string().uuid(),
        documentHash: z.string().length(64),
        fullName: z.string().trim().min(2).max(120),
        password: z.string().min(1).max(128),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const orgId = ctx.user.orgId;
      const tid = await tenantIdOf(ctx.db, ctx.user.id);
      const [offer] = await ctx.db
        .select({ a: agreements, tenantName: tenants.name })
        .from(agreements)
        .innerJoin(tenants, eq(tenants.id, agreements.tenantId))
        .where(and(eq(agreements.id, input.id), eq(agreements.orgId, orgId)));
      if (!offer || offer.a.tenantId !== tid) notFound("Perjanjian");
      if (offer.a.status !== "pending") conflict("Perjanjian ini sudah ditandatangani atau batal");
      if (input.documentHash !== offer.a.documentHash)
        conflict("Isi perjanjian berubah; muat ulang halaman lalu baca kembali");
      if (fold(input.fullName) !== fold(offer.tenantName))
        badRequest("Nama harus sama dengan nama penghuni di perjanjian");
      const [user] = await ctx.db.select().from(users).where(eq(users.id, ctx.user.id));
      if (!(await verifyPassword(input.password, user!.passwordHash)))
        badRequest("Kata sandi salah");

      const signedAt = new Date();
      const contract = await ctx.db.transaction(async (tx) => {
        const [a] = await tx
          .select()
          .from(agreements)
          .where(eq(agreements.id, offer.a.id))
          .for("update");
        if (a!.status !== "pending") conflict("Perjanjian ini sudah ditandatangani atau batal");
        const [room] = await tx.select().from(rooms).where(eq(rooms.id, a!.roomId)).for("update");
        if (room!.status !== "available") conflict("Kamar sudah tidak tersedia");
        const [c] = await tx
          .insert(contracts)
          .values({
            orgId,
            roomId: a!.roomId,
            tenantId: a!.tenantId,
            startDate: a!.startDate,
            endDate: a!.endDate,
            dueDay: a!.dueDay,
            rent: a!.rent,
            electricity: a!.electricity,
            water: a!.water,
            internet: a!.internet,
            deposit: a!.deposit,
            autoRenew: a!.autoRenew,
            termMonths: a!.termMonths,
            renewalNoticeDays: a!.renewalNoticeDays,
          })
          .returning();
        await tx.update(rooms).set({ status: "occupied" }).where(eq(rooms.id, a!.roomId));
        await tx
          .update(agreements)
          .set({ status: "signed", signedName: input.fullName, signedAt, contractId: c!.id })
          .where(eq(agreements.id, a!.id));
        await audit(tx, {
          orgId,
          actorId: ctx.user.id,
          action: "agreement.sign",
          entity: "agreement",
          entityId: a!.id,
          after: { documentHash: a!.documentHash, signedName: input.fullName, contractId: c!.id },
        });
        return c!;
      });

      // PDF disimpan setelah kontrak sah; kegagalan di sini tidak membatalkan persetujuan.
      const pdf = await renderPdf(offer.a.documentText, [
        "Disetujui secara elektronik oleh Penyewa",
        `Nama: ${input.fullName}`,
        `Waktu (UTC): ${signedAt.toISOString()}`,
        `Sidik digital isi (SHA-256): ${offer.a.documentHash}`,
      ]);
      const file = await saveUpload(ctx.db, ctx.user, pdf);
      await ctx.db
        .update(agreements)
        .set({ signedFileId: file.id })
        .where(eq(agreements.id, offer.a.id));
      return { contractId: contract.id };
    }),

  /** Penghuni mengajukan agar kontraknya tidak diperpanjang lagi. */
  stopRenewal: permit("agreement.sign")
    .input(z.object({ contractId: z.string().uuid() }))
    .mutation(async ({ ctx, input }) => {
      const tid = await tenantIdOf(ctx.db, ctx.user.id);
      if (!tid) notFound("Kontrak");
      const [after] = await ctx.db
        .update(contracts)
        .set({ stopRequestedAt: new Date() })
        .where(
          and(
            eq(contracts.id, input.contractId),
            eq(contracts.tenantId, tid),
            eq(contracts.status, "active"),
          ),
        )
        .returning({ id: contracts.id });
      if (!after) notFound("Kontrak");
      await audit(ctx.db, {
        orgId: ctx.user.orgId,
        actorId: ctx.user.id,
        action: "contract.stop_renewal",
        entity: "contract",
        entityId: after.id,
      });
      return { ok: true };
    }),
});
