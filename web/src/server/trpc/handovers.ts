import { z } from "zod";
import { and, desc, eq, isNull, sql } from "drizzle-orm";
import { HANDOVER_CONDITIONS, rupiahSchema, type HandoverItem } from "@kosttertib/shared";
import { permit, router } from "./trpc";
import { contracts, handovers, rooms, tenants } from "../db/schema";
import { notify, residentOf } from "../services/notifications";
import { audit } from "../audit";
import { assertOwnFile } from "../services/files";
import { badRequest, conflict, notFound, tenantIdOf } from "./helpers";

const itemSchema = z.object({
  name: z.string().trim().min(1, "Nama barang wajib diisi").max(80),
  condition: z.enum(HANDOVER_CONDITIONS),
  note: z.string().trim().max(300).default(""),
  photoIds: z.array(z.string().uuid()).max(5, "Maksimal 5 foto per barang").default([]),
});

const SEVERITY = { good: 0, damaged: 1, missing: 2 } as const;
const key = (name: string) => name.toLocaleLowerCase("id");

/** Ada barang yang kondisinya memburuk dibanding saat masuk. */
function hasNewDamage(before: HandoverItem[], after: HandoverItem[]) {
  const was = new Map(before.map((i) => [key(i.name), SEVERITY[i.condition]]));
  return after.some((i) => {
    const old = was.get(key(i.name));
    return old !== undefined && SEVERITY[i.condition] > old;
  });
}

export const handoversRouter = router({
  list: permit("handover.list").query(async ({ ctx }) => {
    const conds = [eq(handovers.orgId, ctx.user.orgId)];
    if (ctx.scope === "own") {
      const tid = await tenantIdOf(ctx.db, ctx.user.id);
      if (!tid) return [];
      conds.push(eq(contracts.tenantId, tid));
    }
    const rows = await ctx.db
      .select({ handover: handovers, roomNumber: rooms.number, tenantName: tenants.name })
      .from(handovers)
      .innerJoin(contracts, eq(contracts.id, handovers.contractId))
      .innerJoin(rooms, eq(rooms.id, contracts.roomId))
      .innerJoin(tenants, eq(tenants.id, contracts.tenantId))
      .where(and(...conds))
      .orderBy(desc(handovers.createdAt));
    return rows.map((r) => ({
      ...r.handover,
      roomNumber: r.roomNumber,
      tenantName: r.tenantName,
    }));
  }),

  /** Membuat atau menyunting draf serah terima. */
  save: permit("handover.manage")
    .input(
      z.object({
        contractId: z.string().uuid(),
        type: z.enum(["checkin", "checkout"]),
        items: z.array(itemSchema).min(1, "Isi minimal satu barang").max(50),
        deductionAmount: rupiahSchema.default(0),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const orgId = ctx.user.orgId;
      const [contract] = await ctx.db
        .select()
        .from(contracts)
        .where(and(eq(contracts.id, input.contractId), eq(contracts.orgId, orgId)))
        .limit(1);
      if (!contract) notFound("Kontrak");
      if (contract.status !== "active") conflict("Kontrak sudah berakhir");

      const names = input.items.map((i) => key(i.name));
      if (new Set(names).size !== names.length) badRequest("Nama barang tidak boleh ganda");
      if (input.items.some((i) => i.condition === "damaged" && i.photoIds.length === 0))
        badRequest("Barang rusak wajib disertai minimal satu foto");

      const existing = await ctx.db
        .select()
        .from(handovers)
        .where(eq(handovers.contractId, contract.id));
      const current = existing.find((h) => h.type === input.type);
      if (current?.confirmedAt || current?.overriddenAt)
        conflict("Serah terima sudah diputuskan dan tidak bisa diubah");

      // Foto baru harus unggahan pelaku; foto yang sudah ada di draf boleh dipertahankan.
      const kept = new Set(current?.items.flatMap((i) => i.photoIds) ?? []);
      for (const id of input.items.flatMap((i) => i.photoIds))
        if (!kept.has(id)) await assertOwnFile(ctx.db, ctx.user, id);

      if (input.deductionAmount > 0) {
        if (input.type === "checkin") badRequest("Potongan deposit hanya pada serah terima keluar");
        const checkin = existing.find((h) => h.type === "checkin");
        if (!checkin?.confirmedAt)
          conflict("Potongan membutuhkan serah terima masuk yang sudah disetujui penghuni");
        if (input.deductionAmount > contract.deposit)
          badRequest("Potongan tidak boleh melebihi deposit");
        if (!hasNewDamage(checkin.items, input.items))
          badRequest("Potongan hanya untuk kerusakan yang belum ada saat masuk");
      }

      const values = { items: input.items, deductionAmount: input.deductionAmount };
      const [saved] = await ctx.db
        .insert(handovers)
        .values({
          ...values,
          orgId,
          contractId: contract.id,
          type: input.type,
          createdBy: ctx.user.id,
        })
        .onConflictDoUpdate({
          target: [handovers.contractId, handovers.type],
          set: values,
          setWhere: sql`${handovers.confirmedAt} is null and ${handovers.overriddenAt} is null`,
        })
        .returning();
      if (!saved) conflict("Serah terima sudah disetujui dan tidak bisa diubah");
      await audit(ctx.db, {
        orgId,
        actorId: ctx.user.id,
        action: "handover.save",
        entity: "handover",
        entityId: saved.id,
        before: current,
        after: saved,
      });
      await notify(ctx.db, {
        orgId,
        userIds: [await residentOf(ctx.db, contract.id)],
        type: "handover",
        title: "Serah terima menunggu persetujuan",
        body:
          input.type === "checkin" ? "Daftar kondisi saat masuk." : "Daftar kondisi saat keluar.",
        link: "/handovers",
        key: `handover:${saved.id}`,
      });
      return saved;
    }),

  /** Pemilik memberlakukan potongan yang tidak disetujui penghuni, dengan alasan tercatat. */
  override: permit("handover.override")
    .input(
      z.object({
        id: z.string().uuid(),
        reason: z.string().trim().min(10, "Alasan minimal 10 karakter").max(500),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const [before] = await ctx.db
        .select()
        .from(handovers)
        .where(and(eq(handovers.id, input.id), eq(handovers.orgId, ctx.user.orgId)))
        .limit(1);
      if (!before) notFound("Serah terima");
      if (before.type !== "checkout" || before.deductionAmount === 0)
        conflict("Hanya potongan deposit pada serah terima keluar yang bisa diberlakukan");
      const [after] = await ctx.db
        .update(handovers)
        .set({ overriddenBy: ctx.user.id, overriddenAt: new Date(), overrideReason: input.reason })
        .where(
          and(
            eq(handovers.id, input.id),
            isNull(handovers.confirmedAt),
            isNull(handovers.overriddenAt),
          ),
        )
        .returning();
      if (!after) conflict("Serah terima sudah diputuskan");
      await audit(ctx.db, {
        orgId: ctx.user.orgId,
        actorId: ctx.user.id,
        action: "handover.override",
        entity: "handover",
        entityId: input.id,
        before,
        after,
      });
      return after;
    }),

  /** Persetujuan penghuni; mengunci isi serah terima. */
  confirm: permit("handover.confirm")
    .input(z.object({ id: z.string().uuid() }))
    .mutation(async ({ ctx, input }) => {
      const tid = await tenantIdOf(ctx.db, ctx.user.id);
      const [row] = await ctx.db
        .select({ handover: handovers, tenantId: contracts.tenantId })
        .from(handovers)
        .innerJoin(contracts, eq(contracts.id, handovers.contractId))
        .where(and(eq(handovers.id, input.id), eq(handovers.orgId, ctx.user.orgId)))
        .limit(1);
      if (!row || row.tenantId !== tid) notFound("Serah terima");
      const [after] = await ctx.db
        .update(handovers)
        .set({ confirmedAt: new Date(), confirmedBy: ctx.user.id })
        .where(
          and(
            eq(handovers.id, input.id),
            isNull(handovers.confirmedAt),
            isNull(handovers.overriddenAt),
          ),
        )
        .returning();
      if (!after) conflict("Serah terima sudah diputuskan");
      await audit(ctx.db, {
        orgId: ctx.user.orgId,
        actorId: ctx.user.id,
        action: "handover.confirm",
        entity: "handover",
        entityId: input.id,
        after,
      });
      return after;
    }),
});
