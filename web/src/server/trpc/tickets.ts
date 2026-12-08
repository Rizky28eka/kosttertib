import { z } from "zod";
import { and, desc, eq } from "drizzle-orm";
import { TICKET_CATEGORIES, TICKET_STATUSES, TICKET_TRANSITIONS } from "@kosttertib/shared";
import { permit, router } from "./trpc";
import { announcements, auditLogs, contracts, tickets, users } from "../db/schema";
import { audit } from "../audit";
import { managersOf, notify } from "../services/notifications";
import { assertOwnFile } from "../services/files";
import { badRequest, notFound, tenantIdOf } from "./helpers";

export const ticketsRouter = router({
  list: permit("ticket.list")
    .input(z.object({ status: z.enum(TICKET_STATUSES).optional() }).default({}))
    .query(({ ctx, input }) => {
      const conds = [eq(tickets.orgId, ctx.user.orgId)];
      if (input.status) conds.push(eq(tickets.status, input.status));
      // Cakupan dipaksa di server: penghuni = miliknya, teknisi = yang ditugaskan.
      if (ctx.scope === "own") conds.push(eq(tickets.createdBy, ctx.user.id));
      if (ctx.scope === "assigned") conds.push(eq(tickets.assignedTo, ctx.user.id));
      return ctx.db
        .select()
        .from(tickets)
        .where(and(...conds))
        .orderBy(desc(tickets.createdAt));
    }),

  create: permit("ticket.create")
    .input(
      z.object({
        title: z.string().trim().min(3).max(160),
        description: z.string().trim().max(2000).default(""),
        category: z.enum(TICKET_CATEGORIES).default("other"),
        photoFileId: z.string().uuid().optional(),
        /** Hanya dipakai pengelola; penghuni selalu memakai kamar kontrak aktifnya. */
        roomId: z.string().uuid().optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const orgId = ctx.user.orgId;
      let roomId: string | null = null;
      if (ctx.scope === "own") {
        const tid = await tenantIdOf(ctx.db, ctx.user.id);
        const [c] = tid
          ? await ctx.db
              .select({ roomId: contracts.roomId })
              .from(contracts)
              .where(and(eq(contracts.tenantId, tid), eq(contracts.status, "active")))
              .limit(1)
          : [];
        if (!c) badRequest("Anda belum punya kontrak aktif, sehingga belum bisa membuat tiket");
        roomId = c.roomId;
      } else {
        roomId = input.roomId ?? null;
      }
      if (input.photoFileId) await assertOwnFile(ctx.db, ctx.user, input.photoFileId);
      const [t] = await ctx.db
        .insert(tickets)
        .values({
          orgId,
          roomId,
          createdBy: ctx.user.id,
          title: input.title,
          description: input.description,
          category: input.category,
          photoFileId: input.photoFileId ?? null,
        })
        .returning();
      await audit(ctx.db, {
        orgId,
        actorId: ctx.user.id,
        action: "ticket.create",
        entity: "ticket",
        entityId: t!.id,
        after: t,
      });
      await notify(ctx.db, {
        orgId,
        userIds: (await managersOf(ctx.db, orgId)).filter((id) => id !== ctx.user.id),
        type: "ticket",
        title: "Keluhan baru",
        body: t!.title,
        link: "/tickets",
        key: `ticket:${t!.id}:new`,
      });
      return t!;
    }),

  assign: permit("ticket.assign")
    .input(z.object({ id: z.string().uuid(), technicianId: z.string().uuid() }))
    .mutation(async ({ ctx, input }) => {
      const orgId = ctx.user.orgId;
      const [before] = await ctx.db
        .select()
        .from(tickets)
        .where(and(eq(tickets.id, input.id), eq(tickets.orgId, orgId)))
        .limit(1);
      if (!before) notFound("Tiket");
      const [tech] = await ctx.db
        .select({ id: users.id })
        .from(users)
        .where(
          and(
            eq(users.id, input.technicianId),
            eq(users.orgId, orgId),
            eq(users.role, "technician"),
            eq(users.active, true),
          ),
        )
        .limit(1);
      if (!tech) badRequest("Teknisi tidak valid");
      const [after] = await ctx.db
        .update(tickets)
        .set({ assignedTo: tech.id })
        .where(eq(tickets.id, input.id))
        .returning();
      await audit(ctx.db, {
        orgId,
        actorId: ctx.user.id,
        action: "ticket.assign",
        entity: "ticket",
        entityId: input.id,
        before: { assignedTo: before.assignedTo },
        after: { assignedTo: tech.id },
      });
      await notify(ctx.db, {
        orgId,
        userIds: [tech.id],
        type: "ticket",
        title: "Anda mendapat tugas",
        body: before.title,
        link: "/tickets",
        key: `ticket:${input.id}:assign`,
      });
      return after!;
    }),

  updateStatus: permit("ticket.updateStatus")
    .input(z.object({ id: z.string().uuid(), status: z.enum(TICKET_STATUSES) }))
    .mutation(async ({ ctx, input }) => {
      const orgId = ctx.user.orgId;
      const conds = [eq(tickets.id, input.id), eq(tickets.orgId, orgId)];
      // Teknisi hanya bisa menyentuh tiket yang ditugaskan kepadanya; selain itu dijawab "tidak ditemukan".
      if (ctx.scope === "assigned") conds.push(eq(tickets.assignedTo, ctx.user.id));
      const [before] = await ctx.db
        .select()
        .from(tickets)
        .where(and(...conds))
        .limit(1);
      if (!before) notFound("Tiket");
      if (!TICKET_TRANSITIONS[before.status].includes(input.status)) {
        badRequest(`Status tidak bisa berubah dari ${before.status} ke ${input.status}`);
      }
      if (input.status === "in_progress" && !before.assignedTo)
        badRequest("Tugaskan teknisi sebelum tiket dikerjakan");
      const [after] = await ctx.db
        .update(tickets)
        .set({ status: input.status, resolvedAt: input.status === "done" ? new Date() : null })
        .where(eq(tickets.id, input.id))
        .returning();
      await audit(ctx.db, {
        orgId,
        actorId: ctx.user.id,
        action: "ticket.status",
        entity: "ticket",
        entityId: input.id,
        before: { status: before.status },
        after: { status: input.status },
      });
      await notify(ctx.db, {
        orgId,
        userIds: before.createdBy === ctx.user.id ? [] : [before.createdBy],
        type: "ticket",
        title: input.status === "done" ? "Keluhan selesai" : "Keluhan diperbarui",
        body: before.title,
        link: "/tickets",
        key: `ticket:${input.id}:${input.status}`,
      });
      return after!;
    }),
});

export const announcementsRouter = router({
  list: permit("announcement.list").query(({ ctx }) =>
    ctx.db
      .select()
      .from(announcements)
      .where(eq(announcements.orgId, ctx.user.orgId))
      .orderBy(desc(announcements.pinned), desc(announcements.createdAt)),
  ),

  create: permit("announcement.manage")
    .input(
      z.object({
        kind: z.enum(["announcement", "rule"]).default("announcement"),
        title: z.string().trim().min(3).max(160),
        body: z.string().trim().min(1).max(5000),
        pinned: z.boolean().default(false),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const [a] = await ctx.db
        .insert(announcements)
        .values({ ...input, orgId: ctx.user.orgId, createdBy: ctx.user.id })
        .returning();
      await audit(ctx.db, {
        orgId: ctx.user.orgId,
        actorId: ctx.user.id,
        action: "announcement.create",
        entity: "announcement",
        entityId: a!.id,
        after: a,
      });
      const residents = await ctx.db
        .select({ id: users.id })
        .from(users)
        .where(
          and(eq(users.orgId, ctx.user.orgId), eq(users.role, "tenant"), eq(users.active, true)),
        );
      await notify(ctx.db, {
        orgId: ctx.user.orgId,
        userIds: residents.map((r) => r.id),
        type: "announcement",
        title: a!.title,
        body: a!.body.slice(0, 200),
        link: "/announcements",
        key: `announcement:${a!.id}`,
      });
      return a!;
    }),

  delete: permit("announcement.manage")
    .input(z.object({ id: z.string().uuid() }))
    .mutation(async ({ ctx, input }) => {
      const [before] = await ctx.db
        .select()
        .from(announcements)
        .where(and(eq(announcements.id, input.id), eq(announcements.orgId, ctx.user.orgId)))
        .limit(1);
      if (!before) notFound("Pengumuman");
      await ctx.db.delete(announcements).where(eq(announcements.id, input.id));
      await audit(ctx.db, {
        orgId: ctx.user.orgId,
        actorId: ctx.user.id,
        action: "announcement.delete",
        entity: "announcement",
        entityId: input.id,
        before,
      });
      return { ok: true };
    }),
});

export const auditRouter = router({
  list: permit("audit.read")
    .input(z.object({ limit: z.number().int().min(1).max(200).default(50) }).default({ limit: 50 }))
    .query(({ ctx, input }) =>
      ctx.db
        .select()
        .from(auditLogs)
        .where(eq(auditLogs.orgId, ctx.user.orgId))
        .orderBy(desc(auditLogs.id))
        .limit(input.limit),
    ),
});
