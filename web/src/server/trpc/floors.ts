import { z } from "zod";
import { and, asc, eq, inArray } from "drizzle-orm";
import { FLOOR_GRID } from "@kosttertib/shared";
import { permit, router } from "./trpc";
import { floors, properties, rooms } from "../db/schema";
import { audit } from "../audit";
import type { Db } from "../db/client";
import { badRequest, conflict, mapDbError, notFound } from "./helpers";

async function ownFloor(db: Db, orgId: string, id: string) {
  const [floor] = await db
    .select()
    .from(floors)
    .where(and(eq(floors.id, id), eq(floors.orgId, orgId)))
    .limit(1);
  if (!floor) notFound("Lantai");
  return floor;
}

const cell = (c: { x: number; y: number }) => `${c.x}:${c.y}`;

export const floorsRouter = router({
  /** Lantai satu properti beserta kamar di denah dan angka okupansinya. */
  list: permit("room.manage")
    .input(z.object({ propertyId: z.string().uuid() }))
    .query(async ({ ctx, input }) => {
      const list = await ctx.db
        .select()
        .from(floors)
        .where(and(eq(floors.propertyId, input.propertyId), eq(floors.orgId, ctx.user.orgId)))
        .orderBy(asc(floors.number));
      if (list.length === 0) return [];
      const placed = await ctx.db
        .select()
        .from(rooms)
        .where(
          inArray(
            rooms.floorId,
            list.map((f) => f.id),
          ),
        )
        .orderBy(asc(rooms.gridY), asc(rooms.gridX));
      return list.map((f) => {
        const mine = placed.filter((r) => r.floorId === f.id);
        return {
          id: f.id,
          number: f.number,
          name: f.name,
          total: mine.length,
          occupied: mine.filter((r) => r.status === "occupied").length,
          rooms: mine.map((r) => ({
            id: r.id,
            number: r.number,
            status: r.status,
            x: r.gridX!,
            y: r.gridY!,
          })),
        };
      });
    }),

  create: permit("room.manage")
    .input(
      z.object({
        propertyId: z.string().uuid(),
        number: z.number().int().min(-5).max(100),
        name: z.string().trim().min(1).max(60),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const [prop] = await ctx.db
        .select({ id: properties.id })
        .from(properties)
        .where(and(eq(properties.id, input.propertyId), eq(properties.orgId, ctx.user.orgId)))
        .limit(1);
      if (!prop) notFound("Properti");
      try {
        const [f] = await ctx.db
          .insert(floors)
          .values({ ...input, orgId: ctx.user.orgId })
          .returning();
        await audit(ctx.db, {
          orgId: ctx.user.orgId,
          actorId: ctx.user.id,
          action: "floor.create",
          entity: "floor",
          entityId: f!.id,
          after: f,
        });
        return f!;
      } catch (e) {
        mapDbError(e, { floors_property_number_uq: "Nomor lantai sudah ada di properti ini" });
      }
    }),

  delete: permit("room.manage")
    .input(z.object({ id: z.string().uuid() }))
    .mutation(async ({ ctx, input }) => {
      const before = await ownFloor(ctx.db, ctx.user.orgId, input.id);
      const [used] = await ctx.db
        .select({ id: rooms.id })
        .from(rooms)
        .where(eq(rooms.floorId, input.id))
        .limit(1);
      if (used) conflict("Keluarkan semua kamar dari denah sebelum menghapus lantai");
      await ctx.db.delete(floors).where(eq(floors.id, input.id));
      await audit(ctx.db, {
        orgId: ctx.user.orgId,
        actorId: ctx.user.id,
        action: "floor.delete",
        entity: "floor",
        entityId: input.id,
        before,
      });
      return { ok: true };
    }),

  /** Mengganti seluruh denah satu lantai secara atomik. */
  saveLayout: permit("room.manage")
    .input(
      z.object({
        floorId: z.string().uuid(),
        rooms: z
          .array(
            z.object({
              roomId: z.string().uuid(),
              x: z
                .number()
                .int()
                .min(0)
                .max(FLOOR_GRID.cols - 1),
              y: z
                .number()
                .int()
                .min(0)
                .max(FLOOR_GRID.rows - 1),
            }),
          )
          .max(FLOOR_GRID.cols * FLOOR_GRID.rows),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const floor = await ownFloor(ctx.db, ctx.user.orgId, input.floorId);
      const ids = input.rooms.map((r) => r.roomId);
      if (new Set(ids).size !== ids.length) badRequest("Satu kamar hanya boleh muncul sekali");
      if (new Set(input.rooms.map(cell)).size !== input.rooms.length)
        conflict("Dua kamar tidak boleh menempati sel yang sama");

      await ctx.db.transaction(async (tx) => {
        if (ids.length > 0) {
          const valid = await tx
            .select({ id: rooms.id })
            .from(rooms)
            .where(
              and(
                inArray(rooms.id, ids),
                eq(rooms.orgId, ctx.user.orgId),
                eq(rooms.propertyId, floor.propertyId),
              ),
            );
          if (valid.length !== ids.length) notFound("Kamar di properti ini");
        }
        const before = await tx
          .select({ roomId: rooms.id, x: rooms.gridX, y: rooms.gridY })
          .from(rooms)
          .where(eq(rooms.floorId, floor.id));
        // Kosongkan dulu agar menukar posisi tidak bentrok dengan indeks unik.
        await tx
          .update(rooms)
          .set({ floorId: null, gridX: null, gridY: null })
          .where(eq(rooms.floorId, floor.id));
        for (const r of input.rooms)
          await tx
            .update(rooms)
            .set({ floorId: floor.id, gridX: r.x, gridY: r.y })
            .where(eq(rooms.id, r.roomId));
        await audit(tx, {
          orgId: ctx.user.orgId,
          actorId: ctx.user.id,
          action: "floor.layout",
          entity: "floor",
          entityId: floor.id,
          before,
          after: input.rooms,
        });
      });
      return { ok: true };
    }),
});
