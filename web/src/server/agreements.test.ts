import { describe, expect, it } from "vitest";
import { callerFor, countAudit, db, makeWorld } from "../test/helpers";
import { documentHash } from "./services/contract-document";
import { renewContracts } from "./services/renewals";
import { readUpload } from "./services/files";
import { generateMonthlyInvoices } from "./services/invoicing";

const PASSWORD = "rahasia123"; // dari helper makeUser

async function setup(extra: { autoRenew?: boolean } = {}) {
  const w = await makeWorld(); // room3 kosong
  const mgr = callerFor(w.manager);
  const created = await mgr.tenants.create({
    name: "Sari Contoh",
    account: { email: `sari-${w.orgId}@contoh.test`, password: PASSWORD },
  });
  const tenant = created!;
  const user = {
    id: tenant.userId!,
    orgId: w.orgId,
    email: `sari-${w.orgId}@contoh.test`,
    name: "Sari Contoh",
    role: "tenant" as const,
  };
  const terms = {
    roomId: w.room3.id,
    tenantId: tenant.id,
    startDate: "2026-03-01",
    endDate: "2026-08-31",
    dueDay: 5,
    rent: 900_000,
    deposit: 900_000,
    autoRenew: extra.autoRenew ?? false,
    renewalNoticeDays: 30,
  };
  const offer = await mgr.agreements.create(terms);
  const resident = callerFor(user);
  const sign = (over: Partial<Parameters<typeof resident.agreements.sign>[0]> = {}) =>
    resident.agreements.sign({
      id: offer.id,
      documentHash: offer.documentHash,
      fullName: "sari contoh",
      password: PASSWORD,
      ...over,
    });
  const myContract = async () => (await resident.contracts.list())[0]?.contract;
  return { w, mgr, resident, user, offer, terms, sign, myContract };
}

describe("kontrak digital (T2b.2)", () => {
  it("draf memuat pasal, nominal, dan hash; belum ada kontrak sebelum ditandatangani", async () => {
    const { offer, resident, myContract } = await setup();
    expect(offer.documentHash).toBe(documentHash(offer.documentText));
    for (const part of ["Pasal 1", "Sari Contoh", "Rp900.000", "2026-03-01", "hangus"])
      expect(offer.documentText).toContain(part);
    expect(await myContract()).toBeUndefined();
    expect((await resident.agreements.list()).map((a) => a.id)).toEqual([offer.id]);
  });

  it("tanda tangan mengaktifkan kontrak, mengisi kamar, dan menyimpan PDF privat", async () => {
    const { w, mgr, user, sign, myContract, resident } = await setup();
    await sign();
    expect(await myContract()).toMatchObject({ status: "active", rent: 900_000 });
    const room = (await mgr.rooms.list()).find((r) => r.id === w.room3.id)!;
    expect(room.status).toBe("occupied");
    const [signed] = await resident.agreements.list();
    expect(signed).toMatchObject({ status: "signed", signedName: "sari contoh" });
    const pdf = await readUpload(db, user, signed!.signedFileId!);
    expect(pdf.mime).toBe("application/pdf");
    expect(pdf.bytes.subarray(0, 4).toString()).toBe("%PDF");
    await expect(readUpload(db, w.tenant2User, signed!.signedFileId!)).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
    expect(await countAudit(w.orgId, "agreement.sign")).toBe(1);
    await expect(sign()).rejects.toMatchObject({ code: "CONFLICT" });
  });

  it("menolak hash berbeda, nama berbeda, atau kata sandi salah", async () => {
    const { sign, myContract } = await setup();
    await expect(sign({ documentHash: "0".repeat(64) })).rejects.toMatchObject({
      code: "CONFLICT",
    });
    await expect(sign({ fullName: "Orang Lain" })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    await expect(sign({ password: "salah-salah-1" })).rejects.toMatchObject({
      code: "BAD_REQUEST",
    });
    expect(await myContract()).toBeUndefined();
  });

  it("kamar yang punya draf tidak bisa dikontrakkan atau didraf ulang; batal melepasnya", async () => {
    const { w, mgr, offer, terms, sign } = await setup();
    const other = await mgr.tenants.create({ name: "Orang Lain" });
    const paper = {
      roomId: w.room3.id,
      tenantId: other!.id,
      startDate: "2026-03-01",
      endDate: "2026-08-31",
    };
    await expect(mgr.contracts.create(paper)).rejects.toMatchObject({ code: "CONFLICT" });
    await expect(mgr.agreements.create(terms)).rejects.toMatchObject({ code: "CONFLICT" });
    await mgr.agreements.cancel({ id: offer.id });
    await expect(sign()).rejects.toMatchObject({ code: "CONFLICT" });
    await expect(mgr.contracts.create(paper)).resolves.toBeTruthy();
  });

  it("penghuni tanpa akun tidak bisa dibuatkan draf; penghuni lain tidak bisa melihat", async () => {
    const { w, mgr, offer, terms } = await setup();
    await mgr.agreements.cancel({ id: offer.id });
    const noAccount = await mgr.tenants.create({ name: "Tanpa Akun" });
    await expect(
      mgr.agreements.create({ ...terms, tenantId: noAccount!.id }),
    ).rejects.toMatchObject({ code: "CONFLICT" });
    const other = callerFor(w.tenant2User);
    expect(await other.agreements.list()).toEqual([]);
    await expect(
      other.agreements.sign({
        id: offer.id,
        documentHash: offer.documentHash,
        fullName: "Penghuni Dua",
        password: PASSWORD,
      }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("perpanjangan otomatis sesuai jadwal, sekali saja, dan tagihan berlanjut", async () => {
    const { w, sign, myContract } = await setup({ autoRenew: true });
    await sign();
    expect((await renewContracts(db, "2026-07-31", w.orgId)).renewed).toBe(0); // 31 hari lagi
    const runs = await Promise.all([
      renewContracts(db, "2026-08-01", w.orgId),
      renewContracts(db, "2026-08-01", w.orgId),
    ]);
    expect(runs[0].renewed + runs[1].renewed).toBe(1);
    expect(await myContract()).toMatchObject({ endDate: "2027-02-28", status: "active" });
    expect((await renewContracts(db, "2026-08-02", w.orgId)).renewed).toBe(0);
    const made = await generateMonthlyInvoices(db, "2026-10", { orgId: w.orgId });
    expect(made.created).toBeGreaterThan(0);
    expect(await countAudit(w.orgId, "contract.renew")).toBe(1);
  });

  it("tidak diperpanjang bila penghuni mengajukan berhenti atau tanpa perpanjangan", async () => {
    const a = await setup({ autoRenew: true });
    await a.sign();
    await a.resident.agreements.stopRenewal({ contractId: (await a.myContract())!.id });
    expect((await renewContracts(db, "2026-08-30", a.w.orgId)).renewed).toBe(0);
    const b = await setup();
    await b.sign();
    expect((await renewContracts(db, "2026-08-30", b.w.orgId)).renewed).toBe(0);
  });
});
