import { z } from "zod";
import { and, asc, eq } from "drizzle-orm";
import { permit, router } from "./trpc";
import { files, properties, rooms } from "../db/schema";
import { audit } from "../audit";
import { assertOwnFile } from "../services/files";
import { badRequest, mapDbError, notFound } from "./helpers";

export const listingRouter = router({
  /** Pengaturan halaman publik tiap properti beserta kamarnya. */
  settings: permit("listing.manage").query(async ({ ctx }) => {
    const props = await ctx.db
      .select()
      .from(properties)
      .where(eq(properties.orgId, ctx.user.orgId))
      .orderBy(asc(properties.name));
    const all = await ctx.db
      .select()
      .from(rooms)
      .where(eq(rooms.orgId, ctx.user.orgId))
      .orderBy(asc(rooms.number));
    return props.map((p) => ({ ...p, rooms: all.filter((r) => r.propertyId === p.id) }));
  }),

  save: permit("listing.manage")
    .input(
      z.object({
        propertyId: z.string().uuid(),
        slug: z
          .string()
          .trim()
          .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Alamat hanya huruf kecil, angka, dan tanda hubung")
          .min(3)
          .max(60),
        published: z.boolean(),
        contactPhone: z
          .string()
          .trim()
          .regex(/^[0-9+() -]*$/, "Nomor kontak tidak valid")
          .max(30)
          .default(""),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const where = and(eq(properties.id, input.propertyId), eq(properties.orgId, ctx.user.orgId));
      const [before] = await ctx.db.select().from(properties).where(where);
      if (!before) notFound("Properti");
      try {
        const [after] = await ctx.db
          .update(properties)
          .set({
            publicSlug: input.slug,
            published: input.published,
            contactPhone: input.contactPhone,
          })
          .where(where)
          .returning();
        await audit(ctx.db, {
          orgId: ctx.user.orgId,
          actorId: ctx.user.id,
          action: "listing.save",
          entity: "property",
          entityId: before.id,
          before,
          after,
        });
        return after!;
      } catch (e) {
        mapDbError(e, { properties_public_slug_unique: "Alamat ini sudah dipakai" });
      }
    }),

  setRoomPhoto: permit("listing.manage")
    .input(z.object({ roomId: z.string().uuid(), fileId: z.string().uuid() }))
    .mutation(async ({ ctx, input }) => {
      await assertOwnFile(ctx.db, ctx.user, input.fileId);
      const [f] = await ctx.db.select().from(files).where(eq(files.id, input.fileId));
      if (!f!.mime.startsWith("image/")) badRequest("Foto harus berupa gambar");
      const [after] = await ctx.db
        .update(rooms)
        .set({ photoFileId: input.fileId })
        .where(and(eq(rooms.id, input.roomId), eq(rooms.orgId, ctx.user.orgId)))
        .returning({ id: rooms.id });
      if (!after) notFound("Kamar");
      return { ok: true };
    }),
});
