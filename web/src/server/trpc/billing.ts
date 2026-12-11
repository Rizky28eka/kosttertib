import { z } from "zod";
import { and, desc, eq } from "drizzle-orm";
import { PAYMENT_METHODS, periodSchema, rupiahSchema } from "@kosttertib/shared";
import { permit, router } from "./trpc";
import { contracts, invoices, paymentIntents, payments, rooms, tenants } from "../db/schema";
import { audit } from "../audit";
import type { Db } from "../db/client";
import { confirmedSum, generateMonthlyInvoices, settle } from "../services/invoicing";
import { managersOf, notify, residentOf } from "../services/notifications";
import { assertOwnFile } from "../services/files";
import { createIntent, onlineMode, simulateSettlement } from "../services/online-payment";
import { VA_BANKS } from "../integrations/midtrans";
import { badRequest, conflict, notFound, tenantIdOf } from "./helpers";

export const invoicesRouter = router({
  list: permit("invoice.list")
    .input(
      z
        .object({
          period: periodSchema.optional(),
          status: z.enum(["unpaid", "paid", "cancelled"]).optional(),
        })
        .default({}),
    )
    .query(async ({ ctx, input }) => {
      const conds = [eq(invoices.orgId, ctx.user.orgId)];
      if (input.period) conds.push(eq(invoices.period, input.period));
      if (input.status) conds.push(eq(invoices.status, input.status));
      if (ctx.scope === "own") {
        const tid = await tenantIdOf(ctx.db, ctx.user.id);
        if (!tid) return [];
        conds.push(eq(contracts.tenantId, tid));
      }
      return ctx.db
        .select({ invoice: invoices, roomNumber: rooms.number, tenantName: tenants.name })
        .from(invoices)
        .innerJoin(contracts, eq(contracts.id, invoices.contractId))
        .innerJoin(rooms, eq(rooms.id, contracts.roomId))
        .innerJoin(tenants, eq(tenants.id, contracts.tenantId))
        .where(and(...conds))
        .orderBy(desc(invoices.period), desc(invoices.createdAt));
    }),

  /** Pemicu manual; pekerjaan terjadwal memanggil fungsi yang sama dan keduanya idempoten. */
  generate: permit("invoice.generate")
    .input(z.object({ period: periodSchema }))
    .mutation(({ ctx, input }) =>
      generateMonthlyInvoices(ctx.db, input.period, {
        orgId: ctx.user.orgId,
        actorId: ctx.user.id,
      }),
    ),
});

/** Mengunci tagihan lalu memastikan pembayaran ini tidak membuatnya terbayar berlebih. */
async function assertPayable(
  tx: Parameters<Parameters<Db["transaction"]>[0]>[0],
  invoiceId: string,
  amount: number,
) {
  const [inv] = await tx.select().from(invoices).where(eq(invoices.id, invoiceId)).for("update");
  if (!inv || inv.status !== "unpaid") conflict("Tagihan ini sudah tidak menunggu pembayaran");
  if (amount > inv.total - (await confirmedSum(tx, invoiceId)))
    conflict("Nominal melebihi sisa tagihan; tolak pembayaran ini");
}

/** Tagihan harus ada di organisasi pelaku dan, untuk penghuni, miliknya sendiri. */
async function assertInvoiceAccess(
  ctx: { db: Db; user: { id: string; orgId: string }; scope: string },
  invoiceId: string,
) {
  const [row] = await ctx.db
    .select({ tenantId: contracts.tenantId })
    .from(invoices)
    .innerJoin(contracts, eq(contracts.id, invoices.contractId))
    .where(and(eq(invoices.id, invoiceId), eq(invoices.orgId, ctx.user.orgId)))
    .limit(1);
  if (!row) notFound("Tagihan");
  if (ctx.scope === "own" && row.tenantId !== (await tenantIdOf(ctx.db, ctx.user.id)))
    notFound("Tagihan");
}

export const paymentsRouter = router({
  onlineMode: permit("payment.submit").query(() => onlineMode()),

  createQris: permit("payment.submit")
    .input(z.object({ invoiceId: z.string().uuid() }))
    .mutation(async ({ ctx, input }) => {
      await assertInvoiceAccess(ctx, input.invoiceId);
      return createIntent(ctx.db, {
        invoiceId: input.invoiceId,
        orgId: ctx.user.orgId,
        actorId: ctx.user.id,
        method: "qris",
      });
    }),

  createVa: permit("payment.submit")
    .input(z.object({ invoiceId: z.string().uuid(), bank: z.enum(VA_BANKS) }))
    .mutation(async ({ ctx, input }) => {
      await assertInvoiceAccess(ctx, input.invoiceId);
      return createIntent(ctx.db, {
        invoiceId: input.invoiceId,
        orgId: ctx.user.orgId,
        actorId: ctx.user.id,
        method: "va",
        bank: input.bank,
      });
    }),

  /** Hanya pada mode simulasi: "membayar" kode QRIS tiruan. */
  simulateQris: permit("payment.submit")
    .input(z.object({ id: z.string().uuid() }))
    .mutation(async ({ ctx, input }) => {
      const [intent] = await ctx.db
        .select()
        .from(paymentIntents)
        .where(and(eq(paymentIntents.id, input.id), eq(paymentIntents.orgId, ctx.user.orgId)))
        .limit(1);
      if (!intent) notFound("Transaksi");
      await assertInvoiceAccess(ctx, intent.invoiceId);
      return simulateSettlement(ctx.db, intent);
    }),

  list: permit("payment.list")
    .input(
      z
        .object({
          invoiceId: z.string().uuid().optional(),
          status: z.enum(["pending", "confirmed", "rejected"]).optional(),
        })
        .default({}),
    )
    .query(async ({ ctx, input }) => {
      const conds = [eq(payments.orgId, ctx.user.orgId)];
      if (input.invoiceId) conds.push(eq(payments.invoiceId, input.invoiceId));
      if (input.status) conds.push(eq(payments.status, input.status));
      if (ctx.scope === "own") {
        const tid = await tenantIdOf(ctx.db, ctx.user.id);
        if (!tid) return [];
        conds.push(eq(contracts.tenantId, tid));
      }
      return ctx.db
        .select({ payment: payments, period: invoices.period, roomNumber: rooms.number })
        .from(payments)
        .innerJoin(invoices, eq(invoices.id, payments.invoiceId))
        .innerJoin(contracts, eq(contracts.id, invoices.contractId))
        .innerJoin(rooms, eq(rooms.id, contracts.roomId))
        .where(and(...conds))
        .orderBy(desc(payments.createdAt));
    }),

  /**
   * Pengajuan pembayaran dengan bukti. Penghuni hanya untuk tagihannya sendiri.
   * Pencocokan otomatis: nominal sama persis dengan sisa tagihan ditandai `autoMatched`
   * agar pengelola bisa memverifikasi cepat (belum ada konfirmasi otomatis dari bank).
   */
  submit: permit("payment.submit")
    .input(
      z.object({
        invoiceId: z.string().uuid(),
        amount: rupiahSchema.refine((n) => n > 0, "Nominal harus lebih dari 0"),
        method: z.enum(PAYMENT_METHODS).default("transfer"),
        proofFileId: z.string().uuid().optional(),
        note: z.string().trim().max(300).default(""),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const orgId = ctx.user.orgId;
      const [row] = await ctx.db
        .select({ invoice: invoices, tenantId: contracts.tenantId })
        .from(invoices)
        .innerJoin(contracts, eq(contracts.id, invoices.contractId))
        .where(and(eq(invoices.id, input.invoiceId), eq(invoices.orgId, orgId)))
        .limit(1);
      // Tagihan milik orang lain dijawab "tidak ditemukan", bukan "dilarang", agar tidak bocor.
      if (!row) notFound("Tagihan");
      if (ctx.scope === "own" && row.tenantId !== (await tenantIdOf(ctx.db, ctx.user.id)))
        notFound("Tagihan");
      if (row.invoice.status !== "unpaid") conflict("Tagihan ini tidak menunggu pembayaran");
      if (input.method === "transfer" && !input.proofFileId)
        badRequest("Bukti transfer wajib diunggah");
      if (input.proofFileId) await assertOwnFile(ctx.db, ctx.user, input.proofFileId);

      const remaining = row.invoice.total - (await confirmedSum(ctx.db, input.invoiceId));
      if (input.amount > remaining) badRequest(`Nominal melebihi sisa tagihan (${remaining})`);

      // Pengelola yang mencatat tunai langsung terkonfirmasi; penghuni selalu menunggu verifikasi.
      const direct = ctx.scope === "all" && input.method === "cash";
      return ctx.db.transaction(async (tx) => {
        // Pencatatan tunai langsung melunasi, jadi sisa tagihan diperiksa ulang saat terkunci.
        if (direct) await assertPayable(tx, input.invoiceId, input.amount);
        const [p] = await tx
          .insert(payments)
          .values({
            orgId,
            invoiceId: input.invoiceId,
            amount: input.amount,
            method: input.method,
            proofFileId: input.proofFileId ?? null,
            note: input.note,
            autoMatched: input.amount === remaining,
            submittedBy: ctx.user.id,
            status: direct ? "confirmed" : "pending",
            reviewedBy: direct ? ctx.user.id : null,
            reviewedAt: direct ? new Date() : null,
          })
          .returning();
        if (direct) await settle(tx, input.invoiceId);
        await notify(tx, {
          orgId,
          userIds: direct
            ? [await residentOf(tx, row.invoice.contractId)]
            : await managersOf(tx, orgId),
          type: "payment",
          title: direct ? "Pembayaran diterima" : "Bukti bayar menunggu pemeriksaan",
          body: `Tagihan periode ${row.invoice.period}.`,
          link: "/payments",
          key: `payment:${p!.id}:${p!.status}`,
        });
        await audit(tx, {
          orgId,
          actorId: ctx.user.id,
          action: "payment.submit",
          entity: "payment",
          entityId: p!.id,
          after: p,
        });
        return p!;
      });
    }),

  review: permit("payment.review")
    .input(
      z
        .object({
          id: z.string().uuid(),
          decision: z.enum(["confirm", "reject"]),
          note: z.string().trim().max(300).default(""),
        })
        .refine((v) => v.decision === "confirm" || v.note.length > 0, {
          message: "Alasan penolakan wajib diisi",
          path: ["note"],
        }),
    )
    .mutation(async ({ ctx, input }) => {
      const orgId = ctx.user.orgId;
      const [before] = await ctx.db
        .select()
        .from(payments)
        .where(and(eq(payments.id, input.id), eq(payments.orgId, orgId)))
        .limit(1);
      if (!before) notFound("Pembayaran");
      if (before.status !== "pending") conflict("Pembayaran ini sudah diproses");
      return ctx.db.transaction(async (tx) => {
        if (input.decision === "confirm") await assertPayable(tx, before.invoiceId, before.amount);
        const [after] = await tx
          .update(payments)
          .set({
            status: input.decision === "confirm" ? "confirmed" : "rejected",
            reviewedBy: ctx.user.id,
            reviewedAt: new Date(),
            note: input.note || before.note,
          })
          .where(and(eq(payments.id, input.id), eq(payments.status, "pending")))
          .returning();
        if (!after) conflict("Pembayaran ini sudah diproses");
        if (input.decision === "confirm") await settle(tx, before.invoiceId);
        const [inv] = await tx.select().from(invoices).where(eq(invoices.id, before.invoiceId));
        await notify(tx, {
          orgId,
          userIds: [await residentOf(tx, inv!.contractId)],
          type: "payment",
          title: input.decision === "confirm" ? "Pembayaran diterima" : "Pembayaran ditolak",
          body:
            input.decision === "confirm"
              ? `Tagihan periode ${inv!.period}.`
              : `Tagihan periode ${inv!.period}. Alasan: ${input.note}`,
          link: "/payments",
          key: `payment:${input.id}:${after.status}`,
        });
        await audit(tx, {
          orgId,
          actorId: ctx.user.id,
          action: `payment.${input.decision}`,
          entity: "payment",
          entityId: input.id,
          before,
          after,
        });
        return after;
      });
    }),
});
