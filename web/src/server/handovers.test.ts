import { describe, expect, it } from "vitest";
import { callerFor, countAudit, db, makeWorld } from "../test/helpers";
import { readUpload, saveUpload } from "./services/files";

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4]);

type Item = {
  name: string;
  condition: "good" | "damaged" | "missing";
  note?: string;
  photoIds?: string[];
};

async function setup() {
  const w = await makeWorld(); // kontrak 1: deposit 500.000, penghuni = tenantUser
  const mgr = callerFor(w.manager);
  const photo = (await saveUpload(db, w.manager, PNG)).id;
  const good: Item[] = [
    { name: "Kasur", condition: "good" },
    { name: "Lemari", condition: "good" },
  ];
  const save = (type: "checkin" | "checkout", items: Item[], deductionAmount = 0) =>
    mgr.handovers.save({ contractId: w.contract.id, type, items, deductionAmount });
  const resident = callerFor(w.tenantUser);
  return { w, mgr, resident, photo, good, save };
}

describe("serah terima kamar (T2b.6)", () => {
  it("masuk lalu keluar: potongan tercatat dan terhubung ke penutupan kontrak", async () => {
    const { w, mgr, resident, photo, good, save } = await setup();
    const checkin = await save("checkin", good);
    await resident.handovers.confirm({ id: checkin.id });
    const checkout = await save(
      "checkout",
      [good[0]!, { name: "Lemari", condition: "damaged", photoIds: [photo] }],
      150_000,
    );
    await expect(
      mgr.contracts.end({ id: w.contract.id, depositOutcome: "returned" }),
    ).rejects.toMatchObject({ code: "CONFLICT" }); // potongan belum disetujui penghuni
    await resident.handovers.confirm({ id: checkout.id });
    const ended = await mgr.contracts.end({ id: w.contract.id, depositOutcome: "returned" });
    expect(ended).toMatchObject({ depositStatus: "returned", depositDeducted: 150_000 });
    expect(await countAudit(w.orgId, "handover.confirm")).toBe(2);
  });

  it("barang rusak wajib berfoto", async () => {
    const { good, save } = await setup();
    await expect(
      save("checkin", [good[0]!, { name: "Lemari", condition: "damaged" }]),
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
  });

  it("potongan ditolak bila melebihi deposit, saat masuk, atau tanpa kerusakan baru", async () => {
    const { resident, photo, good, save } = await setup();
    const damaged: Item[] = [{ name: "Lemari", condition: "damaged", photoIds: [photo] }];
    await expect(save("checkin", good, 1)).rejects.toMatchObject({ code: "BAD_REQUEST" });
    // Tanpa serah terima masuk yang disetujui tidak ada pembanding.
    await expect(save("checkout", damaged, 1000)).rejects.toMatchObject({ code: "CONFLICT" });
    const checkin = await save("checkin", good);
    await expect(save("checkout", damaged, 1000)).rejects.toMatchObject({ code: "CONFLICT" });
    await resident.handovers.confirm({ id: checkin.id });
    await expect(save("checkout", damaged, 500_001)).rejects.toMatchObject({ code: "BAD_REQUEST" });
    await expect(save("checkout", good, 1000)).rejects.toMatchObject({ code: "BAD_REQUEST" });
    await expect(save("checkout", damaged, 500_000)).resolves.toBeTruthy();
  });

  it("kerusakan yang sudah ada sejak masuk tidak boleh dipotong", async () => {
    const { resident, photo, save } = await setup();
    const already: Item[] = [{ name: "Lemari", condition: "damaged", photoIds: [photo] }];
    const checkin = await save("checkin", already);
    await resident.handovers.confirm({ id: checkin.id });
    await expect(save("checkout", already, 1000)).rejects.toMatchObject({ code: "BAD_REQUEST" });
  });

  it("setelah disetujui tidak bisa diubah atau disetujui ulang", async () => {
    const { resident, good, save } = await setup();
    const checkin = await save("checkin", good);
    await save("checkin", [good[0]!]); // draf boleh diubah
    await resident.handovers.confirm({ id: checkin.id });
    await expect(save("checkin", good)).rejects.toMatchObject({ code: "CONFLICT" });
    await expect(resident.handovers.confirm({ id: checkin.id })).rejects.toMatchObject({
      code: "CONFLICT",
    });
  });

  it("hanya penghuni pemilik kontrak yang menyetujui dan melihat, termasuk fotonya", async () => {
    const { w, mgr, resident, photo, save } = await setup();
    const checkin = await save("checkin", [
      { name: "Lemari", condition: "damaged", photoIds: [photo] },
    ]);
    const other = callerFor(w.tenant2User);
    await expect(other.handovers.confirm({ id: checkin.id })).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
    await expect(mgr.handovers.confirm({ id: checkin.id })).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
    expect(await other.handovers.list()).toEqual([]);
    expect((await resident.handovers.list()).map((h) => h.id)).toEqual([checkin.id]);
    await expect(readUpload(db, w.tenantUser, photo)).resolves.toMatchObject({ mime: "image/png" });
    await expect(readUpload(db, w.tenant2User, photo)).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("foto milik orang lain dan kontrak organisasi lain ditolak", async () => {
    const { w, good, save } = await setup();
    const stranger = (await saveUpload(db, w.tenant2User, PNG)).id;
    await expect(
      save("checkin", [{ name: "Lemari", condition: "damaged", photoIds: [stranger] }]),
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    const b = await makeWorld();
    await expect(
      callerFor(b.manager).handovers.save({
        contractId: w.contract.id,
        type: "checkin",
        items: good,
      }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("pengelola lain dapat menyunting draf tanpa mengunggah ulang foto", async () => {
    const { w, photo, save } = await setup();
    const items: Item[] = [{ name: "Lemari", condition: "damaged", photoIds: [photo] }];
    await save("checkin", items);
    await expect(
      callerFor(w.owner).handovers.save({ contractId: w.contract.id, type: "checkin", items }),
    ).resolves.toBeTruthy();
  });
});

describe("pemilik memaksa potongan dengan alasan (keputusan pemilik)", () => {
  async function disputed() {
    const s = await setup();
    const checkin = await s.save("checkin", s.good);
    await s.resident.handovers.confirm({ id: checkin.id });
    const checkout = await s.save(
      "checkout",
      [{ name: "Lemari", condition: "damaged", photoIds: [s.photo] }],
      150_000,
    );
    return { ...s, checkin, checkout, owner: callerFor(s.w.owner) };
  }

  it("kontrak bisa ditutup, alasan tersimpan, tercatat di audit, dan isi terkunci", async () => {
    const { w, owner, mgr, resident, checkout, good, save } = await disputed();
    const after = await owner.handovers.override({
      id: checkout.id,
      reason: "Penghuni sudah pindah dan tidak merespons",
    });
    expect(after).toMatchObject({ overrideReason: "Penghuni sudah pindah dan tidak merespons" });
    expect(after.confirmedAt).toBeNull();
    await expect(save("checkout", good)).rejects.toMatchObject({ code: "CONFLICT" });
    await expect(resident.handovers.confirm({ id: checkout.id })).rejects.toMatchObject({
      code: "CONFLICT",
    });
    const ended = await mgr.contracts.end({ id: w.contract.id, depositOutcome: "returned" });
    expect(ended.depositDeducted).toBe(150_000);
    expect(await countAudit(w.orgId, "handover.override")).toBe(1);
  });

  it("hanya pemilik, alasan wajib, dan hanya untuk potongan yang belum disetujui", async () => {
    const { owner, mgr, checkin, checkout } = await disputed();
    const reason = "Alasan yang cukup panjang";
    await expect(mgr.handovers.override({ id: checkout.id, reason })).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
    await expect(owner.handovers.override({ id: checkout.id, reason: "ya" })).rejects.toMatchObject(
      { code: "BAD_REQUEST" },
    );
    await expect(owner.handovers.override({ id: checkin.id, reason })).rejects.toMatchObject({
      code: "CONFLICT",
    });
  });
});
