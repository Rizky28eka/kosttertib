import { z } from "zod";
import { and, asc, eq, sql } from "drizzle-orm";
import { ROOM_STATUSES, rupiahSchema } from "@kosttertib/shared";
import { permit, router } from "./trpc";
import { contracts, properties, rooms } from "../db/schema";
import { audit } from "../audit";
import { openBookingFor } from "../services/bookings";
import { pendingAgreementFor } from "../services/agreements";
import { conflict, isForeignKeyViolation, mapDbError, notFound } from "./helpers";

const roomFields = {
  number: z.string().trim().min(1).max(20),
  type: z.string().trim().min(1).max(60).default("Standar"),
  priceMonthly: rupiahSchema,
  facilities: z.array(z.string().trim().min(1).max(40)).max(30).default([]),
};

export const propertiesRouter = router({
  list: permit("room.list").query(({ ctx }) =>
    ctx.db
      .select()
      .from(properties)
      .where(eq(properties.orgId, ctx.user.orgId))
      .orderBy(asc(properties.name)),
  ),
  create: permit("property.manage")
    .input(
      z.object({
        name: z.string().trim().min(2).max(120),
        address: z.string().trim().max(300).default(""),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const [p] = await ctx.db
        .insert(properties)
        .values({ ...input, orgId: ctx.user.orgId })
        .returning();
      await audit(ctx.db, {
        orgId: ctx.user.orgId,
        actorId: ctx.user.id,
        action: "property.create",
        entity: "property",
        entityId: p!.id,
        after: p,
      });
      return p!;
    }),
  /** Hanya properti tanpa kamar; lantai kosong ikut terhapus. */
  delete: permit("property.manage")
    .input(z.object({ id: z.string().uuid() }))
    .mutation(async ({ ctx, input }) => {
      const [before] = await ctx.db
        .select()
        .from(properties)
        .where(and(eq(properties.id, input.id), eq(properties.orgId, ctx.user.orgId)))
        .limit(1);
      if (!before) notFound("Properti");
      try {
        await ctx.db.delete(properties).where(eq(properties.id, input.id));
      } catch (e) {
        if (isForeignKeyViolation(e))
          conflict("Properti masih memiliki kamar atau catatan keuangan");
        throw e;
      }
      await audit(ctx.db, {
        orgId: ctx.user.orgId,
        actorId: ctx.user.id,
        action: "property.delete",
        entity: "property",
        entityId: input.id,
        before,
      });
      return { ok: true };
    }),
});

export const roomsRouter = router({
  list: permit("room.list")
    .input(
      z
        .object({
          propertyId: z.string().uuid().optional(),
          status: z.enum(ROOM_STATUSES).optional(),
        })
        .default({}),
    )
    .query(({ ctx, input }) => {
      const conds = [eq(rooms.orgId, ctx.user.orgId)];
      if (input.propertyId) conds.push(eq(rooms.propertyId, input.propertyId));
      // Calon penghuni hanya melihat kamar kosong, apa pun filter yang dikirim.
      if (ctx.scope === "vacant") conds.push(eq(rooms.status, "available"));
      else if (input.status) conds.push(eq(rooms.status, input.status));
      return ctx.db
        .select()
        .from(rooms)
        .where(and(...conds))
        .orderBy(asc(rooms.number));
    }),

  create: permit("room.manage")
    .input(z.object({ propertyId: z.string().uuid(), ...roomFields }))
    .mutation(async ({ ctx, input }) => {
      const [prop] = await ctx.db
        .select()
        .from(properties)
        .where(and(eq(properties.id, input.propertyId), eq(properties.orgId, ctx.user.orgId)))
        .limit(1);
      if (!prop) notFound("Properti");
      try {
        const [r] = await ctx.db
          .insert(rooms)
          .values({ ...input, orgId: ctx.user.orgId })
          .returning();
        await audit(ctx.db, {
          orgId: ctx.user.orgId,
          actorId: ctx.user.id,
          action: "room.create",
          entity: "room",
          entityId: r!.id,
          after: r,
        });
        return r!;
      } catch (e) {
        mapDbError(e, { rooms_property_number_uq: "Nomor kamar sudah dipakai di properti ini" });
      }
    }),

  update: permit("room.manage")
    .input(
      z.object({
        id: z.string().uuid(),
        type: roomFields.type.optional(),
        priceMonthly: rupiahSchema.optional(),
        facilities: roomFields.facilities.optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const { id, ...patch } = input;
      const [before] = await ctx.db
        .select()
        .from(rooms)
        .where(and(eq(rooms.id, id), eq(rooms.orgId, ctx.user.orgId)))
        .limit(1);
      if (!before) notFound("Kamar");
      const [after] = await ctx.db.update(rooms).set(patch).where(eq(rooms.id, id)).returning();
      // Perubahan harga adalah angka keuangan: dicatat dengan nilai sebelum dan sesudah.
      await audit(ctx.db, {
        orgId: ctx.user.orgId,
        actorId: ctx.user.id,
        action: "room.update",
        entity: "room",
        entityId: id,
        before,
        after,
      });
      return after!;
    }),

  /** Status "terisi" hanya berasal dari kontrak aktif; di sini hanya kosong <-> perbaikan. */
  setStatus: permit("room.manage")
    .input(z.object({ id: z.string().uuid(), status: z.enum(["available", "maintenance"]) }))
    .mutation(async ({ ctx, input }) => {
      const [room] = await ctx.db
        .select()
        .from(rooms)
        .where(and(eq(rooms.id, input.id), eq(rooms.orgId, ctx.user.orgId)))
        .limit(1);
      if (!room) notFound("Kamar");
      const [active] = await ctx.db
        .select({ n: sql<number>`count(*)::int` })
        .from(contracts)
        .where(and(eq(contracts.roomId, input.id), eq(contracts.status, "active")));
      if ((active?.n ?? 0) > 0)
        conflict("Kamar masih punya kontrak aktif; akhiri kontrak terlebih dahulu");
      if (input.status === "maintenance" && (await pendingAgreementFor(ctx.db, input.id)))
        conflict("Kamar punya draf kontrak; batalkan draf terlebih dahulu");
      if (input.status === "maintenance" && (await openBookingFor(ctx.db, input.id)))
        conflict("Kamar sedang dipesan; batalkan pemesanannya terlebih dahulu");
      const [after] = await ctx.db
        .update(rooms)
        .set({ status: input.status })
        .where(eq(rooms.id, input.id))
        .returning();
      await audit(ctx.db, {
        orgId: ctx.user.orgId,
        actorId: ctx.user.id,
        action: "room.status",
        entity: "room",
        entityId: input.id,
        before: { status: room.status },
        after: { status: input.status },
      });
      return after!;
    }),
});
