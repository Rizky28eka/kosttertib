import { z } from "zod";
import { and, asc, desc, eq, gte, lte, sql } from "drizzle-orm";
import { periodBounds } from "../services/invoicing";
import { dateSchema, periodSchema, rupiahSchema } from "@kosttertib/shared";
import { permit, router } from "./trpc";
import {
  adjustments,
  contracts,
  expenses,
  invoices,
  meterReadings,
  organizations,
  payments,
  properties,
  rooms,
} from "../db/schema";
import { audit } from "../audit";
import { applyLateFees, settle } from "../services/invoicing";
import { badRequest, conflict, mapDbError, notFound } from "./helpers";

const SETTING_KEYS = [
  "lateFeePerDay",
  "lateFeeCap",
  "electricityRate",
  "waterRate",
  "bookingDp",
  "bookingHoldHours",
] as const;

export const settingsRouter = router({
  get: permit("settings.manage").query(async ({ ctx }) => {
    const [o] = await ctx.db
      .select()
      .from(organizations)
      .where(eq(organizations.id, ctx.user.orgId));
    return Object.fromEntries(SETTING_KEYS.map((k) => [k, o![k]])) as Record<
      (typeof SETTING_KEYS)[number],
      number
    >;
  }),
  update: permit("settings.manage")
    .input(
      z.object({
        lateFeePerDay: rupiahSchema.optional(),
        lateFeeCap: rupiahSchema.optional(),
        electricityRate: rupiahSchema.optional(),
        waterRate: rupiahSchema.optional(),
        bookingDp: rupiahSchema.optional(),
        bookingHoldHours: z.number().int().min(1).max(168).optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const [before] = await ctx.db
        .select()
        .from(organizations)
        .where(eq(organizations.id, ctx.user.orgId));
      const [after] = await ctx.db
        .update(organizations)
        .set(input)
        .where(eq(organizations.id, ctx.user.orgId))
        .returning();
      const pick = (o: typeof before) => Object.fromEntries(SETTING_KEYS.map((k) => [k, o![k]]));
      await audit(ctx.db, {
        orgId: ctx.user.orgId,
        actorId: ctx.user.id,
        action: "settings.update",
        entity: "organization",
        entityId: ctx.user.orgId,
        before: pick(before),
        after: pick(after),
      });
      return pick(after);
    }),
});

export const adjustmentsRouter = router({
  list: permit("adjustment.review")
    .input(z.object({ status: z.enum(["pending", "approved", "rejected"]).optional() }).default({}))
    .query(({ ctx, input }) => {
      const conds = [eq(adjustments.orgId, ctx.user.orgId)];
      if (input.status) conds.push(eq(adjustments.status, input.status));
      return ctx.db
        .select()
        .from(adjustments)
        .where(and(...conds))
        .orderBy(desc(adjustments.createdAt));
    }),

  request: permit("adjustment.request")
    .input(
      z.object({
        invoiceId: z.string().uuid(),
        kind: z.enum(["waive_late_fee", "discount"]),
        amount: rupiahSchema.refine((n) => n > 0, "Nominal harus lebih dari 0"),
        reason: z.string().trim().min(5, "Alasan wajib diisi").max(300),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const [inv] = await ctx.db
        .select()
        .from(invoices)
        .where(and(eq(invoices.id, input.invoiceId), eq(invoices.orgId, ctx.user.orgId)))
        .limit(1);
      if (!inv) notFound("Tagihan");
      if (inv.status !== "unpaid")
        conflict("Hanya tagihan belum lunas yang bisa diberi keringanan");
      if (input.kind === "waive_late_fee" && input.amount > inv.lateFee)
        badRequest("Nominal melebihi denda yang berjalan");
      if (input.amount > inv.total) badRequest("Nominal melebihi total tagihan");
      const [a] = await ctx.db
        .insert(adjustments)
        .values({ ...input, orgId: ctx.user.orgId, requestedBy: ctx.user.id })
        .returning();
      await audit(ctx.db, {
        orgId: ctx.user.orgId,
        actorId: ctx.user.id,
        action: "adjustment.request",
        entity: "adjustment",
        entityId: a!.id,
        after: a,
      });
      return a!;
    }),

  review: permit("adjustment.review")
    .input(z.object({ id: z.string().uuid(), decision: z.enum(["approve", "reject"]) }))
    .mutation(async ({ ctx, input }) => {
      const orgId = ctx.user.orgId;
      const [before] = await ctx.db
        .select()
        .from(adjustments)
        .where(and(eq(adjustments.id, input.id), eq(adjustments.orgId, orgId)))
        .limit(1);
      if (!before) notFound("Keringanan");
      if (before.status !== "pending") conflict("Keringanan ini sudah diputuskan");
      return ctx.db.transaction(async (tx) => {
        const [after] = await tx
          .update(adjustments)
          .set({
            status: input.decision === "approve" ? "approved" : "rejected",
            decidedBy: ctx.user.id,
            decidedAt: new Date(),
          })
          .where(and(eq(adjustments.id, input.id), eq(adjustments.status, "pending")))
          .returning();
        if (!after) conflict("Keringanan ini sudah diputuskan");
        if (input.decision === "approve") {
          const [inv] = await tx
            .select()
            .from(invoices)
            .where(eq(invoices.id, before.invoiceId))
            .for("update");
          if (!inv || inv.status !== "unpaid") conflict("Tagihan sudah tidak menunggu pembayaran");
          const discount = inv.discount + before.amount;
          const total =
            inv.rent + inv.electricity + inv.water + inv.internet + inv.lateFee - discount;
          if (total < 0) badRequest("Keringanan melebihi total tagihan");
          await tx.update(invoices).set({ discount, total }).where(eq(invoices.id, inv.id));
          await settle(tx, inv.id);
        }
        await audit(tx, {
          orgId,
          actorId: ctx.user.id,
          action: `adjustment.${input.decision}`,
          entity: "adjustment",
          entityId: input.id,
          before,
          after,
        });
        return after;
      });
    }),
});

export const metersRouter = router({
  list: permit("meter.manage")
    .input(z.object({ roomId: z.string().uuid().optional() }).default({}))
    .query(({ ctx, input }) => {
      const conds = [eq(meterReadings.orgId, ctx.user.orgId)];
      if (input.roomId) conds.push(eq(meterReadings.roomId, input.roomId));
      return ctx.db
        .select()
        .from(meterReadings)
        .where(and(...conds))
        .orderBy(desc(meterReadings.period));
    }),

  /** Angka meter kumulatif tidak boleh turun dibanding periode sebelumnya. */
  record: permit("meter.manage")
    .input(
      z.object({
        roomId: z.string().uuid(),
        kind: z.enum(["electricity", "water"]),
        period: periodSchema,
        reading: z.number().int().min(0).max(100_000_000),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const orgId = ctx.user.orgId;
      const [room] = await ctx.db
        .select()
        .from(rooms)
        .where(and(eq(rooms.id, input.roomId), eq(rooms.orgId, orgId)))
        .limit(1);
      if (!room) notFound("Kamar");
      const all = await ctx.db
        .select()
        .from(meterReadings)
        .where(and(eq(meterReadings.roomId, input.roomId), eq(meterReadings.kind, input.kind)))
        .orderBy(asc(meterReadings.period));
      const prev = [...all].reverse().find((r) => r.period < input.period);
      const next = all.find((r) => r.period > input.period);
      if (prev && input.reading < prev.reading)
        badRequest(
          `Angka meter tidak boleh lebih kecil dari periode ${prev.period} (${prev.reading})`,
        );
      if (next && input.reading > next.reading)
        badRequest(
          `Angka meter tidak boleh lebih besar dari periode ${next.period} (${next.reading})`,
        );
      try {
        const [r] = await ctx.db
          .insert(meterReadings)
          .values({ ...input, orgId, recordedBy: ctx.user.id })
          .returning();
        await audit(ctx.db, {
          orgId,
          actorId: ctx.user.id,
          action: "meter.record",
          entity: "meter_reading",
          entityId: r!.id,
          after: r,
        });
        return r!;
      } catch (e) {
        mapDbError(e, { meter_room_kind_period_uq: "Angka meter periode ini sudah dicatat" });
      }
    }),
});

export const expensesRouter = router({
  list: permit("expense.manage").query(({ ctx }) =>
    ctx.db
      .select()
      .from(expenses)
      .where(eq(expenses.orgId, ctx.user.orgId))
      .orderBy(desc(expenses.spentOn)),
  ),
  create: permit("expense.manage")
    .input(
      z.object({
        propertyId: z.string().uuid(),
        roomId: z.string().uuid().optional(),
        category: z.string().trim().min(2).max(60),
        amount: rupiahSchema.refine((n) => n > 0, "Nominal harus lebih dari 0"),
        spentOn: dateSchema,
        note: z.string().trim().max(300).default(""),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const orgId = ctx.user.orgId;
      const [prop] = await ctx.db
        .select()
        .from(properties)
        .where(and(eq(properties.id, input.propertyId), eq(properties.orgId, orgId)))
        .limit(1);
      if (!prop) notFound("Properti");
      if (input.roomId) {
        const [room] = await ctx.db
          .select()
          .from(rooms)
          .where(
            and(
              eq(rooms.id, input.roomId),
              eq(rooms.orgId, orgId),
              eq(rooms.propertyId, input.propertyId),
            ),
          )
          .limit(1);
        if (!room) notFound("Kamar");
      }
      const [e] = await ctx.db
        .insert(expenses)
        .values({ ...input, roomId: input.roomId ?? null, orgId, createdBy: ctx.user.id })
        .returning();
      await audit(ctx.db, {
        orgId,
        actorId: ctx.user.id,
        action: "expense.create",
        entity: "expense",
        entityId: e!.id,
        after: e,
      });
      return e!;
    }),
  delete: permit("expense.manage")
    .input(z.object({ id: z.string().uuid() }))
    .mutation(async ({ ctx, input }) => {
      const [before] = await ctx.db
        .select()
        .from(expenses)
        .where(and(eq(expenses.id, input.id), eq(expenses.orgId, ctx.user.orgId)))
        .limit(1);
      if (!before) notFound("Pengeluaran");
      await ctx.db.delete(expenses).where(eq(expenses.id, input.id));
      await audit(ctx.db, {
        orgId: ctx.user.orgId,
        actorId: ctx.user.id,
        action: "expense.delete",
        entity: "expense",
        entityId: input.id,
        before,
      });
      return { ok: true };
    }),
});

export const reportsRouter = router({
  /**
   * Laba per kamar untuk satu bulan: pemasukan = pembayaran terkonfirmasi atas tagihan periode itu;
   * biaya langsung = pengeluaran kamar; biaya bersama properti dibagi rata ke semua kamar properti
   * (sisa pembagian bulat dibuang, jadi jumlah bisa kurang beberapa rupiah dari total).
   */
  profitByRoom: permit("report.read")
    .input(z.object({ period: periodSchema }))
    .query(async ({ ctx, input }) => {
      const orgId = ctx.user.orgId;
      const { first, last } = periodBounds(input.period);
      const roomRows = await ctx.db
        .select()
        .from(rooms)
        .where(eq(rooms.orgId, orgId))
        .orderBy(asc(rooms.number));
      const revenue = await ctx.db
        .select({
          roomId: contracts.roomId,
          sum: sql<number>`coalesce(sum(${payments.amount}), 0)::int`,
        })
        .from(payments)
        .innerJoin(invoices, eq(invoices.id, payments.invoiceId))
        .innerJoin(contracts, eq(contracts.id, invoices.contractId))
        .where(
          and(
            eq(payments.orgId, orgId),
            eq(payments.status, "confirmed"),
            eq(invoices.period, input.period),
          ),
        )
        .groupBy(contracts.roomId);
      const spent = await ctx.db
        .select()
        .from(expenses)
        .where(
          and(eq(expenses.orgId, orgId), gte(expenses.spentOn, first), lte(expenses.spentOn, last)),
        );
      const perProperty = new Map<string, number>();
      for (const r of roomRows)
        perProperty.set(r.propertyId, (perProperty.get(r.propertyId) ?? 0) + 1);
      const rows = roomRows.map((r) => {
        const rev = revenue.find((x) => x.roomId === r.id)?.sum ?? 0;
        const direct = spent.filter((e) => e.roomId === r.id).reduce((n, e) => n + e.amount, 0);
        const shared = spent
          .filter((e) => e.roomId === null && e.propertyId === r.propertyId)
          .reduce((n, e) => n + e.amount, 0);
        const share = Math.floor(shared / (perProperty.get(r.propertyId) ?? 1));
        return {
          roomId: r.id,
          number: r.number,
          revenue: rev,
          directExpenses: direct,
          sharedExpenses: share,
          profit: rev - direct - share,
        };
      });
      return {
        period: input.period,
        rows,
        totals: {
          revenue: rows.reduce((n, r) => n + r.revenue, 0),
          expenses: rows.reduce((n, r) => n + r.directExpenses + r.sharedExpenses, 0),
          profit: rows.reduce((n, r) => n + r.profit, 0),
        },
      };
    }),
});

export const lateFeeRouter = router({
  run: permit("invoice.generate")
    .input(z.object({ today: dateSchema.optional() }).default({}))
    .mutation(({ ctx, input }) =>
      applyLateFees(ctx.db, input.today ?? new Date().toISOString().slice(0, 10), {
        orgId: ctx.user.orgId,
      }),
    ),
});
