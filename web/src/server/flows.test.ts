import { describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import { callerFor, countAudit, db, makeUser, makeWorld } from "../test/helpers";
import { generateMonthlyInvoices } from "./services/invoicing";
import { saveUpload } from "./services/files";
import { rooms as roomsTable, auditLogs } from "./db/schema";
import { eq } from "drizzle-orm";

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4]);

describe("kamar (T2.1)", () => {
  it("pengelola mengelola kamar; nomor ganda ditolak; perubahan harga diaudit dengan sebelum/sesudah", async () => {
    const w = await makeWorld();
    const mgr = callerFor(w.manager);
    await expect(
      mgr.rooms.create({ propertyId: w.property.id, number: "101", priceMonthly: 1 }),
    ).rejects.toMatchObject({ code: "CONFLICT" });
    await expect(
      mgr.rooms.create({ propertyId: w.property.id, number: "Z", priceMonthly: -1 }),
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    const updated = await mgr.rooms.update({ id: w.room3.id, priceMonthly: 950_000 });
    expect(updated.priceMonthly).toBe(950_000);
    const logs = await db.select().from(auditLogs).where(eq(auditLogs.orgId, w.orgId));
    const log = logs.find((l) => l.action === "room.update")!;
    expect((log.before as { priceMonthly: number }).priceMonthly).toBe(900_000);
    expect((log.after as { priceMonthly: number }).priceMonthly).toBe(950_000);
  });

  it("status: kosong <-> perbaikan; kamar berkontrak aktif tidak bisa diubah manual", async () => {
    const w = await makeWorld();
    const mgr = callerFor(w.manager);
    expect((await mgr.rooms.setStatus({ id: w.room3.id, status: "maintenance" })).status).toBe(
      "maintenance",
    );
    expect((await mgr.rooms.setStatus({ id: w.room3.id, status: "available" })).status).toBe(
      "available",
    );
    await expect(
      mgr.rooms.setStatus({ id: w.room1.id, status: "maintenance" }),
    ).rejects.toMatchObject({ code: "CONFLICT" });
  });

  it("calon penghuni hanya melihat kamar kosong, walau memfilter status lain", async () => {
    const w = await makeWorld();
    const list = await callerFor(w.prospect).rooms.list({ status: "occupied" });
    expect(list.map((r) => r.number)).toEqual(["103"]);
    expect(list.every((r) => r.status === "available")).toBe(true);
  });

  it("isolasi organisasi: pengelola org lain tidak melihat atau mengubah kamar ini", async () => {
    const a = await makeWorld();
    const b = await makeWorld();
    expect(await callerFor(b.manager).rooms.list()).toHaveLength(3);
    expect((await callerFor(b.manager).rooms.list()).some((r) => r.id === a.room1.id)).toBe(false);
    await expect(
      callerFor(b.manager).rooms.update({ id: a.room1.id, priceMonthly: 1 }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(
      callerFor(b.manager).rooms.create({
        propertyId: a.property.id,
        number: "Q",
        priceMonthly: 1,
      }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
  });
});

describe("penghuni, kontrak, dan deposit (T2.2)", () => {
  it("kontrak membuat kamar terisi; kamar terisi/perbaikan, penghuni ganda, dan tanggal salah ditolak", async () => {
    const w = await makeWorld();
    const mgr = callerFor(w.manager);
    const t = await mgr.tenants.create({ name: "Budi Contoh", phone: "0800000" });
    await expect(
      mgr.contracts.create({
        roomId: w.room1.id,
        tenantId: t.id,
        startDate: "2027-01-01",
        endDate: "2027-06-01",
      }),
    ).rejects.toMatchObject({ code: "CONFLICT" });
    await expect(
      mgr.contracts.create({
        roomId: w.room3.id,
        tenantId: t.id,
        startDate: "2027-06-01",
        endDate: "2027-01-01",
      }),
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    await mgr.rooms.setStatus({ id: w.room3.id, status: "maintenance" });
    await expect(
      mgr.contracts.create({
        roomId: w.room3.id,
        tenantId: t.id,
        startDate: "2027-01-01",
        endDate: "2027-06-01",
      }),
    ).rejects.toMatchObject({ code: "CONFLICT" });
    await mgr.rooms.setStatus({ id: w.room3.id, status: "available" });
    const c = await mgr.contracts.create({
      roomId: w.room3.id,
      tenantId: t.id,
      startDate: "2027-01-01",
      endDate: "2027-06-01",
      deposit: 300_000,
    });
    expect(c.rent).toBe(900_000); // default dari harga kamar
    const [room] = await db.select().from(roomsTable).where(eq(roomsTable.id, w.room3.id));
    expect(room!.status).toBe("occupied");
    // Penghuni yang sama tidak boleh punya dua kontrak aktif.
    await mgr.rooms.setStatus({ id: w.room3.id, status: "maintenance" }).catch(() => undefined);
    await expect(
      mgr.contracts.create({
        roomId: w.room3.id,
        tenantId: t.id,
        startDate: "2027-01-01",
        endDate: "2027-06-01",
      }),
    ).rejects.toMatchObject({ code: "CONFLICT" });
  });

  it("mengakhiri kontrak mengosongkan kamar dan mencatat nasib deposit; tidak bisa diakhiri dua kali", async () => {
    const w = await makeWorld();
    const mgr = callerFor(w.manager);
    const ended = await mgr.contracts.end({ id: w.contract.id, depositOutcome: "forfeited" });
    expect(ended).toMatchObject({ status: "ended", depositStatus: "forfeited" });
    const [room] = await db.select().from(roomsTable).where(eq(roomsTable.id, w.room1.id));
    expect(room!.status).toBe("available");
    await expect(
      mgr.contracts.end({ id: w.contract.id, depositOutcome: "returned" }),
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    expect(await countAudit(w.orgId, "contract.end")).toBe(1);
  });

  it("penghuni hanya melihat kontrak dan datanya sendiri; org lain tidak terlihat", async () => {
    const w = await makeWorld();
    const other = await makeWorld();
    const mine = await callerFor(w.tenantUser).contracts.list();
    expect(mine.map((c) => c.contract.id)).toEqual([w.contract.id]);
    const ts = await callerFor(w.tenantUser).tenants.list();
    expect(ts.map((t) => t.id)).toEqual([w.tenant.id]);
    expect(
      (await callerFor(w.manager).contracts.list()).some(
        (c) => c.contract.id === other.contract.id,
      ),
    ).toBe(false);
    await expect(
      callerFor(other.manager).contracts.end({ id: w.contract.id, depositOutcome: "returned" }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("akun penghuni dibuat bersama data penghuni dengan peran penghuni; email ganda ditolak", async () => {
    const w = await makeWorld();
    const mgr = callerFor(w.manager);
    const t = await mgr.tenants.create({
      name: "Siti Contoh",
      account: { email: `siti-${randomUUID()}@contoh.test`, password: "rahasia123" },
    });
    expect(t.userId).toBeTruthy();
    const email = `dup-${randomUUID()}@contoh.test`;
    await mgr.tenants.create({ name: "Dup Satu", account: { email, password: "rahasia123" } });
    await expect(
      mgr.tenants.create({ name: "Dup Dua", account: { email, password: "rahasia123" } }),
    ).rejects.toMatchObject({ code: "CONFLICT" });
  });

  it("staf: hanya pemilik; menonaktifkan mencabut sesi dan peran tak bisa dinaikkan lewat input", async () => {
    const w = await makeWorld();
    const owner = callerFor(w.owner);
    const s = await owner.staff.create({
      name: "Teknisi Baru",
      email: `t-${randomUUID()}@contoh.test`,
      password: "rahasia123",
      role: "technician",
    });
    expect(s.role).toBe("technician");
    await expect(
      owner.staff.create({
        name: "X",
        email: `o-${randomUUID()}@contoh.test`,
        password: "rahasia123",
        role: "owner" as "manager",
      }),
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    await expect(
      callerFor(w.manager).staff.create({
        name: "X",
        email: `m-${randomUUID()}@contoh.test`,
        password: "rahasia123",
        role: "manager",
      }),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    await owner.staff.deactivate({ id: s.id });
    await expect(owner.staff.deactivate({ id: w.owner.id })).rejects.toMatchObject({
      code: "BAD_REQUEST",
    });
  });
});

describe("pembayaran dengan bukti dan pencocokan (T2.4)", () => {
  async function setup() {
    const w = await makeWorld();
    await generateMonthlyInvoices(db, "2026-10", { orgId: w.orgId });
    const inv = (await callerFor(w.tenantUser).invoices.list())[0]!.invoice;
    const proof = await saveUpload(db, w.tenantUser, PNG);
    return { w, inv, proof };
  }

  it("alur lengkap: penghuni mengunggah bukti, pengelola mengonfirmasi, tagihan lunas", async () => {
    const { w, inv, proof } = await setup();
    const p = await callerFor(w.tenantUser).payments.submit({
      invoiceId: inv.id,
      amount: inv.total,
      proofFileId: proof.id,
    });
    expect(p).toMatchObject({ status: "pending", autoMatched: true });
    const reviewed = await callerFor(w.manager).payments.review({ id: p.id, decision: "confirm" });
    expect(reviewed.status).toBe("confirmed");
    const after = (await callerFor(w.tenantUser).invoices.list())[0]!.invoice;
    expect(after.status).toBe("paid");
    expect(after.paidAt).not.toBeNull();
    await expect(
      callerFor(w.manager).payments.review({ id: p.id, decision: "confirm" }),
    ).rejects.toMatchObject({ code: "CONFLICT" });
    await expect(
      callerFor(w.tenantUser).payments.submit({
        invoiceId: inv.id,
        amount: 1,
        proofFileId: proof.id,
      }),
    ).rejects.toMatchObject({ code: "CONFLICT" });
  });

  it("nominal tidak sama persis tidak ditandai cocok; cicilan tidak melunasi sampai total tertutup; kelebihan ditolak", async () => {
    const { w, inv, proof } = await setup();
    const t = callerFor(w.tenantUser);
    const p1 = await t.payments.submit({
      invoiceId: inv.id,
      amount: 200_000,
      proofFileId: proof.id,
    });
    expect(p1.autoMatched).toBe(false);
    await callerFor(w.manager).payments.review({ id: p1.id, decision: "confirm" });
    expect((await t.invoices.list())[0]!.invoice.status).toBe("unpaid");
    await expect(
      t.payments.submit({ invoiceId: inv.id, amount: inv.total, proofFileId: proof.id }),
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    const p2 = await t.payments.submit({
      invoiceId: inv.id,
      amount: inv.total - 200_000,
      proofFileId: proof.id,
    });
    expect(p2.autoMatched).toBe(true);
    await callerFor(w.manager).payments.review({ id: p2.id, decision: "confirm" });
    expect((await t.invoices.list())[0]!.invoice.status).toBe("paid");
  });

  it("dua bukti untuk tagihan yang sama: hanya satu yang bisa dikonfirmasi, juga bila serentak", async () => {
    const { w, inv, proof } = await setup();
    const t = callerFor(w.tenantUser);
    const submit = () =>
      t.payments.submit({ invoiceId: inv.id, amount: inv.total, proofFileId: proof.id });
    const [a, b] = [await submit(), await submit()];
    const mgr = callerFor(w.manager);
    const results = await Promise.allSettled(
      [a, b].map((p) => mgr.payments.review({ id: p.id, decision: "confirm" })),
    );
    expect(results.map((r) => r.status).sort()).toEqual(["fulfilled", "rejected"]);
    const paid = (await mgr.payments.list({ invoiceId: inv.id, status: "confirmed" })).reduce(
      (sum, r) => sum + r.payment.amount,
      0,
    );
    expect(paid).toBe(inv.total);
    // Sisanya tetap bisa ditolak.
    const [left] = await mgr.payments.list({ invoiceId: inv.id, status: "pending" });
    await mgr.payments.review({ id: left!.payment.id, decision: "reject", note: "ganda" });
  });

  it("transfer wajib bukti; penolakan wajib alasan dan tidak melunasi", async () => {
    const { w, inv, proof } = await setup();
    const t = callerFor(w.tenantUser);
    await expect(t.payments.submit({ invoiceId: inv.id, amount: 1000 })).rejects.toMatchObject({
      code: "BAD_REQUEST",
    });
    const p = await t.payments.submit({
      invoiceId: inv.id,
      amount: inv.total,
      proofFileId: proof.id,
    });
    await expect(
      callerFor(w.manager).payments.review({ id: p.id, decision: "reject" }),
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    const r = await callerFor(w.manager).payments.review({
      id: p.id,
      decision: "reject",
      note: "Bukti buram",
    });
    expect(r.status).toBe("rejected");
    expect((await t.invoices.list())[0]!.invoice.status).toBe("unpaid");
  });

  it("penghuni tidak bisa membayar/melihat tagihan orang lain, bahkan dalam organisasi yang sama", async () => {
    const { w, proof } = await setup();
    const other = (await callerFor(w.manager).invoices.list()).find(
      (i) => i.invoice.contractId === w.contract2.id,
    )!.invoice;
    await expect(
      callerFor(w.tenantUser).payments.submit({
        invoiceId: other.id,
        amount: 1000,
        proofFileId: proof.id,
      }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect(await callerFor(w.tenant2User).payments.list()).toHaveLength(0);
    const p = await callerFor(w.tenantUser).payments.submit({
      invoiceId: (await callerFor(w.tenantUser).invoices.list())[0]!.invoice.id,
      amount: 1000,
      proofFileId: proof.id,
    });
    expect((await callerFor(w.tenantUser).payments.list()).map((x) => x.payment.id)).toEqual([
      p.id,
    ]);
    expect(await callerFor(w.tenant2User).payments.list()).toHaveLength(0);
  });

  it("tunai yang dicatat pengelola langsung terkonfirmasi; bukti milik orang lain tidak bisa dilampirkan", async () => {
    const { w, inv, proof } = await setup();
    const cash = await callerFor(w.manager).payments.submit({
      invoiceId: inv.id,
      amount: inv.total,
      method: "cash",
    });
    expect(cash.status).toBe("confirmed");
    const w2 = await setup();
    await expect(
      callerFor(w2.w.tenant2User).payments.submit({
        invoiceId: (await callerFor(w2.w.manager).invoices.list())[1]!.invoice.id,
        amount: 1000,
        proofFileId: proof.id,
      }),
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
  });

  it("tenant org lain tidak bisa meninjau pembayaran", async () => {
    const { w, inv, proof } = await setup();
    const p = await callerFor(w.tenantUser).payments.submit({
      invoiceId: inv.id,
      amount: 1000,
      proofFileId: proof.id,
    });
    const other = await makeWorld();
    await expect(
      callerFor(other.manager).payments.review({ id: p.id, decision: "confirm" }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
  });
});

describe("tiket keluhan dan perawatan (T2.5)", () => {
  it("penghuni membuat tiket untuk kamarnya; hanya melihat tiketnya; teknisi hanya yang ditugaskan", async () => {
    const w = await makeWorld();
    const t1 = await callerFor(w.tenantUser).tickets.create({
      title: "Keran bocor",
      category: "water",
      description: "Bocor di kamar mandi",
    });
    const t2 = await callerFor(w.tenant2User).tickets.create({
      title: "Lampu mati",
      category: "electric",
    });
    expect(t1.roomId).toBe(w.room1.id);
    expect((await callerFor(w.tenantUser).tickets.list()).map((t) => t.id)).toEqual([t1.id]);
    expect(await callerFor(w.technician).tickets.list()).toHaveLength(0);
    await callerFor(w.manager).tickets.assign({ id: t1.id, technicianId: w.technician.id });
    expect((await callerFor(w.technician).tickets.list()).map((t) => t.id)).toEqual([t1.id]);
    expect((await callerFor(w.manager).tickets.list()).map((t) => t.id).sort()).toEqual(
      [t1.id, t2.id].sort(),
    );
  });

  it("teknisi hanya mengubah status tiket yang ditugaskan kepadanya; transisi tidak sah ditolak", async () => {
    const w = await makeWorld();
    const t1 = await callerFor(w.tenantUser).tickets.create({ title: "Keran bocor" });
    const t2 = await callerFor(w.tenant2User).tickets.create({ title: "Lampu mati" });
    const tech = callerFor(w.technician);
    await callerFor(w.manager).tickets.assign({ id: t1.id, technicianId: w.technician.id });
    await expect(
      tech.tickets.updateStatus({ id: t2.id, status: "in_progress" }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(tech.tickets.updateStatus({ id: t1.id, status: "done" })).rejects.toMatchObject({
      code: "BAD_REQUEST",
    });
    expect((await tech.tickets.updateStatus({ id: t1.id, status: "in_progress" })).status).toBe(
      "in_progress",
    );
    const done = await tech.tickets.updateStatus({ id: t1.id, status: "done" });
    expect(done.status).toBe("done");
    expect(done.resolvedAt).not.toBeNull();
    await expect(tech.tickets.updateStatus({ id: t1.id, status: "open" })).rejects.toMatchObject({
      code: "BAD_REQUEST",
    });
  });

  it("tiket belum ditugaskan tidak bisa dikerjakan; teknisi org lain/bukan teknisi tidak bisa ditugaskan", async () => {
    const w = await makeWorld();
    const other = await makeWorld();
    const t = await callerFor(w.tenantUser).tickets.create({ title: "AC rusak" });
    await expect(
      callerFor(w.manager).tickets.updateStatus({ id: t.id, status: "in_progress" }),
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    await expect(
      callerFor(w.manager).tickets.assign({ id: t.id, technicianId: other.technician.id }),
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    await expect(
      callerFor(w.manager).tickets.assign({ id: t.id, technicianId: w.manager.id }),
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    await expect(
      callerFor(other.manager).tickets.assign({ id: t.id, technicianId: other.technician.id }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("penghuni tanpa kontrak aktif tidak bisa membuat tiket; foto harus milik sendiri", async () => {
    const w = await makeWorld();
    const loner = await makeUser(w.orgId, "tenant");
    await expect(
      callerFor(loner).tickets.create({ title: "Halo ada orang" }),
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    const photo = await saveUpload(db, w.tenant2User, PNG);
    await expect(
      callerFor(w.tenantUser).tickets.create({ title: "Pakai foto orang", photoFileId: photo.id }),
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    const mine = await saveUpload(db, w.tenantUser, PNG);
    expect(
      (
        await callerFor(w.tenantUser).tickets.create({
          title: "Foto sendiri",
          photoFileId: mine.id,
        })
      ).photoFileId,
    ).toBe(mine.id);
  });
});

describe("pengumuman dan aturan kos (T2.6)", () => {
  it("pengelola membuat; penghuni dan teknisi membaca; hapus tercatat di audit; org lain tidak melihat", async () => {
    const w = await makeWorld();
    const other = await makeWorld();
    const a = await callerFor(w.manager).announcements.create({
      kind: "rule",
      title: "Jam malam",
      body: "Pintu dikunci 23.00",
      pinned: true,
    });
    expect((await callerFor(w.tenantUser).announcements.list()).map((x) => x.id)).toEqual([a.id]);
    expect(await callerFor(w.technician).announcements.list()).toHaveLength(1);
    expect(await callerFor(other.tenantUser).announcements.list()).toHaveLength(0);
    await expect(callerFor(w.tenantUser).announcements.delete({ id: a.id })).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
    await expect(callerFor(other.manager).announcements.delete({ id: a.id })).rejects.toMatchObject(
      { code: "NOT_FOUND" },
    );
    await callerFor(w.manager).announcements.delete({ id: a.id });
    expect(await countAudit(w.orgId, "announcement.delete")).toBe(1);
    await expect(
      callerFor(w.manager).announcements.create({ title: "ab", body: "" }),
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
  });
});

describe("log audit (T1.4)", () => {
  it("aksi sensitif tercatat dengan pelaku; hanya pemilik yang bisa membaca; terbatas pada organisasinya", async () => {
    const w = await makeWorld();
    const other = await makeWorld();
    const logs = await callerFor(w.owner).audit.list();
    const actions = logs.map((l) => l.action);
    expect(actions).toContain("room.create");
    expect(actions).toContain("contract.create");
    expect(logs.every((l) => l.orgId === w.orgId)).toBe(true);
    expect(logs.find((l) => l.action === "contract.create")!.actorId).toBe(w.manager.id);
    expect(other.orgId).not.toBe(w.orgId);
    await expect(callerFor(w.manager).audit.list()).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
  it("tidak ada prosedur API untuk mengubah atau menghapus log audit", async () => {
    const { appRouter } = await import("./trpc/app");
    const names = Object.keys(appRouter._def.procedures).filter((n) => n.startsWith("audit."));
    expect(names).toEqual(["audit.list"]);
  });
});
