import { z } from "zod";
import { and, asc, desc, eq, inArray } from "drizzle-orm";
import { permit, router } from "./trpc";
import {
  contracts,
  organizations,
  properties,
  roomBookings,
  rooms,
  tenants,
  users,
  waitlistEntries,
} from "../db/schema";
import { managersOf, notify } from "../services/notifications";
import { audit } from "../audit";
import type { Db } from "../db/client";
import { expireBookings, OPEN_STATUSES } from "../services/bookings";
import { pendingAgreementFor } from "../services/agreements";
import { badRequest, conflict, mapDbError, notFound } from "./helpers";

const idInput = z.object({ id: z.string().uuid() });
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal tidak valid");

async function ownBooking(db: Db, orgId: string, id: string) {
  const [b] = await db
    .select()
    .from(roomBookings)
    .where(and(eq(roomBookings.id, id), eq(roomBookings.orgId, orgId)))
    .limit(1);
  if (!b) notFound("Pemesanan");
  return b;
}

export const bookingsRouter = router({
  /** Kode kos untuk dibagikan kepada calon penghuni. */
  inviteCode: permit("booking.manage").query(async ({ ctx }) => {
    const [o] = await ctx.db
      .select({ slug: organizations.slug })
      .from(organizations)
      .where(eq(organizations.id, ctx.user.orgId));
    return o!.slug;
  }),

  list: permit("booking.list").query(async ({ ctx }) => {
    await expireBookings(ctx.db, new Date(), ctx.user.orgId);
    const conds = [eq(roomBookings.orgId, ctx.user.orgId)];
    if (ctx.scope === "own") conds.push(eq(roomBookings.applicantId, ctx.user.id));
    const rows = await ctx.db
      .select({
        booking: roomBookings,
        roomNumber: rooms.number,
        applicantName: users.name,
        applicantEmail: users.email,
      })
      .from(roomBookings)
      .innerJoin(rooms, eq(rooms.id, roomBookings.roomId))
      .innerJoin(users, eq(users.id, roomBookings.applicantId))
      .where(and(...conds))
      .orderBy(desc(roomBookings.createdAt));
    return rows.map(({ booking, ...rest }) => ({ ...booking, ...rest }));
  }),

  create: permit("booking.request")
    .input(z.object({ roomId: z.string().uuid() }))
    .mutation(async ({ ctx, input }) => {
      const orgId = ctx.user.orgId;
      await expireBookings(ctx.db, new Date(), orgId);
      try {
        return await ctx.db.transaction(async (tx) => {
          // Kunci baris kamar: dua calon tidak bisa memesan bersamaan.
          const [room] = await tx
            .select()
            .from(rooms)
            .where(and(eq(rooms.id, input.roomId), eq(rooms.orgId, orgId)))
            .for("update");
          if (!room) notFound("Kamar");
          if (room.status !== "available" || (await pendingAgreementFor(tx, room.id)))
            conflict("Kamar tidak tersedia");
          const [org] = await tx.select().from(organizations).where(eq(organizations.id, orgId));
          const [b] = await tx
            .insert(roomBookings)
            .values({
              orgId,
              roomId: room.id,
              applicantId: ctx.user.id,
              dpAmount: org!.bookingDp,
              expiresAt: new Date(Date.now() + org!.bookingHoldHours * 3_600_000),
            })
            .returning();
          await audit(tx, {
            orgId,
            actorId: ctx.user.id,
            action: "booking.create",
            entity: "booking",
            entityId: b!.id,
            after: b,
          });
          await notify(tx, {
            orgId,
            userIds: await managersOf(tx, orgId),
            type: "booking",
            title: "Pemesanan baru",
            body: `Kamar ${room.number}.`,
            link: "/bookings",
            key: `booking:${b!.id}:new`,
          });
          return b!;
        });
      } catch (e) {
        mapDbError(e, {
          bookings_one_open_room: "Kamar ini baru saja dipesan orang lain",
          bookings_one_open_applicant: "Anda masih punya pemesanan yang berjalan",
        });
      }
    }),

  /** Pengelola menandai uang muka sudah diterima. */
  confirmDp: permit("booking.manage")
    .input(idInput)
    .mutation(async ({ ctx, input }) => {
      const orgId = ctx.user.orgId;
      await expireBookings(ctx.db, new Date(), orgId);
      const before = await ownBooking(ctx.db, orgId, input.id);
      const [after] = await ctx.db
        .update(roomBookings)
        .set({ status: "confirmed" })
        .where(and(eq(roomBookings.id, input.id), eq(roomBookings.status, "pending_dp")))
        .returning();
      if (!after) conflict("Pemesanan sudah tidak menunggu uang muka");
      await notify(ctx.db, {
        orgId,
        userIds: [after.applicantId],
        type: "booking",
        title: "Uang muka diterima",
        body: "Pemesanan Anda sudah dikonfirmasi.",
        link: "/bookings",
        key: `booking:${after.id}:confirmed`,
      });
      await audit(ctx.db, {
        orgId,
        actorId: ctx.user.id,
        action: "booking.confirm_dp",
        entity: "booking",
        entityId: input.id,
        before,
        after,
      });
      return after;
    }),

  /** Calon membatalkan miliknya; pengelola bisa membatalkan yang mana pun di organisasinya. */
  cancel: permit("booking.list")
    .input(idInput)
    .mutation(async ({ ctx, input }) => {
      const before = await ownBooking(ctx.db, ctx.user.orgId, input.id);
      if (ctx.scope === "own" && before.applicantId !== ctx.user.id) notFound("Pemesanan");
      // Uang muka yang sudah diterima: hangus bila calon yang batal, dikembalikan bila pihak kos.
      const dpOutcome =
        before.status === "confirmed"
          ? ctx.scope === "own"
            ? ("forfeited" as const)
            : ("refund_due" as const)
          : null;
      const [after] = await ctx.db
        .update(roomBookings)
        .set({ status: "cancelled", dpOutcome })
        .where(
          and(
            eq(roomBookings.id, input.id),
            inArray(roomBookings.status, [...OPEN_STATUSES]),
            // Status dicocokkan agar konfirmasi uang muka bersamaan tidak membuat nasib uang salah.
            eq(roomBookings.status, before.status),
          ),
        )
        .returning();
      if (!after) conflict("Pemesanan sudah selesai atau dibatalkan");
      await audit(ctx.db, {
        orgId: ctx.user.orgId,
        actorId: ctx.user.id,
        action: "booking.cancel",
        entity: "booking",
        entityId: input.id,
        before,
        after,
      });
      return after;
    }),

  /** Menjadikan pemesanan ber-DP sebagai kontrak aktif; calon penghuni menjadi penghuni. */
  convert: permit("booking.manage")
    .input(
      idInput.extend({
        startDate: date,
        endDate: date,
        dueDay: z.number().int().min(1).max(28).default(5),
        deposit: z.number().int().min(0).default(0),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const orgId = ctx.user.orgId;
      if (input.endDate <= input.startDate) badRequest("Tanggal berakhir harus setelah mulai");
      const booking = await ownBooking(ctx.db, orgId, input.id);
      try {
        return await ctx.db.transaction(async (tx) => {
          const [b] = await tx
            .select()
            .from(roomBookings)
            .where(eq(roomBookings.id, booking.id))
            .for("update");
          if (b!.status !== "confirmed") conflict("Uang muka belum diterima");
          const [room] = await tx.select().from(rooms).where(eq(rooms.id, b!.roomId)).for("update");
          if (room!.status !== "available") conflict("Kamar tidak tersedia");
          const [user] = await tx.select().from(users).where(eq(users.id, b!.applicantId));
          let [tenant] = await tx.select().from(tenants).where(eq(tenants.userId, user!.id));
          tenant ??= (
            await tx
              .insert(tenants)
              .values({ orgId, userId: user!.id, name: user!.name })
              .returning()
          )[0]!;
          const [c] = await tx
            .insert(contracts)
            .values({
              orgId,
              roomId: room!.id,
              tenantId: tenant.id,
              startDate: input.startDate,
              endDate: input.endDate,
              dueDay: input.dueDay,
              rent: room!.priceMonthly,
              deposit: input.deposit,
            })
            .returning();
          await tx.update(rooms).set({ status: "occupied" }).where(eq(rooms.id, room!.id));
          await tx.update(users).set({ role: "tenant" }).where(eq(users.id, user!.id));
          await tx
            .update(roomBookings)
            .set({ status: "converted", contractId: c!.id })
            .where(eq(roomBookings.id, b!.id));
          await tx.delete(waitlistEntries).where(eq(waitlistEntries.applicantId, user!.id));
          await audit(tx, {
            orgId,
            actorId: ctx.user.id,
            action: "booking.convert",
            entity: "booking",
            entityId: b!.id,
            before: b,
            after: { contractId: c!.id, role: "tenant" },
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

  /** Antrean per properti, berurut prioritas lalu waktu; posisi dihitung dari seluruh antrean. */
  waitlist: permit("booking.list").query(async ({ ctx }) => {
    const rows = await ctx.db
      .select({
        entry: waitlistEntries,
        propertyName: properties.name,
        applicantName: users.name,
        applicantEmail: users.email,
      })
      .from(waitlistEntries)
      .innerJoin(properties, eq(properties.id, waitlistEntries.propertyId))
      .innerJoin(users, eq(users.id, waitlistEntries.applicantId))
      .where(eq(waitlistEntries.orgId, ctx.user.orgId))
      .orderBy(desc(waitlistEntries.priority), asc(waitlistEntries.createdAt));
    const seen = new Map<string, number>();
    const ranked = rows.map(({ entry, ...rest }) => {
      const position = (seen.get(entry.propertyId) ?? 0) + 1;
      seen.set(entry.propertyId, position);
      return { ...entry, ...rest, position };
    });
    return ctx.scope === "own" ? ranked.filter((e) => e.applicantId === ctx.user.id) : ranked;
  }),

  setPriority: permit("booking.manage")
    .input(idInput.extend({ priority: z.number().int().min(0).max(10) }))
    .mutation(async ({ ctx, input }) => {
      const [after] = await ctx.db
        .update(waitlistEntries)
        .set({ priority: input.priority })
        .where(and(eq(waitlistEntries.id, input.id), eq(waitlistEntries.orgId, ctx.user.orgId)))
        .returning();
      if (!after) notFound("Antrean");
      await audit(ctx.db, {
        orgId: ctx.user.orgId,
        actorId: ctx.user.id,
        action: "waitlist.priority",
        entity: "waitlist",
        entityId: after.id,
        after: { priority: after.priority },
      });
      return after;
    }),

  /** Pengelola menawarkan kamar kosong kepada pengantre; menjadi pemesanan menunggu uang muka. */
  offer: permit("booking.manage")
    .input(z.object({ entryId: z.string().uuid(), roomId: z.string().uuid() }))
    .mutation(async ({ ctx, input }) => {
      const orgId = ctx.user.orgId;
      await expireBookings(ctx.db, new Date(), orgId);
      try {
        return await ctx.db.transaction(async (tx) => {
          const [entry] = await tx
            .select()
            .from(waitlistEntries)
            .where(and(eq(waitlistEntries.id, input.entryId), eq(waitlistEntries.orgId, orgId)))
            .for("update");
          if (!entry) notFound("Antrean");
          const [room] = await tx
            .select()
            .from(rooms)
            .where(and(eq(rooms.id, input.roomId), eq(rooms.orgId, orgId)))
            .for("update");
          if (!room || room.propertyId !== entry.propertyId) notFound("Kamar di properti ini");
          if (room.status !== "available" || (await pendingAgreementFor(tx, room.id)))
            conflict("Kamar tidak tersedia");
          const [org] = await tx.select().from(organizations).where(eq(organizations.id, orgId));
          const [b] = await tx
            .insert(roomBookings)
            .values({
              orgId,
              roomId: room.id,
              applicantId: entry.applicantId,
              dpAmount: org!.bookingDp,
              expiresAt: new Date(Date.now() + org!.bookingHoldHours * 3_600_000),
            })
            .returning();
          await tx.delete(waitlistEntries).where(eq(waitlistEntries.id, entry.id));
          await audit(tx, {
            orgId,
            actorId: ctx.user.id,
            action: "booking.offer",
            entity: "booking",
            entityId: b!.id,
            after: b,
          });
          await notify(tx, {
            orgId,
            userIds: [entry.applicantId],
            type: "booking",
            title: "Kamar ditawarkan untuk Anda",
            body: `Kamar ${room.number}. Bayar uang muka sebelum tenggat.`,
            link: "/bookings",
            key: `booking:${b!.id}:offer`,
          });
          return b!;
        });
      } catch (e) {
        mapDbError(e, {
          bookings_one_open_room: "Kamar ini sedang dipesan",
          bookings_one_open_applicant: "Calon ini masih punya pemesanan berjalan",
        });
      }
    }),

  joinWaitlist: permit("booking.request")
    .input(z.object({ propertyId: z.string().uuid() }))
    .mutation(async ({ ctx, input }) => {
      const [p] = await ctx.db
        .select({ id: properties.id })
        .from(properties)
        .where(and(eq(properties.id, input.propertyId), eq(properties.orgId, ctx.user.orgId)))
        .limit(1);
      if (!p) notFound("Properti");
      try {
        const [entry] = await ctx.db
          .insert(waitlistEntries)
          .values({ orgId: ctx.user.orgId, propertyId: p.id, applicantId: ctx.user.id })
          .returning();
        return entry!;
      } catch (e) {
        mapDbError(e, { waitlist_property_applicant_uq: "Anda sudah ada di daftar tunggu ini" });
      }
    }),

  leaveWaitlist: permit("booking.list")
    .input(idInput)
    .mutation(async ({ ctx, input }) => {
      const conds = [eq(waitlistEntries.id, input.id), eq(waitlistEntries.orgId, ctx.user.orgId)];
      if (ctx.scope === "own") conds.push(eq(waitlistEntries.applicantId, ctx.user.id));
      const gone = await ctx.db
        .delete(waitlistEntries)
        .where(and(...conds))
        .returning({ id: waitlistEntries.id });
      if (gone.length === 0) notFound("Antrean");
      return { ok: true };
    }),
});
