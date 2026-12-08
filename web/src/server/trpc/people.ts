import { z } from "zod";
import { and, asc, desc, eq } from "drizzle-orm";
import {
  MAX_DUE_DAY,
  dateSchema,
  emailSchema,
  passwordSchema,
  rupiahSchema,
} from "@kosttertib/shared";
import { permit, router } from "./trpc";
import { contracts, rooms, sessions, tenants, users, handovers } from "../db/schema";
import { audit } from "../audit";
import { hashPassword } from "../lib-crypto";
import { badRequest, conflict, mapDbError, notFound, tenantIdOf } from "./helpers";
import { openBookingFor } from "../services/bookings";
import { pendingAgreementFor } from "../services/agreements";

export const tenantsRouter = router({
  list: permit("tenant.list").query(async ({ ctx }) => {
    const conds = [eq(tenants.orgId, ctx.user.orgId)];
    if (ctx.scope === "own") conds.push(eq(tenants.userId, ctx.user.id));
    return ctx.db
      .select()
      .from(tenants)
      .where(and(...conds))
      .orderBy(asc(tenants.name));
  }),

  create: permit("tenant.manage")
    .input(
      z.object({
        name: z.string().trim().min(2).max(120),
        phone: z.string().trim().max(30).default(""),
        account: z.object({ email: emailSchema, password: passwordSchema }).optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const passwordHash = input.account ? await hashPassword(input.account.password) : null;
      try {
        return await ctx.db.transaction(async (tx) => {
          let userId: string | null = null;
          if (input.account && passwordHash) {
            const [u] = await tx
              .insert(users)
              .values({
                orgId: ctx.user.orgId,
                email: input.account.email,
                name: input.name,
                passwordHash,
                role: "tenant",
              })
              .returning({ id: users.id });
            userId = u!.id;
          }
          const [t] = await tx
            .insert(tenants)
            .values({ orgId: ctx.user.orgId, userId, name: input.name, phone: input.phone })
            .returning();
          await audit(tx, {
            orgId: ctx.user.orgId,
            actorId: ctx.user.id,
            action: "tenant.create",
            entity: "tenant",
            entityId: t!.id,
            after: t,
          });
          return t!;
        });
      } catch (e) {
        mapDbError(e, { users_email_unique: "Email sudah terdaftar" });
      }
    }),
});

const contractInput = z
  .object({
    roomId: z.string().uuid(),
    tenantId: z.string().uuid(),
    startDate: dateSchema,
    endDate: dateSchema,
    dueDay: z.number().int().min(1).max(MAX_DUE_DAY).default(5),
    rent: rupiahSchema.optional(),
    electricity: rupiahSchema.default(0),
    water: rupiahSchema.default(0),
    internet: rupiahSchema.default(0),
    deposit: rupiahSchema.default(0),
  })
  .refine((v) => v.endDate > v.startDate, {
    message: "Tanggal berakhir harus setelah tanggal mulai",
    path: ["endDate"],
  });

export const contractsRouter = router({
  list: permit("contract.list").query(async ({ ctx }) => {
    const conds = [eq(contracts.orgId, ctx.user.orgId)];
    if (ctx.scope === "own") {
      const tid = await tenantIdOf(ctx.db, ctx.user.id);
      if (!tid) return [];
      conds.push(eq(contracts.tenantId, tid));
    }
    return ctx.db
      .select({ contract: contracts, roomNumber: rooms.number, tenantName: tenants.name })
      .from(contracts)
      .innerJoin(rooms, eq(rooms.id, contracts.roomId))
      .innerJoin(tenants, eq(tenants.id, contracts.tenantId))
      .where(and(...conds))
      .orderBy(desc(contracts.createdAt));
  }),

  create: permit("contract.manage")
    .input(contractInput)
    .mutation(async ({ ctx, input }) => {
      const orgId = ctx.user.orgId;
      const [room] = await ctx.db
        .select()
        .from(rooms)
        .where(and(eq(rooms.id, input.roomId), eq(rooms.orgId, orgId)))
        .limit(1);
      if (!room) notFound("Kamar");
      const [tenant] = await ctx.db
        .select()
        .from(tenants)
        .where(and(eq(tenants.id, input.tenantId), eq(tenants.orgId, orgId)))
        .limit(1);
      if (!tenant) notFound("Penghuni");
      if (room.status !== "available")
        conflict("Kamar tidak tersedia (sudah terisi atau dalam perbaikan)");
      if (await pendingAgreementFor(ctx.db, room.id))
        conflict("Kamar punya draf kontrak yang menunggu tanda tangan");
      if (await openBookingFor(ctx.db, room.id))
        conflict("Kamar sedang dipesan calon penghuni; proses lewat menu Pemesanan");
      try {
        return await ctx.db.transaction(async (tx) => {
          const [c] = await tx
            .insert(contracts)
            .values({ ...input, rent: input.rent ?? room.priceMonthly, orgId })
            .returning();
          await tx.update(rooms).set({ status: "occupied" }).where(eq(rooms.id, room.id));
          await audit(tx, {
            orgId,
            actorId: ctx.user.id,
            action: "contract.create",
            entity: "contract",
            entityId: c!.id,
            after: c,
          });
          return c!;
        });
      } catch (e) {
        mapDbError(e, {
          contracts_one_active_room: "Kamar ini sudah punya kontrak aktif",
          contracts_one_active_tenant: "Penghuni ini sudah punya kontrak aktif",
        });
      }
    }),

  /** Mengakhiri kontrak: nasib deposit wajib diputuskan dan dicatat. */
  end: permit("contract.manage")
    .input(z.object({ id: z.string().uuid(), depositOutcome: z.enum(["returned", "forfeited"]) }))
    .mutation(async ({ ctx, input }) => {
      const orgId = ctx.user.orgId;
      const [before] = await ctx.db
        .select()
        .from(contracts)
        .where(and(eq(contracts.id, input.id), eq(contracts.orgId, orgId)))
        .limit(1);
      if (!before) notFound("Kontrak");
      if (before.status !== "active") badRequest("Kontrak sudah berakhir");
      const [checkout] = await ctx.db
        .select()
        .from(handovers)
        .where(and(eq(handovers.contractId, input.id), eq(handovers.type, "checkout")))
        .limit(1);
      // Potongan deposit hanya berlaku bila sudah disetujui penghuni.
      let depositDeducted = 0;
      if (input.depositOutcome === "returned" && checkout && checkout.deductionAmount > 0) {
        if (!checkout.confirmedAt && !checkout.overriddenAt)
          conflict("Potongan deposit menunggu persetujuan penghuni di serah terima keluar");
        depositDeducted = checkout.deductionAmount;
      }
      return ctx.db.transaction(async (tx) => {
        const [after] = await tx
          .update(contracts)
          .set({
            status: "ended",
            endedAt: new Date(),
            depositStatus: input.depositOutcome,
            depositDeducted,
          })
          .where(eq(contracts.id, input.id))
          .returning();
        await tx.update(rooms).set({ status: "available" }).where(eq(rooms.id, before.roomId));
        await audit(tx, {
          orgId,
          actorId: ctx.user.id,
          action: "contract.end",
          entity: "contract",
          entityId: input.id,
          before,
          after,
        });
        return after!;
      });
    }),
});

export const staffRouter = router({
  list: permit("staff.manage").query(({ ctx }) =>
    ctx.db
      .select({
        id: users.id,
        name: users.name,
        email: users.email,
        role: users.role,
        active: users.active,
      })
      .from(users)
      .where(eq(users.orgId, ctx.user.orgId))
      .orderBy(asc(users.name)),
  ),

  create: permit("staff.manage")
    .input(
      z.object({
        name: z.string().trim().min(2).max(120),
        email: emailSchema,
        password: passwordSchema,
        role: z.enum(["manager", "technician"]),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      try {
        const [u] = await ctx.db
          .insert(users)
          .values({
            orgId: ctx.user.orgId,
            name: input.name,
            email: input.email,
            role: input.role,
            passwordHash: await hashPassword(input.password),
          })
          .returning({ id: users.id, name: users.name, email: users.email, role: users.role });
        await audit(ctx.db, {
          orgId: ctx.user.orgId,
          actorId: ctx.user.id,
          action: "staff.create",
          entity: "user",
          entityId: u!.id,
          after: { email: u!.email, role: u!.role },
        });
        return u!;
      } catch (e) {
        mapDbError(e, { users_email_unique: "Email sudah terdaftar" });
      }
    }),

  /** Mencabut akses: akun dinonaktifkan dan semua sesinya dihapus. */
  deactivate: permit("staff.manage")
    .input(z.object({ id: z.string().uuid() }))
    .mutation(async ({ ctx, input }) => {
      if (input.id === ctx.user.id) badRequest("Tidak bisa menonaktifkan akun sendiri");
      const [target] = await ctx.db
        .select()
        .from(users)
        .where(and(eq(users.id, input.id), eq(users.orgId, ctx.user.orgId)))
        .limit(1);
      if (!target) notFound("Pengguna");
      await ctx.db.transaction(async (tx) => {
        await tx.update(users).set({ active: false }).where(eq(users.id, input.id));
        await tx.delete(sessions).where(eq(sessions.userId, input.id));
        await audit(tx, {
          orgId: ctx.user.orgId,
          actorId: ctx.user.id,
          action: "user.deactivate",
          entity: "user",
          entityId: input.id,
          before: { active: true, role: target.role },
          after: { active: false },
        });
      });
      return { ok: true };
    }),
});
