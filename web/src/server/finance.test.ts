import { describe, expect, it } from "vitest";
import { callerFor, db, makeWorld } from "../test/helpers";
import { applyLateFees, generateMonthlyInvoices } from "./services/invoicing";
import { saveUpload } from "./services/files";

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4]);

async function setup(period = "2026-03") {
  const w = await makeWorld();
  await generateMonthlyInvoices(db, period, { orgId: w.orgId });
  const inv = (await callerFor(w.tenantUser).invoices.list())[0]!.invoice; // jatuh tempo 2026-03-05, total 1.225.000
  return { w, inv };
}

describe("denda keterlambatan (T2b.3)", () => {
  it("denda per hari dengan batas maksimum; deterministik dan aman diulang", async () => {
    const { w, inv } = await setup();
    await callerFor(w.owner).settings.update({ lateFeePerDay: 10_000, lateFeeCap: 50_000 });
    expect((await applyLateFees(db, "2026-03-05", { orgId: w.orgId })).updated).toBe(0); // belum telat
    await applyLateFees(db, "2026-03-08", { orgId: w.orgId });
    let i = (await callerFor(w.tenantUser).invoices.list())[0]!.invoice;
    expect(i).toMatchObject({ lateFee: 30_000, total: inv.total + 30_000 });
    expect((await applyLateFees(db, "2026-03-08", { orgId: w.orgId })).updated).toBe(0);
    await applyLateFees(db, "2026-03-30", { orgId: w.orgId });
    i = (await callerFor(w.tenantUser).invoices.list())[0]!.invoice;
    expect(i.lateFee).toBe(50_000);
  });

  it("tanpa aturan denda (0) tidak ada denda; hanya pemilik yang mengubah aturan, dan diaudit", async () => {
    const { w, inv } = await setup();
    await applyLateFees(db, "2026-09-01", { orgId: w.orgId });
    expect((await callerFor(w.tenantUser).invoices.list())[0]!.invoice.total).toBe(inv.total);
    await expect(callerFor(w.manager).settings.update({ lateFeePerDay: 1 })).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
    await callerFor(w.owner).settings.update({ lateFeePerDay: 5000 });
    const logs = await callerFor(w.owner).audit.list();
    const l = logs.find((x) => x.action === "settings.update")!;
    expect((l.before as { lateFeePerDay: number }).lateFeePerDay).toBe(0);
    expect((l.after as { lateFeePerDay: number }).lateFeePerDay).toBe(5000);
  });
});

describe("keringanan dengan persetujuan (T2b.3)", () => {
  it("pengelola mengajukan, pemilik menyetujui: total turun; pengelola tidak bisa menyetujui sendiri", async () => {
    const { w, inv } = await setup();
    await callerFor(w.owner).settings.update({ lateFeePerDay: 10_000 });
    await applyLateFees(db, "2026-03-08", { orgId: w.orgId });
    const mgr = callerFor(w.manager);
    const req = await mgr.adjustments.request({
      invoiceId: inv.id,
      kind: "waive_late_fee",
      amount: 30_000,
      reason: "Gaji terlambat cair",
    });
    expect(req.status).toBe("pending");
    // Belum berlaku sebelum disetujui.
    expect((await callerFor(w.tenantUser).invoices.list())[0]!.invoice.total).toBe(
      inv.total + 30_000,
    );
    await expect(mgr.adjustments.review({ id: req.id, decision: "approve" })).rejects.toMatchObject(
      { code: "FORBIDDEN" },
    );
    const approved = await callerFor(w.owner).adjustments.review({
      id: req.id,
      decision: "approve",
    });
    expect(approved.status).toBe("approved");
    const after = (await callerFor(w.tenantUser).invoices.list())[0]!.invoice;
    expect(after).toMatchObject({ discount: 30_000, total: inv.total });
    await expect(
      callerFor(w.owner).adjustments.review({ id: req.id, decision: "reject" }),
    ).rejects.toMatchObject({ code: "CONFLICT" });
    // Denda bertambah lagi: keringanan yang sudah disetujui tetap berlaku (tidak hilang).
    await applyLateFees(db, "2026-03-10", { orgId: w.orgId });
    expect((await callerFor(w.tenantUser).invoices.list())[0]!.invoice).toMatchObject({
      lateFee: 50_000,
      discount: 30_000,
      total: inv.total + 20_000,
    });
  });

  it("ditolak: tidak mengubah tagihan; validasi nominal dan alasan; org lain tak terlihat", async () => {
    const { w, inv } = await setup();
    const other = await makeWorld();
    const mgr = callerFor(w.manager);
    await expect(
      mgr.adjustments.request({
        invoiceId: inv.id,
        kind: "waive_late_fee",
        amount: 1000,
        reason: "tanpa denda berjalan",
      }),
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    await expect(
      mgr.adjustments.request({
        invoiceId: inv.id,
        kind: "discount",
        amount: inv.total + 1,
        reason: "kebanyakan",
      }),
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    await expect(
      mgr.adjustments.request({ invoiceId: inv.id, kind: "discount", amount: 1000, reason: "x" }),
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    const req = await mgr.adjustments.request({
      invoiceId: inv.id,
      kind: "discount",
      amount: 100_000,
      reason: "Promo penghuni lama",
    });
    await expect(
      callerFor(other.owner).adjustments.review({ id: req.id, decision: "approve" }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    await callerFor(w.owner).adjustments.review({ id: req.id, decision: "reject" });
    expect((await callerFor(w.tenantUser).invoices.list())[0]!.invoice.total).toBe(inv.total);
  });

  it("diskon yang menutup sisa tagihan setelah cicilan melunasi tagihan", async () => {
    const { w, inv } = await setup();
    const proof = await saveUpload(db, w.tenantUser, PNG);
    const p = await callerFor(w.tenantUser).payments.submit({
      invoiceId: inv.id,
      amount: inv.total - 100_000,
      proofFileId: proof.id,
    });
    await callerFor(w.manager).payments.review({ id: p.id, decision: "confirm" });
    const req = await callerFor(w.manager).adjustments.request({
      invoiceId: inv.id,
      kind: "discount",
      amount: 100_000,
      reason: "Sisa dibebaskan",
    });
    await callerFor(w.owner).adjustments.review({ id: req.id, decision: "approve" });
    expect((await callerFor(w.tenantUser).invoices.list())[0]!.invoice.status).toBe("paid");
  });
});

describe("meter listrik dan air (T2b.4)", () => {
  it("tagihan memakai selisih meter x tarif; tanpa pembanding atau tarif memakai nominal tetap", async () => {
    const w = await makeWorld();
    await callerFor(w.owner).settings.update({ electricityRate: 1500, waterRate: 8000 });
    const mgr = callerFor(w.manager);
    for (const [kind, period, reading] of [
      ["electricity", "2026-03", 1000],
      ["electricity", "2026-04", 1120],
      ["water", "2026-03", 50],
      ["water", "2026-04", 56],
    ] as const) {
      await mgr.meters.record({ roomId: w.room1.id, kind, period, reading });
    }
    // Maret: belum ada pembanding -> nominal tetap kontrak (100.000 / 50.000).
    await generateMonthlyInvoices(db, "2026-03", { orgId: w.orgId });
    await generateMonthlyInvoices(db, "2026-04", { orgId: w.orgId });
    const rows = await callerFor(w.manager).invoices.list();
    const mar = rows.find(
      (r) => r.invoice.period === "2026-03" && r.invoice.contractId === w.contract.id,
    )!.invoice;
    const apr = rows.find(
      (r) => r.invoice.period === "2026-04" && r.invoice.contractId === w.contract.id,
    )!.invoice;
    expect(mar).toMatchObject({ electricity: 100_000, water: 50_000 });
    expect(apr).toMatchObject({
      electricity: 120 * 1500,
      water: 6 * 8000,
      total: 1_000_000 + 180_000 + 48_000 + 75_000,
    });
    // Kamar tanpa meter tetap nominal tetap kontrak.
    const r2 = rows.find(
      (r) => r.invoice.period === "2026-04" && r.invoice.contractId === w.contract2.id,
    )!.invoice;
    expect(r2.electricity).toBe(0);
  });

  it("menolak angka turun, periode ganda; hanya staf berwenang; isolasi org", async () => {
    const w = await makeWorld();
    const other = await makeWorld();
    const mgr = callerFor(w.manager);
    await mgr.meters.record({
      roomId: w.room1.id,
      kind: "electricity",
      period: "2026-05",
      reading: 500,
    });
    await expect(
      mgr.meters.record({
        roomId: w.room1.id,
        kind: "electricity",
        period: "2026-06",
        reading: 400,
      }),
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    await expect(
      mgr.meters.record({
        roomId: w.room1.id,
        kind: "electricity",
        period: "2026-04",
        reading: 600,
      }),
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    await expect(
      mgr.meters.record({
        roomId: w.room1.id,
        kind: "electricity",
        period: "2026-05",
        reading: 510,
      }),
    ).rejects.toMatchObject({ code: "CONFLICT" });
    await expect(
      callerFor(w.technician).meters.record({
        roomId: w.room1.id,
        kind: "water",
        period: "2026-05",
        reading: 1,
      }),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(
      callerFor(other.manager).meters.record({
        roomId: w.room1.id,
        kind: "water",
        period: "2026-05",
        reading: 1,
      }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect(await callerFor(other.manager).meters.list()).toHaveLength(0);
  });
});

describe("pengeluaran dan laba per kamar (T2b.5)", () => {
  it("laba = pemasukan terkonfirmasi - biaya langsung - bagian biaya bersama", async () => {
    const { w, inv } = await setup("2026-03");
    const proof = await saveUpload(db, w.tenantUser, PNG);
    const p = await callerFor(w.tenantUser).payments.submit({
      invoiceId: inv.id,
      amount: inv.total,
      proofFileId: proof.id,
    });
    await callerFor(w.manager).payments.review({ id: p.id, decision: "confirm" });
    const mgr = callerFor(w.manager);
    await mgr.expenses.create({
      propertyId: w.property.id,
      roomId: w.room1.id,
      category: "Perbaikan keran",
      amount: 75_000,
      spentOn: "2026-03-12",
    });
    await mgr.expenses.create({
      propertyId: w.property.id,
      category: "Kebersihan",
      amount: 300_000,
      spentOn: "2026-03-15",
    }); // dibagi 3 kamar = 100.000
    await mgr.expenses.create({
      propertyId: w.property.id,
      category: "Bulan lain",
      amount: 999_999,
      spentOn: "2026-04-01",
    });
    const rep = await callerFor(w.owner).reports.profitByRoom({ period: "2026-03" });
    const r1 = rep.rows.find((r) => r.number === "101")!;
    expect(r1).toMatchObject({
      revenue: inv.total,
      directExpenses: 75_000,
      sharedExpenses: 100_000,
      profit: inv.total - 175_000,
    });
    expect(rep.rows.find((r) => r.number === "102")).toMatchObject({
      revenue: 0,
      profit: -100_000,
    });
    expect(rep.totals).toMatchObject({ revenue: inv.total, expenses: 75_000 + 300_000 });
    expect(rep.totals.profit).toBe(inv.total - 375_000);
  });

  it("izin dan isolasi: laporan hanya pemilik; pengeluaran org lain tak terlihat; hapus diaudit", async () => {
    const w = await makeWorld();
    const other = await makeWorld();
    const mgr = callerFor(w.manager);
    await expect(mgr.reports.profitByRoom({ period: "2026-03" })).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
    const e = await mgr.expenses.create({
      propertyId: w.property.id,
      category: "Listrik umum",
      amount: 50_000,
      spentOn: "2026-03-01",
    });
    await expect(
      callerFor(other.manager).expenses.create({
        propertyId: w.property.id,
        category: "x1",
        amount: 1,
        spentOn: "2026-03-01",
      }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(callerFor(other.manager).expenses.delete({ id: e.id })).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
    await expect(
      mgr.expenses.create({
        propertyId: w.property.id,
        roomId: other.room1.id,
        category: "x1",
        amount: 1,
        spentOn: "2026-03-01",
      }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(
      mgr.expenses.create({
        propertyId: w.property.id,
        category: "nol",
        amount: 0,
        spentOn: "2026-03-01",
      }),
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    await mgr.expenses.delete({ id: e.id });
    expect((await callerFor(w.owner).audit.list()).some((l) => l.action === "expense.delete")).toBe(
      true,
    );
  });
});
